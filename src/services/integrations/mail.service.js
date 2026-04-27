/*import nodemailer from "nodemailer";
 import OAuthService from "./factory.js";
 import { getDocFromTarget } from "../../helpers/db.helper.js";
 import logger from "../../utils/logger.util.js";

 class MailService extends OAuthService {
   #template = null;

   constructor(source) {
     super(source.charAt(0).toUpperCase() + source.slice(1));
     this.source = source;
     this.transporter = null;
   }



   static async create(source) {
     const instance = new MailService(source);
     await instance.init();
     return instance;
   }


  
   async init() {
    
     await this.loadCredentials();
    console.log("MAIL CREDS:", {
       user: this.credentials?.identifier,
       clientId: !!this.credentials?.clientId,
       clientSecret: !!this.credentials?.clientSecret,
       refreshToken: !!this.credentials?.appSecret,
     });
     if(this.source === "outlook") {
       this.transporter = nodemailer.createTransport({
       host: "smtp.office365.com",
       port: 587,
       secure: false, // STARTTLS
       auth: {
         user: this.credentials.email,
         pass: this.credentials.password,
       }
     });
     } else {
     this.transporter = nodemailer.createTransport({
       service: this.source,
       auth: {
         type: "OAuth2",
         user: this.credentials.identifier,
         clientId: this.credentials.clientId,
         clientSecret: this.credentials.clientSecret,
         refreshToken: this.credentials.appSecret, // testing - expires every 7 days, prod - permanent
       },
       logger: true,
       debug: true,

   
     });
   }
   }

   injectTemplate({ template, data, to }) {
     return template.replace(/{{(.*?)}}/g, (_, key) => data[key.trim()] || "");
   }

   async #fetchTemplate({ filter }) {
     const doc = await getDocFromTarget({ collection: "Template", filter });
     return { data: doc.toObject() };
   }

     async sendMail({ query, template = null, payload = {} }) {
         try {
             let options = query;
             if (!options.to) throw new Error('recepient is missing!'); 
             if (template) {
                 this.#template = await this.#fetchTemplate({ filter: { name: template } });
                 options['subject'] = this.injectTemplate({ template: this.#template?.data.subject, data: payload });
                 options['html'] = this.injectTemplate({ template: this.#template?.data.body, data: payload });
             }
             const response = await this.transporter.sendMail({...options, from: this.credentials.identifier, replyTo: this.credentials.identifier });
             return response;
         } catch (error) {
             logger.child({ label: `mail-${this.source}` }).error(`${this.source} Api Error ::: `, error);
//             // throw new Error(error);
             console.log({error});
             return { error: error.message || error }; // to save in db
         }
     }
    
    
 }

 export default MailService; */

// ==========================================================

// import nodemailer from "nodemailer";
// import OAuthService from "./factory.js";
// import { getDocFromTarget } from "../../helpers/db.helper.js";
// import logger from "../../utils/logger.util.js";
// import { ResponseHandler } from "../../utils/wrappers/responseWrapper.util.js";
// import { services } from "../../utils/dbRegistry.util.js";
// import { processEncryption } from "../../utils/common.js";

// class MailService extends OAuthService {
//   #template = null;

//   constructor(source, credentials) {
//     super(source.charAt(0).toUpperCase() + source.slice(1));
//     this.source = source;
//     this.credentials = credentials;
//     this.transporter = null;
//   }

//   async execute(operation) {
//     try {
//       return await operation();
//     } catch (error) {
//       if (
//         [
//           "CastError",
//           "ValidationError",
//           "TypeError",
//           "ObjectParameterError",
//           "MulterError",
//           "AxiosError",
//         ].includes(error.name)
//       ) {
//         throw error;
//       } else {
//         throw ResponseHandler.error(6, 500, error?.message || error);
//       }
//     }
//   }

//   static async create(accessId) {
//     try {
//       console.log("Creating MailService with accessId:", accessId);

//       const IntegrationAccess = await services["Integrationaccess"];

//       const response = await IntegrationAccess.service.findOne(
//         { uiid: accessId, status: 1 },
//         null,
//         { lean: true },
//         false,
//         {
//           path: "integrationId",
//           model: "IntegrationBs",
//           localField: "integrationId",
//           foreignField: "uiid",
//           justOne: true,
//         },
//         27,
//         "IntegrationAccess",
//         true
//       );

//       if (!response) {
//         throw ResponseHandler.error(21, 404, "Credentials not found");
//       }

//       const source = await processEncryption(
//         response?.integrationId?.source,
//         "decrypt"
//       );

