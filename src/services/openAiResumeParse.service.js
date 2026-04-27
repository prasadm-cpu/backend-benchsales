import OpenAI from "openai";
import { ResponseError, ResponseHandler } from "../utils/wrappers/responseWrapper.util.js";
import { openAISecret } from "../configs/env.config.js";
import { getCredentials, processEncryption } from "../utils/common.js";
import { services } from "../utils/dbRegistry.util.js";
import { runCounterTransactionWithRetry } from "../utils/wrappers/transactionWrapper.util.js";

class openAiResumeParse {
  async execute(operation) {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof ResponseError
        || error.name === 'CastError'
        || error.name === 'ValidationError'
        || error.name === 'MongooseError'
        || error.name === 'TypeError'
        || error.name === 'ObjectParameterError'
        || error.name === 'MulterError'
        || error.name === 'AxiosError'
      ) {
        throw error;
      } else {
        console.log('service layer error ::: ', error);
        ResponseHandler.error(6, 500, error);
      }
    }
  }


  async connect({ key }) {
    return new OpenAI({
      apiKey: key,
    });
  }
  async parseResume({ text, accessId }) {
    return this.execute(async () => {
      const prompt = `
You are an expert resume parsing engine.Given the following resume text, extract the following meaningful details about the candidate's:

Personal Information:
- firstName
- middleName
- lastName
- email
- gender (Male, Female, Other only)
- country
- state (name + code)
- city
- zip
- mobile number (code + number)
- alternate mobile number (code + number)
- summary

Professional Information:
- jobTitle
- skills (array of strings)
- relocate (boolean if clearly mentioned)
- WorkAuthorization (only one of: "H 1 B", "GC", "OPT", "CPT", "US Citizen")

Education:
For each education entry:
- school
- course / degree
- fieldOfStudy
- grade
- startDate
- endDate
- skills
- summary

Experience:
For each experience entry:
- companyName
- jobTitle
- employmentType
- jobType
- location (string only, formatted as full "City, State, Country")
- startDate
- endDate
- keyResponsibilities

Projects:
For each project:
- projectName
- projectStatus
- startDate
- endDate
- details
- skills

RULES:
- Return ONLY JSON. No markdown, no explanations.
- Do NOT guess missing values.
- Use null or [] if data is unavailable.
- Dates must be in ISO format: YYYY-MM-DD.
- Order education and experience from most recent to oldest.
- Skills must be simple strings.
- Gender must be one of: Male, Female, Other.
- WorkAuthorization must be one of: "H 1 B", "GC", "OPT", "CPT", "US Citizen".
- location in Experience must be a single string formatted as full names of "City, State, Country", if only one or two parts are available, include only those. 
- Phone numbers MUST contain digits only, Remove all symbols such as "-", "(", ")", spaces Example: "857-400-6625" → "8574006625", code remains as is including symbols.

JSON SCHEMA:
{
  "firstName": null,
  "middleName": null,
  "lastName": null,

  "mobileNumber": [
    { "code": null, "number": null }
  ],

  "alterNateMobile": [
    { "code": null, "number": null }
  ],

  "email": null,

  "country": null,
  "state": {
    "name": null,
    "code": null
  },
  "city": null,
  "zip": null,

  "summary": null,

  "gender": null,

  "skills": [],

  "jobTitle": null,

  "relocate": null,

  "education": [
    {
      "startDate": null,
      "endDate": null,
      "grade": null,
      "school": null,
      "course": null,
      "fieldOfStudy": null,
      "skills": [],
      "summary": null
    }
  ],

  "experiences": [
    {
      "jobTitle": null,
      "employmentType": null,
      "companyName": null,
      "location": null,
      "startDate": null,
      "endDate": null,
      "jobType": null,
      "keyResponsibilities": null
    }
  ],

  "projects": [
    {
      "projectName": null,
      "projectStatus": null,
      "startDate": null,
      "endDate": null,
      "details": null,
      "skills": []
    }
  ],

  "WorkAuthorization": null
}

RESUME TEXT:
${text}
`;
      const credentials = await getCredentials({ accessId })
      const openApiKey = await processEncryption(credentials?.integrationId?.key, "decrypt");
      const openApiModel = await processEncryption(credentials?.integrationId?.model, "decrypt");
      if (!openApiKey) {
        throw ResponseHandler.error(21, 404, "API Key is Missing");
      }
      if (!openApiModel) {
        throw ResponseHandler.error(21, 404, "AI Model is Missing");
      }
      const credits = credentials.accessConfig?.credits ?? 0;

      if (Number.isNaN(credits) || credits <= 0) {
        return ResponseHandler.error(
          21,
          404,
          "Credits Expired. Please contact manager."
        );
      }
      const integrationAccessService = services["Integrationaccess"];
      const CreditHistoryService = services["Credithistory"];
      try {
        const openai = await this.connect({ key: openApiKey });

        const response = await openai.chat.completions.create({
          model: openApiModel,
          messages: [
            { role: "system", content: "You extract structured resume data." },
            { role: "user", content: prompt }
          ],
        });
        const parsedData = response?.choices[0]?.message?.content;
        const jsonData = JSON.parse(parsedData);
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
                addedBy: credentials?.userId,
                integrationId: credentials?.integrationId?.uiid,
                integrationAccessId: accessId,
                userId: credentials?.userId,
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
        return jsonData;
      } catch (error) {
        const status = error?.status || error?.response?.status;
        const errorCode = error?.response?.data?.error?.code || error?.error?.code || error?.code
        if (status === 429 && errorCode?.toLowerCase().includes("insufficient_quota")) {
          return ResponseHandler.error(
            21,
            429,
            "You exceeded your current quota. Please check your plan and billing details."
          );
        }
        if (status === 429 && errorCode?.toLowerCase().includes("rate_limit_exceeded")) {
          return ResponseHandler.error(
            21,
            429,
            "Rate limit reached. Please slow down your requests."
          );
        }
        return ResponseHandler.error(
          21,
          500,
          `Kult AI processing failed. ::: ${error.message || error}`
        );
      }
    });
  }
}
export default new openAiResumeParse();