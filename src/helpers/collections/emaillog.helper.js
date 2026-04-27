import { resume1Template } from "../../configs/templates/resume1.template.js";
import { getIntegration } from "../../services/integrations/index.js";
import { generatePdf } from "../../utils/common.js";
import logger from "../../utils/logger.util.js";
import { getDocFromTarget, updateFieldInDoc } from "../db.helper.js";
import { mappingConfig } from "../../configs/mappings.config.js";
import { populateConfig } from "../../configs/populates.config.js";

const PROCESSING_TIMEOUT = 5 * 60 * 1000;
const FILTER = {
  "isMailed.status": false,
  $or: [
    { "isProcessing.status": { $ne: true } },
    { "isProcessing.timestamp": { $lt: Date.now() - PROCESSING_TIMEOUT } },
  ],
};

function buildSelectByCollection(templateInfo, Template) {
  const result = {};

  for (const [collectionName, fields] of Object.entries(Template)) {
    for (const [templateKey, mapping] of Object.entries(fields)) {
      if (!templateInfo.includes(templateKey)) continue;
      if (!result[collectionName]) result[collectionName] = new Set();

      const paths = Array.isArray(mapping.field)
        ? mapping.field
        : [mapping.field];
      for (const path of paths) {
        result[collectionName].add(path);
      }
    }
  }

  Object.keys(result).forEach((key) => {
    result[key] = [...result[key]].join(" ");
  });

  return result;
}

function buildTemplatePayload({ templateInfo, config, doc }) {
  const payload = {};

  const sourceMap = {
    Candidate: doc.identity?.candidate ?? {},
    Job: doc.identity?.job ?? {},
    Company: doc.identity?.company ?? {},
    Contact: doc.identity?.contact ?? {},
    UserRef: doc.identity?.user ?? {},
  };

  for (const key of templateInfo) {
    let resolved = "";

    for (const sectionName of Object.keys(config.Template)) {
      const section = config.Template[sectionName];
      const fieldConfig = section[key];

      if (fieldConfig) {
        const sourceDoc = sourceMap[sectionName];
        resolved = sourceDoc ? fieldConfig.value(sourceDoc) : "";
        break;
      }
    }

    payload[key] = resolved ?? "";
  }

  return payload;
}