//       const credentials = {
//         email: response?.accessConfig?.email,
//         password: response?.accessConfig?.password,
//         clientId: response?.accessConfig?.clientId,
//         clientSecret: response?.accessConfig?.clientSecret,
//         refreshToken: response?.accessConfig?.refreshToken,
//         identifier: response?.accessConfig?.email,
//       };

//       const instance = new MailService(source === 2 ? "gmail" : "outlook", credentials);

//       if (source === 2) {
//         // OAuth2 (Gmail)
//         instance.transporter = nodemailer.createTransport({
//           service: "gmail",
//           auth: {
//             type: "OAuth2",
//             user: credentials.identifier,
//             clientId: credentials.clientId,
//             clientSecret: credentials.clientSecret,
//             refreshToken: credentials.refreshToken,
//           },
//         });
//       } else {
//         // Outlook SMTP
//         instance.transporter = nodemailer.createTransport({
//           host: "smtp.office365.com",
//           port: 587,
//           secure: false,
//           auth: {
//             user: credentials.email,
//             pass: credentials.password,
//           },
//           tls: {
//             ciphers: "SSLv3",
//           },
//         });
//       }

//       return instance;
//     } catch (error) {
//       console.log("MailService Create Error:", error);
//       throw error;
//     }
//   }

//   injectTemplate({ template, data }) {
//     return template.replace(/{{(.*?)}}/g, (_, key) => data?.[key.trim()] ?? "");
//   }

//   async #fetchTemplate({ filter }) {
//     const doc = await getDocFromTarget({
//       collection: "Template",
//       filter,
//     });

//     return { data: doc.toObject() };
//   }

//   async sendMail({ query, template = null, payload = {} }) {
//     try {
//       let options = query;

//       if (!options.to) {
//         throw new Error("Recipient is missing!");
//       }

//       if (template) {
//         this.#template = await this.#fetchTemplate({
//           filter: { name: template },
//         });

//         options.subject = this.injectTemplate({
//           template: this.#template?.data.subject,
//           data: payload,
//         });

//         options.html = this.injectTemplate({
//           template: this.#template?.data.body,
//           data: payload,
//         });
//       }

//       const response = await this.transporter.sendMail({
//         ...options,
//         from: this.credentials.identifier || this.credentials.email,
//         replyTo: this.credentials.identifier || this.credentials.email,
//       });

//       return response;
//     } catch (error) {
//       logger
//         .child({ label: `mail-${this.source}` })
//         .error(`${this.source} Api Error ::: `, error);

//       console.log({ error });

//       return { error: error.message || error };
//     }
//   }
// }

// export default MailService;

import OAuthService from "./factory.js";
import { getDocFromTarget } from "../../helpers/db.helper.js";
import logger from "../../utils/logger.util.js";
import { ResponseHandler } from "../../utils/wrappers/responseWrapper.util.js";
import { services } from "../../utils/dbRegistry.util.js";
import { google } from "googleapis";
import nodemailer from "nodemailer";

const GMAIL_CLIENT_ID = process.env.GMAIL_CLIENT_ID;
const GMAIL_CLIENT_SECRET = process.env.GMAIL_CLIENT_SECRET;

class MailService extends OAuthService {
  #template = null;

  constructor(source, credentials) {
    super(source.charAt(0).toUpperCase() + source.slice(1));
    this.source = source;
    this.credentials = credentials;
    this.transporter = null; // used for outlook
    this.gmailClient = null; // used for gmail
  }

