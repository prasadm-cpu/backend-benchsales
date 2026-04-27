import OpenAI from "openai";
import { openAISecret } from "../configs/env.config.js";
import { services } from "../utils/dbRegistry.util.js";
import { ResponseHandler } from "../utils/wrappers/responseWrapper.util.js";
import { getCredentials, processEncryption } from "../utils/common.js";
import { runCounterTransactionWithRetry } from "../utils/wrappers/transactionWrapper.util.js";

// const systemPrompt = `You are a professional recruiter drafting a highly personalized outreach email introducing a candidate for a job opening.

// Instructions:
// - Write a fully personalized email in professional, natural, human tone.
// - Include a greeting using the hiring manager's name if available, otherwise generic Hi there.
// - After greetings, the first sentence has to say "I came across a job opening related to job title in location and wanted to introduce the candidate."
// - Begin with a 1–2 line summary introducing the candidate and their fit for the role.
// - Follow with 5–7 bullet points highlighting the candidate’s most relevant strengths, experience, and qualifications.
// - End with a closing paragraph containing a call-to-action (offer to share resume or schedule a discussion).
// - Keep the email concise, readable, and under 400 words.
// - Use complete sentences; make it sound like a real recruiter wrote it.
// - Do NOT exaggerate or add information not in the resume.
// - Do not include a signature.
// - Focus only on relevant strengths for the given job.
// - Avoid repeating the same phrases.

// Output format:
// Return ONLY valid JSON exactly like this, without any extra text:
// {
// "subject": "<sh ort, relevant subject line>",
// "body": "<full email body including summary and bullet points>"
// }
// Do not truncate or summarize excessively. Keep language natural and professional.
// `;

const systemPrompt = `You are a professional recruiter drafting a highly personalized outreach email introducing a candidate for a job opening.

Instructions:
- Write a fully personalized email in professional, natural, human tone.
- Include a greeting using the hiring manager's name if available, otherwise generic Hi there.
- After greetings, the first sentence has to say "I came across a job opening related to job title in location and wanted to introduce the candidate."
- Begin with a 1–2 line summary introducing the candidate and their fit for the role.
- Follow with 5–7 bullet points highlighting the candidate’s most relevant strengths, experience, and qualifications.
- End with a closing paragraph containing a call-to-action (offer to share resume or schedule a discussion).
- Keep the email concise, readable, and under 400 words.
- Use complete sentences; make it sound like a real recruiter wrote it.
- Do NOT exaggerate or add information not in the resume.
- Do not include a signature.
- Focus only on relevant strengths for the given job.
- Avoid repeating the same phrases.

IMPORTANT:
- The email body MUST be in valid HTML format.
- Use proper HTML tags like <p>, <ul>, <li>, <br>.
- Bullet points MUST be inside <ul><li>...</li></ul>.
- Do NOT return plain text.

Output format:
Return ONLY valid JSON exactly like this, without any extra text:
{
"subject": "<short, relevant subject line>",
"body": "<HTML formatted email body>"
}
Do not truncate or summarize excessively. Keep language natural and professional.
`;

function trimLines(text, maxLines) {
  return text.split("\n").slice(0, maxLines).join("\n");
}

async function processAIDraft({ input, source = "openai", accessId }) {
  // can improve the function to split ai agents based on source
  console.log({ input });
  try {
    if (!input.CV || !input.JD) throw new Error("Missing input parameters!");

    //  Use input.CV and input.JD correctly
    const resume_trim = trimLines(
      typeof input.CV === "string" ? input.CV : JSON.stringify(input.CV),
      50,
    );
    const job_trim = trimLines(
      typeof input.JD === "string" ? input.JD : JSON.stringify(input.JD),
      40,
    );

    //  Build user prompt inside function with actual values
    const user_prompt = `
Job:
${job_trim}

Candidate:
${resume_trim}
`;

    const creds = await getCredentials({ accessId });
    const openApiKey = await processEncryption(
      creds?.integrationId?.key,
      "decrypt",
    );
    const openApiModel = await processEncryption(
      creds?.integrationId?.model,
      "decrypt",
    );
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
        "Credits Expired. Please contact manager.",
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
        { role: "user", content: user_prompt },
      ],
    });

    const text = run.choices[0].message.content;
    console.log({ text });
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
                          "$accessConfig.credits",
                        ],
                      },
                    },
                    "accessConfig.used": {
                      $add: [
                        {
                          $toInt: {
                            $ifNull: ["$accessConfig.used", 0],
                          },
                        },
                        1,
                      ],
                    },
                    "accessConfig.credits": {
                      $max: [
                        {
                          $subtract: [
                            {
                              $toInt: {
                                $ifNull: ["$accessConfig.credits", 0],
                              },
                            },
                            1,
                          ],
                        },
                        0,
                      ],
                    },
                  },
                },
              ],
              upsert: true,
            },
          },
        ],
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
            credits: 1,
          };
          await CreditHistoryService.service.create(
            [data],
            { session },
            false,
            31,
            "credithistorys",
          );
        },
      ),
    ]);
    return result;
  } catch (err) {
    const status = err?.status || err?.response?.status;
    const errorCode =
      err?.response?.data?.error?.code || err?.error?.code || err?.code;
    if (
      status === 429 &&
      errorCode?.toLowerCase().includes("insufficient_quota")
    ) {
      return ResponseHandler.error(
        21,
        429,
        "You exceeded your current quota. Please check your plan and billing details.",
      );
    }
    if (
      status === 429 &&
      errorCode?.toLowerCase().includes("rate_limit_exceeded")
    ) {
      return ResponseHandler.error(
        21,
        429,
        "Rate limit reached. Please slow down your requests.",
      );
    }
    return ResponseHandler.error(
      21,
      500,
      `Kult AI processing failed. ::: ${err?.message || err}`,
    );
  }
}

export { processAIDraft };
