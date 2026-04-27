import { parseDate, processEncryption } from "../utils/common.js";
import { apolloCreds } from "./env.config.js";

const ReconciliationConfig = {
  Quickbooks: {
    Payroll: (row) => ({
      name: (() => {
        const [lastName, firstName] = row["Name"]
          ?.trim()
          .replace(/^\*/, "")
          .split(",")
          .map((name) => name?.trim() || "");
        return { firstName, lastName };
      })(),
      payDate: parseDate(row["Pay date"], "/", "MMDDYY"),
      timeperiod: (() => {
        const [from, to] = row["Time period"]
          ?.trim()
          .split("-")
          .map((period) => parseDate(period?.trim(), "/", "MMDDYY"));
        return { from, to };
      })(),
      totalHrs: row["Hours - total"],
      paidHrs: row["Hours - Sal"],
      cost: row["Gross pay - total"],
    }),
  },
};

const CronLogConfig = {
  Payroll: (row) => ({
    type: "Reports",
    source: "GeneratePayroll",
    reportPeriod: {
      start: row.start,
      end: row.end,
    },
    triggerDate: row.triggerDate,
    successCount: row.success,
    failureCount: row.failedIds.length,
    ...(row.failedIds.length && { failedIds: row.failedIds }),
    skippedCount: row.skipped,
    status: row.failure > 0 ? "Partial failure" : "Completed",
    addedOn: new Date(),
  }),
};

const mappingConfig = {
  Template: {
    Candidate: {
      // Candidate
      CandidateFirstName: { field: "firstName", value: (doc) => doc.firstName },
      CandidateLastName: { field: "lastName", value: (doc) => doc.lastName },
      CandidateFullName: {
        field: ["firstName", "lastName"],
        value: (doc) => [doc.firstName, doc.lastName].filter(Boolean).join(" "),
      },
      CandidateMobile: {
        field: "mobileNumber",
        value: (doc) =>
          [doc.mobileNumber?.code, doc.mobileNumber?.number]
            .filter(Boolean)
            .join(" "),
      },
      CandidateEmail: { field: "email", value: (doc) => doc.email },
      CandidateTitle: {
        field: "experiences",
        value: (doc) => {
          const exps = doc.experiences;
          if (!Array.isArray(exps) || exps.length === 0) return "";
          return exps[exps.length - 1].title ?? "";
        },
      },
      CandidateLocation: {
        field: ["city", "state", "country"],
        value: (doc) =>
          [doc.city, doc.state, doc.country].filter(Boolean).join(", "),
      },
      CandidateYearsOfExperience: {
        field: "preferences",
        value: (doc) => doc.preferences.experience,
      },
      CandidateWorkAuthorization: {
        field: "workAuthorization",
        value: (doc) => doc.workAuthorization,
      },
    },

    Job: {
      // Job
      JobTitle: { field: "jobTitle", value: (doc) => doc.jobTitle },
      JobLocation: { field: "jobLocation", value: (doc) => doc.jobLocation },
      JobDescription: {
        field: "jobDescription",
        value: (doc) => doc.jobDescription,
      },
      JobPageUrl: { field: "jobPageUrl", value: (doc) => doc.jobPageUrl },
    },

    Company: {
      CompanyName: { field: "companyName", value: (doc) => doc.companyName },
    },

    Contact: {
      ContactFirstName: {
        field: "contacts",
        value: (doc) => {
          const c = doc?.contacts;
          if (!Array.isArray(c) || c.length === 0) return "";
          return c[c.length - 1].firstName ?? "";
        },
      },
      ContactLastName: {
        field: "contacts",
        value: (doc) => {
          const c = doc?.contacts;
          if (!Array.isArray(c) || c.length === 0) return "";
          return c[c.length - 1].lastName ?? "";
        },
      },
      ContactFullName: {
        field: "contacts",
        value: (doc) => {
          const c = doc?.contacts;
          if (!Array.isArray(c) || c.length === 0) return "";
          return [c[c.length - 1].firstName, c[c.length - 1].lastName]
            .filter(Boolean)
            .join(" ");
        },
      },
    },

    UserRef: {
      // Recruiter
      RecruiterFirstName: { field: "firstName", value: (doc) => doc.firstName },
      RecruiterLastName: { field: "lastName", value: (doc) => doc.lastName },
      RecruiterFullName: {
        field: ["firstName", "lastName"],
        value: (doc) => [doc.firstName, doc.lastName].filter(Boolean).join(" "),
      },
      RecruiterMobile: {
        field: "mobile",
        value: (doc) =>
          [doc.mobile?.primary?.code, doc.mobile?.primary?.number]
            .filter(Boolean)
            .join(" "),
      },
      RecruiterEmail: { field: "email", value: (doc) => doc.email.primary },
    },
  },
};

const FlexCollectionConfig = {
    integrations: async (row) => {
        const { source, body } = row;
        switch (source) {
            case 'gmail':
                return {
                    source: 'Gmail',
                    identifier: body.user, // a.k.a auth-user
                    clientId: await processEncryption(body.clientId, 'encrypt'),
                    clientSecret: await processEncryption(body.clientSecret, 'encrypt'),
                    appSecret: await processEncryption(body.refreshToken, 'encrypt'), // a.k.a Refresh Token
                    environment: body.environment,
                    isDefault: body.isDefault || false,
                    addedOn: new Date()
                }
            
            case 'apollo':
                return {
                    source: 'Apollo',
                    clientId: await processEncryption(body.clientId, 'encrypt'),
                    clientSecret: await processEncryption(body.clientSecret, 'encrypt'),
                    environment: body.environment,
                    redirectUri: apolloCreds.redirect(body.environment),
                    callbackRedirect: apolloCreds.callback_redirect(body.environment),
                    endpoint: apolloCreds.endpoint(body.environment),
                    webhookUrl: apolloCreds.webhook_uri(body.environment),
                    // webhookSecret: body.webhookSecret ? await processEncryption(body.webhookSecret, 'encrypt') : undefined,
                    isDefault: body.isDefault || false,
                    addedOn: new Date()
                }
            case 'outlook':
                return {
                  source: 'Outlook',
                  clientId: await processEncryption(body.clientId, 'encrypt'),
                  clientSecret: await processEncryption(body.clientSecret, 'encrypt'),
                  appSecret: await processEncryption(body.tenantId, 'encrypt'), // a.k.a TenantId
                  environment: body.environment,
                  isDefault: body.isDefault || false,
                  addedOn: new Date()
                }

            default: throw new Error( `Invalid source: ${source}`);
        }
    }
};

export {
  ReconciliationConfig,
  CronLogConfig,
  mappingConfig,
  FlexCollectionConfig,
};