  static async create(accessId) {
    try {
      console.log("Creating MailService with accessId:", accessId);

      // const EmailAccount = services["EmailAccount"];
      // const emailAccount = await EmailAccount.service.findOne(
      //   { _id: accessId, isActive: true },
      //   null,
      //   { lean: true },
      //   false,
      // );
      // if (!emailAccount)
      //   throw ResponseHandler.error(21, 404, "Credentials not found");

      const AuthToken = services["AuthToken"];
      const authToken = await AuthToken.service.findOne(
        { uiid: accessId },
        null,
        { lean: true },
        false,
      );
      if (!authToken)
        throw ResponseHandler.error(21, 404, "Auth token not found");

      const source = authToken?.source; // "gmail" or "outlook"
      const credentials = {
        identifier: authToken.email,
        email: authToken.email,
        refreshToken: authToken.refresh_token,
        accessToken: authToken.access_token,
        password: authToken.password || "",
      };

      const instance = new MailService(source, credentials);

      // if (source === "outlook") {
      //   // ── Outlook: nodemailer with SMTP ──────────────────────────────
      //   instance.transporter = nodemailer.createTransport({
      //     host: "smtp.office365.com",
      //     port: 587,
      //     secure: false,
      //     auth: {
      //       user: credentials.email,
      //       pass: credentials.password,
      //     },
      //     tls: { ciphers: "SSLv3" },
      //   });
      // }

      if (this.source === "outlook") {
        console.log("outlook case");
        const axios = (await import("axios")).default;
        const mongoose = (await import("mongoose")).default;

        // Step 1: get fresh access token from DB
        const authTokenCollection =
          mongoose.connection.collection("authtokens");
        const authToken = await authTokenCollection.findOne({
          email: this.credentials.email,
          source: "outlook",
        });

        if (!authToken?.access_token) {
          throw new Error("Outlook access token not found!");
        }

        // Step 2: check if token is expired and refresh if needed
        let accessToken = authToken.access_token;
        const isExpired =
          authToken.expiry_date && Date.now() > authToken.expiry_date - 60000;

        if (isExpired && authToken.refresh_token) {
          console.log("Outlook token expired, refreshing...");

          console.log("Using Outlook config for token refresh:", {
            clientId: process.env.OUTLOOK_CLIENT_ID,
            hasClientSecret: !!process.env.OUTLOOK_CLIENT_SECRET,
            redirectUri: process.env.OUTLOOK_REDIRECT_URI,
            clientSecret: process.env.OUTLOOK_CLIENT_SECRET,
          });
          const params = new URLSearchParams();
          params.append("client_id", clientId);
          params.append("client_secret", clientSecret);
          params.append("refresh_token", authToken.refresh_token);
          params.append("grant_type", "refresh_token");
          params.append("scope", "offline_access Mail.Send User.Read");

          const tokenRes = await axios.post(
            "https://login.microsoftonline.com/common/oauth2/v2.0/token",
            params.toString(),
            {
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
            },
          );
          console.log("Received token refresh response from Microsoft:", {
            status: tokenRes.status,
            data: tokenRes.data,
          });

          accessToken = tokenRes.data.access_token;

          // Save refreshed token back to DB
          await authTokenCollection.updateOne(
            { email: this.credentials.email, source: "outlook" },
            {
              $set: {
                access_token: accessToken,
                expiry_date: Date.now() + tokenRes.data.expires_in * 1000,
                ...(tokenRes.data.refresh_token && {
                  refresh_token: tokenRes.data.refresh_token,
                }),
              },
            },
          );

          console.log("Outlook token refreshed successfully");
        }

        // Step 3: send via Microsoft Graph API
        const { to, subject, html, text } = options;

        await axios.post(
          "https://graph.microsoft.com/v1.0/me/sendMail",
          {
            message: {
              subject: subject || "",
              body: {
                contentType: "HTML", // use HTML since your templates render html
                content: html || text || "",
              },
              toRecipients: [
                {
                  emailAddress: { address: to },
                },
              ],
            },
            saveToSentItems: true, // saves to Sent Items in Outlook
          },
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
          },
        );

        console.log("Outlook Graph API send success to:", to);
        return { success: true, to };
      } else {
        // ── Gmail: googleapis client (same pattern as sample file) ─────
        const oAuth2Client = new google.auth.OAuth2(
          GMAIL_CLIENT_ID,
          GMAIL_CLIENT_SECRET,
        );

        oAuth2Client.setCredentials({
          refresh_token: credentials.refreshToken,
          access_token: credentials.accessToken,
        });

        // Store gmail client on instance — auth auto-refreshes via oAuth2Client
        instance.gmailClient = google.gmail({
          version: "v1",
          auth: oAuth2Client,
        });

        console.log("Gmail API client ready for:", credentials.email);
      }

      return instance;
    } catch (error) {
      console.log("MailService Create Error:", error);
      throw error;
    }
  }

  injectTemplate({ template, data }) {
    return template.replace(/{{(.*?)}}/g, (_, key) => data?.[key.trim()] ?? "");
  }

  async #fetchTemplate({ filter }) {
    const doc = await getDocFromTarget({ collection: "Template", filter });
    return { data: doc.toObject() };
  }

  async sendMail({ query, template = null, payload = {} }) {
    try {
      let options = { ...query };

      if (!options.to) throw new Error("Recipient is missing!");

      if (template) {
        this.#template = await this.#fetchTemplate({
          filter: { name: template },
        });
        options.subject = this.injectTemplate({
          template: this.#template?.data.subject,
          data: payload,
        });
        options.html = this.injectTemplate({
          template: this.#template?.data.body,
          data: payload,
        });
      }

      // ── Gmail: use Gmail API directly (same as sample file) 
      if (this.source === "gmail") {
        const { to, subject, html, text } = options;
        const from = this.credentials.identifier || this.credentials.email;

        // Build raw RFC 2822 message — exactly like the sample file
        const message = [
          `To: ${to}`,
          `From: ${from}`,
          `Subject: ${subject || ""}`,
          `MIME-Version: 1.0`,
          `Content-Type: text/html; charset=UTF-8`,
          ``,
          html || text || "",
        ].join("\n");

        const encodedMessage = Buffer.from(message)
          .toString("base64")
          .replace(/\+/g, "-")
          .replace(/\//g, "_")
          .replace(/=+$/, "");

        console.log("Sending via Gmail API to:", to);

        const result = await this.gmailClient.users.messages.send({
          userId: "me",
          requestBody: { raw: encodedMessage },
        });

        console.log("Gmail API send success, messageId:", result.data.id);
        return result.data;
      }

      // ── Outlook: nodemailer ────────────────────────────────────────────
      //   const response = await this.transporter.sendMail({
      //     ...options,
      //     from: this.credentials.identifier || this.credentials.email,
      //     replyTo: this.credentials.identifier || this.credentials.email,
      //   });

      //   return response;
      // } catch (error) {
      //   logger
      //     .child({ label: `mail-${this.source}` })
      //     .error(`${this.source} Api Error ::: `, error);
      //   console.log({ error });
      //   return { error: error.message || error };
      // }

      // if (this.source === "outlook") {
      //   const axios = (await import("axios")).default;
      //   const mongoose = (await import("mongoose")).default;

      //   // Step 1: get fresh access token from DB
      //   const authTokenCollection =
      //     mongoose.connection.collection("authtokens");
      //   const authToken = await authTokenCollection.findOne({
      //     email: this.credentials.email,
      //     source: "outlook",
      //   });

      //   if (!authToken?.access_token) {
      //     throw new Error("Outlook access token not found!");
      //   }

      //   // Step 2: check if token is expired and refresh if needed
      //   let accessToken = authToken.access_token;
      //   const isExpired =
      //     authToken.expiry_date && Date.now() > authToken.expiry_date - 60000;

      //   if (isExpired && authToken.refresh_token) {
      //     console.log("Outlook token expired, refreshing...");
      //     const { outlookConfig } =
      //       await import("../../configs/outlookAuth.js");

      //     const params = new URLSearchParams();
      //     params.append("client_id", outlookConfig.clientId);
      //     params.append("client_secret", outlookConfig.clientSecret);
      //     params.append("refresh_token", authToken.refresh_token);
      //     params.append("grant_type", "refresh_token");
      //     params.append("scope", "offline_access Mail.Send User.Read");

      //     const tokenRes = await axios.post(
      //       "https://login.microsoftonline.com/common/oauth2/v2.0/token",
      //       params.toString(),
      //       {
      //         headers: { "Content-Type": "application/x-www-form-urlencoded" },
      //       },
      //     );

      //     accessToken = tokenRes.data.access_token;

      //     // Save refreshed token back to DB
      //     await authTokenCollection.updateOne(
      //       { email: this.credentials.email, source: "outlook" },
      //       {
      //         $set: {
      //           access_token: accessToken,
      //           expiry_date: Date.now() + tokenRes.data.expires_in * 1000,
      //           ...(tokenRes.data.refresh_token && {
      //             refresh_token: tokenRes.data.refresh_token,
      //           }),
      //         },
      //       },
      //     );

      //     console.log("Outlook token refreshed successfully");
      //   }

      //   // Step 3: send via Microsoft Graph API
      //   const { to, subject, html, text } = options;

      //   await axios.post(
      //     "https://graph.microsoft.com/v1.0/me/sendMail",
      //     {
      //       message: {
      //         subject: subject || "",
      //         body: {
      //           contentType: "HTML", // use HTML since your templates render html
      //           content: html || text || "",
      //         },
      //         toRecipients: [
      //           {
      //             emailAddress: { address: to },
      //           },
      //         ],
      //       },
      //       saveToSentItems: true, // saves to Sent Items in Outlook
      //     },
      //     {
      //       headers: {
      //         Authorization: `Bearer ${accessToken}`,
      //         "Content-Type": "application/json",
      //       },
      //     },
      //   );

      //   console.log("Outlook Graph API send success to:", to);
      //   return { success: true, to };
      // }
    } catch (error) {
      logger
        .child({ label: `mail-${this.source}` })
        .error(`${this.source} Api Error ::: `, error);
      console.log({ error });
      return { error: error.message || error };
    }
  }
}

export default MailService;
