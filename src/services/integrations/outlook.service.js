// import { Client } from "@microsoft/microsoft-graph-client";
// import { ClientSecretCredential } from '@azure/identity';
// import OAuthService from "./factory.js";
// import logger from "../../utils/logger.util.js";

// class OutlookService extends OAuthService {
//     #baseUrl = 'https://graph.microsoft.com/.default';
//     #credential = null;

//     constructor() {
//         super('Outlook', true, 11, 2);
//         this.client = null;
//     }

//     static async create() {
//         const instance = new OutlookService();
//         await instance.init();
//         return instance;
//     }

//     async init() {
//         if (this.client) return;
//         await this.loadCredentials();
//         this.#credential = new ClientSecretCredential(
//             // this.credentials.appSecret, // Tenant ID
//             this.credentials.tenantId, // Tenant ID
//             this.credentials.clientId, // Client ID
//             this.credentials.clientSecret // Client Secret
//         );

//         this.client = Client.initWithMiddleware({
//             authProvider: {
//                 getAccessToken: async () => {
//                     const token = await this.#credential.getToken(this.#baseUrl);
//                     return token.token;
//                 }
//             }
//         });
//     }

//     async sendMail({ query, template, payload = {} }) {
//         try {
//             // if (!query && !query.from) throw new Error('Sender mail is missing!');
//             const { subject, html, to, from, attachments = [] } = query;

//             // Attachments
//             const formattedAttachments = attachments.map(file => ({
//                 "@odata.type": "#microsoft.graph.fileAttachment",
//                 name: file.filename,
//                 contentType: file.contentType || "application/octet-stream",
//                 contentBytes: Buffer.isBuffer(file.content)
//                     ? file.content.toString("base64")
//                     : Buffer.from(file.content).toString("base64")
//             }));

//             // Note: Microsoft Graph sendMail doesn't return any JSON response
//             await this.client.api(`/users/${from}/sendMail`).post({
//                 message: {
//                     subject: subject,
//                     body: { contentType: "HTML", content: html },
//                     toRecipients: [
//                         {
//                             emailAddress: { address: to },
//                         }
//                     ],
//                     ...(formattedAttachments.length > 0 && { attachments: formattedAttachments })
//                 },
//             });
//             return { success: true, status: 202, provider: "outlook" };
//         } catch (error) {
//             logger.child({ label: 'outlook' }).error(`Outlook Api Error ::: `, error);
//             console.log({ error });
//             return { error: error.message || error }; // to save in db
//         }
//     }
// }

// export default OutlookService;

import axios from "axios";
import OAuthService from "./factory.js";
import logger from "../../utils/logger.util.js";
import mongoose from "mongoose";

class OutlookService extends OAuthService {
  constructor() {
    super("Outlook", true, 11, 2);
    this.accessToken = null;
    this.credentials = null;
  }

  static async create(accessId) {
    const instance = new OutlookService();
    await instance.init(accessId);
    return instance;
  }

  // JUST ADDING THIS FOR ENSURE THAT ACCESS TOKEN IS REFRESHED BECUAE SOMETIME FOR MAIL THAT TOKEN HAS BEEN GETTGIN  EXPIRED BETWEEN CALLIN MAIL AND SENDING MAIL

  async getValidAccessToken() {
    const authTokenCollection = mongoose.connection.collection("authtokens");

    const authToken = await authTokenCollection.findOne({
      email: this.credentials.email,
      source: "outlook",
    });

    if (!authToken) throw new Error("Auth token not found");

    let accessToken = authToken.access_token;

    const isExpired =
      !authToken.expiry_date || Date.now() > authToken.expiry_date - 60000;

    if (isExpired && authToken.refresh_token) {
      const params = new URLSearchParams();
      params.append("client_id", process.env.OUTLOOK_CLIENT_ID);
      params.append("client_secret", process.env.OUTLOOK_CLIENT_SECRET);
      params.append("refresh_token", authToken.refresh_token);
      params.append("grant_type", "refresh_token");
      params.append("scope", "offline_access Mail.Read Mail.Send User.Read");

      const tokenRes = await axios.post(
        "https://login.microsoftonline.com/common/oauth2/v2.0/token",
        params.toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" } },
      );

      accessToken = tokenRes.data.access_token;

      await authTokenCollection.updateOne(
        { _id: authToken._id },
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

      console.log(" Token refreshed");
    }

    return accessToken;
  }

  async init(accessId) {
    // Load AuthToken
    const authTokenCollection = mongoose.connection.collection("authtokens");
    const authToken = await authTokenCollection.findOne({
      uiid: Number(accessId),
    });

    if (!authToken?.access_token)
      throw new Error("Outlook access token not found!");

    // Refresh if expired
    let accessToken = authToken.access_token;
    const isExpired =
      authToken.expiry_date && Date.now() > authToken.expiry_date - 60000;

    if (isExpired && authToken.refresh_token) {
      const params = new URLSearchParams();
      params.append("client_id", process.env.OUTLOOK_CLIENT_ID);
      params.append("client_secret", process.env.OUTLOOK_CLIENT_SECRET);
      params.append("refresh_token", authToken.refresh_token);
      params.append("grant_type", "refresh_token");
      params.append("scope", "offline_access Mail.Read Mail.Send User.Read");

      const tokenRes = await axios.post(
        "https://login.microsoftonline.com/common/oauth2/v2.0/token",
        params.toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" } },
      );

      accessToken = tokenRes.data.access_token;
      await authTokenCollection.updateOne(
        { _id: authToken._id },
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

    this.accessToken = accessToken;
    this.credentials = { email: authToken.email };
    console.log("OutlookService ready for:", authToken.email);
  }

  async sendMail({ query, template, payload = {} }) {
    try {
      const { subject, html, text, to, attachments = [] } = query;

      if (!to) throw new Error("Recipient is missing!");
      if (!this.accessToken) throw new Error("Access token not available!");

      const formattedAttachments = attachments.map((file) => ({
        "@odata.type": "#microsoft.graph.fileAttachment",
        name: file.filename,
        contentType: file.contentType || "application/octet-stream",
        contentBytes: Buffer.isBuffer(file.content)
          ? file.content.toString("base64")
          : Buffer.from(file.content).toString("base64"),
      }));
      const token = await this.getValidAccessToken(); //  /me/sendMail with user's OAuth token — same as POC
      await axios.post(
        "https://graph.microsoft.com/v1.0/me/sendMail",
        {
          message: {
            subject: subject || "",
            body: {
              contentType: "HTML",
              content: html || text || "",
            },
            toRecipients: [{ emailAddress: { address: to } }],
            ...(formattedAttachments.length > 0 && {
              attachments: formattedAttachments,
            }),
          },
          saveToSentItems: true,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`, //  user's token, not app token
            "Content-Type": "application/json",
          },
        },
      );

      console.log("Outlook send success to:", to);
      return { success: true, status: 202, provider: "outlook" };
    } catch (error) {
      logger.child({ label: "outlook" }).error(`Outlook Api Error ::: `, error);
      console.log({ error });
      return { error: error.message || error };
    }
  }
}

export default OutlookService;
