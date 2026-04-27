import OpenAI from "openai";
import { openAISecret } from "../configs/env.config.js";
import { services } from "../utils/dbRegistry.util.js";
import { ResponseHandler } from "../utils/wrappers/responseWrapper.util.js";
import { getCredentials, processEncryption } from "../utils/common.js";
import { runCounterTransactionWithRetry } from "../utils/wrappers/transactionWrapper.util.js";


const systemPrompt = `You are a Resume Score Assistant for IT professionals. 
1. Add a few concise sentences to the summary using missing_keywords (atleast 1 per missing keyword).
2. Add a few bullets to experience using missing_keywords (atleast 1 per missing keyword).
3. Based on context, output can have more than 1 missing keywords in same sentence.
4. No rewriting existing content.
Output only JSON with "summary_additions" (array of strings) and "experience_additions" (array of strings).
Important Note: When adding missing skills, ensure exact phrase matching for multi-word skills. If a missing skill contains multiple words, it must appear together as a single phrase in the suggested content (for example: "AWS Data Engineer" must be written exactly as "AWS Data Engineer").`;

function truncSummary(para) {
  const sentences = para.match(/[^.!?]+[.!?]?/g) || [];
  let concisedPara = sentences
    .slice(0, 3)
    .map((s) => s.trim())
    .join(" ");
  if (concisedPara.split(/\s+/).length > 100)
    return concisedPara.split(/\s+/).slice(0, 100).join(" ");
  return concisedPara;
}

async function processAIPrompt({ input, source = "openai", accessId }) {
  // can improve the function to split ai agents based on source
  try {
    if (!input.summary || input.missing_keywords?.length < 0)
      throw new Error("Missing input parameters!");
    input["summary"] = truncSummary(input.summary);

    const creds = await getCredentials({ accessId })
    const openApiKey = await processEncryption(creds?.integrationId?.key, "decrypt");
    const openApiModel = await processEncryption(creds?.integrationId?.model, "decrypt");
    if (!openApiKey) {
      throw ResponseHandler.error(21, 404, "API Key is Missing");
    }
    if (!openApiModel) {
      throw ResponseHandler.error(21, 404, "AI Model is Missing");
    }
    const credits = creds.accessConfig?.credits ?? 0;
    if (Number.isNaN(credits) || credits <= 0) {
      return ResponseHandler.error(
        21,
        404,
        "Credits Expired. Please contact manager."
      );
    }

    const integrationAccessService = services["Integrationaccess"];
    const CreditHistoryService = services["Credithistory"];

    const client = new OpenAI({
      apiKey: openApiKey,
    });

    const run = await client.chat.completions.create({
      model: openApiModel,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: JSON.stringify(input) },
      ],
    });

    const text = run.choices[0].message.content;
    const result = JSON.parse(text);
    // console.log("Summary Addition:", result.summary_additions);
    // console.log("Experience Additions:", result.experience_additions);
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
            addedBy: creds?.userId,
            integrationId: creds?.integrationId?.uiid,
            integrationAccessId: accessId,
            userId: creds?.userId,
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
    ]);
    return result;
  } catch (err) {
    const status = err?.status || err?.response?.status;
    const errorCode = err?.response?.data?.error?.code ||  err?.error?.code || err?.code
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
      `Kult AI processing failed. ::: ${err?.message || err}`
    );
  }
}

export { processAIPrompt };