async function processEmails() {
  try {
    const mailDocs = await getDocFromTarget({
      collection: "Emaillog",
      filter: FILTER,
      multiple: true,
      skipException: true,
      limit: 15,
    });
    const mailSentDocs = [],
      failedMails = [];
    if (mailDocs.length > 0) {
      // locking
      await updateFieldInDoc({
        collection: "Emaillog",
        updateMany: true,
        filters: { _id: { $in: mailDocs.map((doc) => doc._id) }, ...FILTER },
        updateData: {
          $set: { processing: { status: true, timestamp: Date.now() } },
        },
      });

      for (const doc of mailDocs) {
        let params = {},
          attachmentFiles = [];
        params.integrationAccessId = doc.integrationAccessId; // for logging in service layer - dilsekh 120226
        try {
          const {
            _id,
            provider,
            receiver,
            sender,
            attachments,
            source,
            integrationAccessId,
          } = doc;

          const providerStr =
            typeof provider === "object"
              ? provider?.name ||
                provider?.type ||
                provider?.value ||
                JSON.stringify(provider)
              : provider;

          console.log("provider raw:", provider);
          console.log("providerStr:", providerStr);
          await doc.populate([
            populateConfig.EmailLog.Candidate,
            populateConfig.EmailLog.CandidateVersion,
          ]);
          // const integration = await getIntegration(provider.toLowerCase(), integrationAccessId);
          // const integration = await getIntegration({ provider: provider.toLowerCase(), integrationAccessId });
          const integration = await getIntegration(
            providerStr.toLowerCase(),
            integrationAccessId,
          );
          switch (source) {
            case "UI":
              params = {
                query: {
                  to: receiver || "",
                  subject: doc.subject,
                  html: doc.body,
                  from: sender || "",
                },
              };
              break;
            case "Template": {
              await doc.populate({ path: "templateInfo" });
              const validProjections = buildSelectByCollection(
                doc.templateInfo.placeholders,
                mappingConfig.Template,
              );

              await doc.populate([
                ...(validProjections.Contact
                  ? [
                      {
                        ...populateConfig.EmailLog.Contact,
                        select: validProjections.Contact,
                      },
                    ]
                  : []),
                ...(validProjections.Company
                  ? [
                      {
                        ...populateConfig.EmailLog.Company,
                        select: validProjections.Company,
                      },
                    ]
                  : []),
                ...(validProjections.Job
                  ? [
                      {
                        ...populateConfig.EmailLog.Job,
                        select: validProjections.Job,
                      },
                    ]
                  : []),
                ...(validProjections.UserRef
                  ? [
                      {
                        ...populateConfig.EmailLog.UserRef,
                        select: validProjections.UserRef,
                      },
                    ]
                  : []),
              ]);

              const payload = buildTemplatePayload({
                templateInfo: doc.templateInfo.placeholders,
                config: mappingConfig,
                doc,
              });
              doc.identity = {
                ...doc.identity,
                contact: doc.identity?.contact.uiid || identity?.contact,
                company: doc.identity?.company.uiid || identity?.company,
                job: doc.identity?.job.jobId || identity?.job,
                user: doc.identity?.user.uiid || identity?.user,
              };
              params = {
                query: { to: receiver || "" },
                template: doc.template,
                payload,
                from: sender,
              };
              break;
            }

            default:
              throw new Error(
                `Implementation for source ${source} not available - log _id: ${_id}`,
              );
          }

          if (attachments) {
            if (attachments.resume) {
              if (!doc.identity?.candidate || !doc.identity?.candidateVersion)
                throw new Error(
                  `Candidate identity missing for resume generation in email log _id: ${_id}`,
                );
              const {
                firstName,
                middleName,
                lastName,
                email,
                jobTitle,
                mobileNumber,
                country,
                state,
                city,
                zip,
                education,
                projects,
              } = doc.identity?.candidate;
              const { summary, experiences } = doc.identity?.candidateVersion;
              const html = resume1Template({
                name: [firstName, middleName, lastName]
                  .filter(Boolean)
                  .join(" "),
                location: [city, state, country, zip].filter(Boolean).join(" "),
                email,
                phone: [mobileNumber?.code, mobileNumber?.number]
                  .filter(Boolean)
                  .join(" "),
                jobTitle,
                summary,
                education,
                experiences,
                projects,
              });
              const file = await generatePdf({ html });
              attachmentFiles.push({
                filename: `${firstName || "Candidate"}_Resume.pdf`,
                content: file,
                contentType: "application/pdf",
              });
            }
            if (attachments?.direct.length > 0) {
              for (const attachment of attachments?.direct) {
                attachmentFiles.push({
                  filename: attachment.filename,
                  contentType: attachment.type || "application/octet-stream",
                  content: Buffer.from(attachment.content, "base64"),
                });
              }
            }
            if (attachments?.specialAttachments?.length > 0) {
              for (const attachment of attachments?.specialAttachments) {
                attachmentFiles.push({
                  filename: attachment.filename,
                  contentType: attachment.type || "application/octet-stream",
                  content: Buffer.from(attachment.content, "base64"),
                });
              }
            }

            params.query["attachments"] = attachmentFiles;
          }
          const response = await integration.sendMail(params);

          // if (response?.status === 202 || Array.isArray(response?.accepted) && response?.accepted.includes(doc.receiver)) { mailSentDocs.push(_id) } else { failedMails.push(_id) };

          const isSuccess =
            response?.status === 202 || // Outlook nodemailer
            (Array.isArray(response?.accepted) &&
              response.accepted.includes(doc.receiver)) || // older nodemailer
            (response?.id && !response?.error); // Gmail API ← NEW

          if (isSuccess) {
            mailSentDocs.push(_id);
          } else {
            failedMails.push(_id);
          }
        } catch (error) {
          logger
            .child("emailLogs")
            .error(`Email failed for _id ${doc._id} ::: ERR_STACK: ${error}`);
          console.error({ error });
          failedMails.push(doc._id);
        }
      }

      if (mailSentDocs.length)
        await updateFieldInDoc({
          collection: "Emaillog",
          updateMany: true,
          filters: { _id: { $in: mailSentDocs } },
          updateData: {
            $set: { isMailed: { status: true, timestamp: Date.now() } },
            $unset: { processing: "" },
          },
        });
      if (failedMails.length)
        await updateFieldInDoc({
          collection: "Emaillog",
          updateMany: true,
          filters: { _id: { $in: failedMails } },
          updateData: { $unset: { processing: "" } },
        });
    }
  } catch (error) {
    console.log({ error });
    logger
      .child("emailLogs")
      .error(`EmailLogs mail process error! ::: ERR_STACK: ${error}`);
  }
}

export { processEmails };
