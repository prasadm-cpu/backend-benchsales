import { apolloConfig } from "../../configs/apollo/index.js";
import { environment } from "../../configs/env.config.js";
import { getCredentials, processEncryption, valueToDate } from "../../utils/common.js";
import { services } from "../../utils/dbRegistry.util.js";
import logger from "../../utils/logger.util.js";
import { ResponseHandler } from "../../utils/wrappers/responseWrapper.util.js";
import { runCounterTransactionWithRetry } from "../../utils/wrappers/transactionWrapper.util.js";
import ApiService from "../api.service.js";
import CollectionService from "../collection.service.js";
import OAuthService from "./factory.js";

class ApolloService {
    #baseUrl = `https://app.apollo.io`;
    #accessToken = null;
    #webhookUrl = null;

    constructor() {
        // super('Apollo');
        this.client = null;
        this.integrationAccess = null;
        this.credentials = null;
        this.provider = "Apollo";
        this.accessId = null;
        this.authInstance = new CollectionService('authtokens');
    }

    static async create(accessId) {
        const instance = new ApolloService();
        instance.accessId = accessId;
        await instance.init(instance.accessId);
        return instance;
    }

    // async checkSession(identifier = 'refreshTokenExpiry') {
    //     const session = await this.authInstance.findOne({ source: this.provider.toLowerCase(), isDefault: true }, {}, false, null, null, true);

    //     if (!session) throw new Error(`Session not found! Please relogin ${this.provider}!`);
    //     if (session?.[identifier] < Date.now()) throw new Error(`Session expired! Please relogin ${this.provider}!`); // either delete existing db_document or leave it for history connections tracking
    //     return {
    //         ...session, refreshToken: await processEncryption(session.refreshToken, 'decrypt'),
    //         ...(session.accessToken && { accessToken: await processEncryption(session.accessToken, 'decrypt') }),
    //         ...(session.idToken && { idToken: await processEncryption(session.idToken, 'decrypt') })
    //     };
    // }

    async loadCredentials({ accessId }) {
        const creds = await getCredentials({ accessId })
        if (!creds) throw new Error(`No credentials found for provider: ${this.provider}`);
        this.integrationAccess = creds;
        this.accessId = accessId
        this.credentials = {
            clientId: await processEncryption(creds?.integrationId?.clientID, 'decrypt'),
            clientSecret: await processEncryption(creds?.integrationId?.clientSecret, 'decrypt'),
            redirectUri: await processEncryption(creds?.integrationId?.redirectUri, 'decrypt'),
            environment: environment, //await processEncryption(creds.environment, 'decrypt'),
            endpoint: await processEncryption(creds?.integrationId?.endpoint, 'decrypt'),
            callbackRedirect: await processEncryption(creds?.integrationId?.callbackRedirect, 'decrypt'),
            ...(creds.integrationId?.identifier && { identifier: await processEncryption(creds?.integrationId?.identifier, 'decrypt') }),
            ...(creds.integrationId?.webhookUrl && { webhookUrl: await processEncryption(creds?.integrationId?.webhookUrl, 'decrypt') }),
            ...(creds.integrationId?.appSecret && { appSecret: await processEncryption(creds?.integrationId?.appSecret, 'decrypt') }),
            ...(creds.integrationId?.webhookSecret && { webhookSecret: await processEncryption(creds?.integrationId?.webhookSecret, 'decrypt') }),
            ...(creds.integrationId?.apiKey && { apiKey: await processEncryption(creds?.integrationId?.apiKey, 'decrypt') })
        }
    }

    // async storeToken({ source, identifiers, tokens = {}, isDefault, syncSettings, ...rest }) {
    //     if (!source || !identifiers) throw new Error('Source and identifiers are required to store token');
    //     const encryptedTokens = {};
    //     for (const key in tokens) encryptedTokens[key] = await processEncryption(tokens[key], 'encrypt');

    //     let data = {
    //         ...(isDefault && { isDefault }),
    //         ...(syncSettings && { syncSettings }),
    //         ...identifiers,
    //         ...encryptedTokens,
    //         ...rest,
    //         addedOn: new Date()
    //     };
    //     return await this.authInstance.update({ source, ...identifiers }, { $set: data }, { upsert: true });
    // }


    async init(accessId) {
        await this.loadCredentials({ accessId });
        this.client = new ApiService(this.credentials.endpoint, 'apollo');
    }

    getAuthUri(payload) {
        let state = Buffer.from(JSON.stringify(payload ? JSON.parse(payload) : {})).toString('base64'); // this appends any additional app-metadata if it exists
        return `${this.#baseUrl}/#/oauth/authorize?client_id=${this.credentials.clientId}&redirect_uri=${this.credentials.redirectUri}&response_type=code&state=${state}`;
    }

