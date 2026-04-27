import { getCredentials, processEncryption } from "../../utils/common.js";
import { services } from "../../utils/dbRegistry.util.js";
import logger from "../../utils/logger.util.js";
import { ResponseHandler } from "../../utils/wrappers/responseWrapper.util.js";
import { runCounterTransactionWithRetry } from "../../utils/wrappers/transactionWrapper.util.js";
import ApiService from "../api.service.js";

class ValidEmailService {
    #baseUrl = "https://api.validemail.net";

    constructor() {
        this.credentials = null;
        this.accessId = null;
        this.provider = "ValidEmail";

        this.integrationAccessService = services["Integrationaccess"];
        this.creditHistoryService = services["Credithistory"];
    }

    static async create(accessId) {
        const instance = new ValidEmailService();
        await instance.init(accessId);
        return instance;
    }

    async init(accessId) {
        this.accessId = accessId;
        await this.loadCredentials(accessId);
    }

    async loadCredentials(accessId) {
        const creds = await getCredentials({ accessId });
        if (!creds) { throw new Error(`No credentials found for provider: ${this.provider}`); }

        this.integrationAccess = creds;
        this.credentials = {
            apiKey: await processEncryption(creds?.integrationId?.apikey, "decrypt"),
        };
    }

    async verifyEmail({ accessId, email }) {
        try {
            if (!accessId) throw new Error('AccessId is required.');

            if (!this.credentials || this.accessId !== accessId) {
                this.accessId = accessId;
                await this.loadCredentials({ accessId });
            }

            const credits = Number(this.integrationAccess?.accessConfig?.credits ?? 0);
            const addedBy = this.integrationAccess?.userId ?? '';
            const integrationId = this.integrationAccess?.integrationId?.uiid ?? '';

            if (Number.isNaN(credits) || credits <= 0) {
                return ResponseHandler.error(21, 404, "Credits Expired. Please contact manager.");
            }

            const url = `${this.#baseUrl}?email=${encodeURIComponent(email)}&token=${this.credentials.apiKey}`;

            const response = await fetch(url);
            const data = await response.json();

            if(data?.Message == "No credits available! Need more credits? Reach out to us through info@ValidEmail.net.") {
                return ResponseHandler.error(21, 404, "No credits available! Need more credits? Add Credits in ValidEmail Dashboard");
            }

            const isValid = data.IsValid === true && data.Score >= 70 && data.Disposable === false && data.AcceptAll === false && data.State !== "ERROR";

            await Promise.all([
                this.integrationAccessService.service.bulkWrite(
                    accessId, // first param = uiid
                    [
                        {
                            updateOne: {
                                filter: { uiid: accessId },
                                update: [
                                    {
                                        $set: {
                                            "accessConfig.total": {
                                                $toInt: {
                                                    $ifNull: [
                                                        "$accessConfig.total",
                                                        "$accessConfig.credits"
                                                    ]
                                                }
                                            },
                                            "accessConfig.used": {
                                                $add: [
                                                    {
                                                        $toInt: {
                                                            $ifNull: ["$accessConfig.used", 0]
                                                        }
                                                    },
                                                    1
                                                ]
                                            },
                                            "accessConfig.credits": {
                                                $max: [
                                                    {
                                                        $subtract: [
                                                            {
                                                                $toInt: {
                                                                    $ifNull: ["$accessConfig.credits", 0]
                                                                }
                                                            },
                                                            1
                                                        ]
                                                    },
                                                    0
                                                ]
                                            }
                                        }
                                    }
                                ],
                                upsert: true
                            }
                        }
                    ]
                ),

                runCounterTransactionWithRetry(
                    "credithistorys",
                    async (counter, session) => {
                        let data = {
                            uiid: counter?.count,
                            addedBy: addedBy,
                            integrationId: integrationId,
                            integrationAccessId: accessId,
                            userId: addedBy,
                            transactionType: 2,
                            credits: 1
                        };
                        await this.creditHistoryService.service.create(
                            [data],
                            { session },
                            false,
                            31,
                            "credithistorys"
                        );
                    }
                ),
            ])

            return { isValid };
        } catch (error) {
            let message = error.message;
            logger.child({ label: 'validemail' }).error('ValidEmail Api Error ::: ', { message, stack: error.stack });
            return { error: message };
        }
    }
}

export default ValidEmailService;