    #filterParams(data) {
        if (Array.isArray(data)) return data.map(item => this.#filterParams(item)).filter(item => item !== undefined);
        if (data && typeof data === 'object') return Object.fromEntries(Object.entries(data)
            .filter(([_, value]) => value !== undefined)
            .map(([key, value]) => [key, this.#filterParams(value)])
        );

        return data;
    }

    // async handleAuthToken({ code }, payload, refreshToken = null, grantType = 'authorization_code') {
    //     try {
    //         // const { userId, isDefault = false, lastSyncAt = null, syncSettings } = payload ? refreshToken ? payload : JSON.parse(Buffer.from(payload, 'base64').toString('utf-8')) : {};
    //         const body = {
    //             grant_type: grantType,
    //             client_id: this.credentials.clientId,
    //             ...(grantType === 'refresh_token' ? { refresh_token: refreshToken } : { code }),
    //             client_secret: this.credentials.clientSecret,
    //             redirect_uri: this.credentials.redirectUri
    //         };
    //         const token = await this.client.request({ method: 'POST', endpoint: '/oauth/token', options: { body } });
    //         console.dir({ grantType, token }, { depth: null });
    //         if (!token.access_token) throw new Error('Failed to get Apollo token details! ' + JSON.stringify(token.message || token));
    //         this.#accessToken = token.access_token;

    //         return await this.storeToken({
    //             // userId, lastSyncAt: valueToDate(lastSyncAt, 'unix'), syncSettings, identifiers: { merchantId: token.merchantId }
    //             source: 'apollo', isDefault: true, tokens: { accessToken: token.access_token, refreshToken: token.refresh_token }, tokenExpiry: valueToDate(token.expires_in, 'relative'),
    //             identifiers: {}
    //         });
    //     } catch (error) {
    //         logger.child({ label: 'apollo' }).error('Apollo Auth Error ::: ', { message: error.message, stack: error.stack });
    //         throw error;
    //     }
    // }

    // async initSession() {
    //     try {
    //         let session = await this.checkSession('tokenExpiry');
    //         this.#accessToken = session.accessToken;
    //         this.#webhookUrl = session.webhookUrl;
    //         if (((session.tokenExpiry - Date.now()) / (1000 * 60 * 60 * 24)) < 7) { // as per doc - expires every 30 days, so taking 7 days as buffer
    //             const { userId, syncSettings } = session;
    //             session = await this.handleAuthToken({}, { userId, lastSyncAt: Date.now(), syncSettings }, session.refreshToken, 'refresh_token');
    //         }
    //     } catch (error) {
    //         logger.child({ label: 'apollo' }).error('Apollo Refresh Token Error ::: ', { message: error.message, stack: error.stack });
    //         throw error;
    //     }
    // }



    async processReq({ entity, method, query, payload, accessId, options: { params } = {} }) {
        try {
            const { endpoint, query: configQry, body: configBody, response: configRes } = apolloConfig[entity];
            if (!endpoint) throw new Error('Invalid Apollo entity type!!!');


            if (!this.credentials || this.accessId !== accessId) {
                this.accessId = accessId;
                await this.loadCredentials({ accessId });
            }


            const credits = Number(this.integrationAccess?.accessConfig?.credits ?? 0);
            const addedBy = this.integrationAccess?.userId ?? '';
            const integrationId = this.integrationAccess?.integrationId?.uiid ?? '';
            const integrationAccessService = services["Integrationaccess"];
            const CreditHistoryService = services["Credithistory"];

            if (entity === 'profiles') {
                if (Number.isNaN(credits) || credits <= 0) {
                    return ResponseHandler.error(
                        21,
                        404,
                        "Credits Expired. Please contact manager."
                    );
                }
            }

            //await this.initSession(); // ensure the session is valid before making requests

            const headers = {
                'Content-type': 'application/json',
                'accept': 'application/json',
                'Cache-Control': 'no-cache',
                'x-api-key': this.credentials.apiKey
            };
            let options = { headers };

            switch (method) {
                case 'GET': {
                    // options = { headers };
                    break;
                }
                case 'POST': {
                    options['params'] = this.#filterParams(configQry(payload, this.#webhookUrl));
                    if (configBody) options['body'] = this.#filterParams(configBody(payload));
                    break;
                }
                case 'PATCH': {
                    // options = { headers };
                    break;
                }
                case 'DELETE': {
                    // options = { headers };
                    break;
                }
                default:
                    console.log('Invalid method type!!!', method);
                    break;
            }
            // console.dir({ method, endpoint, payload, cc: configQry(payload), options }, { depth: null });

            const response = await this.client.request({ method, endpoint, options });
            // console.dir({response}, { depth: null});

            if (entity === 'profiles') {
                await Promise.all([
                    integrationAccessService.service.bulkWrite(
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
                            await CreditHistoryService.service.create(
                                [data],
                                { session },
                                false,
                                31,
                                "credithistorys"
                            );
                        }
                    ),
                ])
            }

            return configRes ? configRes(response) : response;
        } catch (error) {
            const messageApollo =
                error?.response?.data?.message?.message ||
                error?.response?.data?.error ||
                error?.response?.data?.message ||
                error?.message;

            if (messageApollo?.toLowerCase().includes("maximum number of api calls")) {
                {
                    return ResponseHandler.error(
                        21,
                        404,
                        "Rate limit reached. Please slow down your requests."
                    );
                }
            }
            if (
                messageApollo.includes("credits have been exhausted") ||
                messageApollo.includes("insufficient credit") ||
                messageApollo.includes("upgrade your plan")
            ) {
                return ResponseHandler.error(
                    21,
                    429,
                    "You exceeded your current quota."

                );
            }

            let message = `Apollo Error: ${error.message}`;
            logger.child({ label: 'apollo' }).error('Apollo Api Error ::: ', { message, stack: error.stack });
            return { error: message }; // to save in db
        }
    }
}

export default ApolloService;