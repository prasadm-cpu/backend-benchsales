import { google } from "googleapis";
import mongoose from "mongoose";
import { htmlToText } from "html-to-text";

const GMAIL_CLIENT_ID = process.env.GMAIL_CLIENT_ID;
const GMAIL_CLIENT_SECRET = process.env.GMAIL_CLIENT_SECRET;

export const getGmailMail = async (payload) => {
  try {
    const { email, uiid, timeframe = "24h", authId, pageToken } = payload || {};

    if (!email || !uiid) throw new Error("email and uiid are required");

    /** ------------------ DB: Candidate ------------------ **/
    const CandidateCollection = mongoose.connection.collection("candidates");
    let relatedTitles = [];
    if (uiid && uiid !== "all") {
      const candidate = await CandidateCollection.findOne(
        { uiid: Number(uiid) },
        { projection: { "preferences.titles": 1 } },
      );

      if (!candidate) return { data: [], nextPageToken: null };
      relatedTitles =
        candidate?.preferences?.titles?.map((t) =>
          String(t).toLowerCase().trim(),
        ) || [];

      if (!relatedTitles.length) return { data: [], nextPageToken: null };
    }

    const getAttachments = (payload) => {
      let attachments = [];

      const traverse = (parts = []) => {
        for (const part of parts) {
          if (part.filename && part.body?.attachmentId) {
            attachments.push({
              filename: part.filename,
              mimeType: part.mimeType,
              attachmentId: part.body.attachmentId,
              size: part.body.size,
            });
          }

          if (part.parts) {
            traverse(part.parts);
          }
        }
      };

      traverse(payload.parts || []);
      return attachments;
    };
    /** ------------------ Gmail Auth ------------------ **/
    const authTokenCollection = mongoose.connection.collection("authtokens");
    const authToken = await authTokenCollection.findOne({
      uiid: Number(authId),
    });

    if (!authToken?.refresh_token)
      throw new Error("Gmail auth token not found");

    // oAuth2Client handles refresh automatically — no manual refresh needed
    const oAuth2Client = new google.auth.OAuth2(
      GMAIL_CLIENT_ID,
      GMAIL_CLIENT_SECRET,
    );
    oAuth2Client.setCredentials({
      refresh_token: authToken.refresh_token,
      access_token: authToken.access_token,
    });

    const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

    /** ------------------ Timeframe ------------------ **/
    const getTimeframeISO = () => {
      const timeframeMap = { "24h": 24, "48h": 48, "72h": 72, "1w": 24 * 7 };
      const hours = timeframeMap[timeframe] || 24;
      // Gmail uses epoch seconds in its query
      return Math.floor((Date.now() - hours * 60 * 60 * 1000) / 1000);
    };

    /** ------------------ Fetch Emails ------------------ **/
    const fetchGmailEmails = async () => {
      const after = getTimeframeISO();

      // List message IDs matching timeframe
      const listRes = await gmail.users.messages.list({
        userId: "me",
        q: `after:${after}`,
        maxResults: 20,
        pageToken: pageToken || undefined,
      });

      const messages = listRes.data.messages || [];
      const nextPageToken = listRes.data.nextPageToken || null;
      if (!messages.length) return { emails: [], nextPageToken: null };
      // Fetch full message details in parallel
      const fullMessages = await Promise.all(
        messages.map((msg) =>
          gmail.users.messages.get({
            userId: "me",
            id: msg.id,
            format: "full",
          }),
        ),
      );

      // return fullMessages.map((res) => res.data);
      return {
        emails: fullMessages.map((res) => res.data),
        nextPageToken, //  return to caller
      };
    };

    /** ------------------ Normalize ------------------ **/
    const getHeader = (headers, name) =>
      headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())
        ?.value || "";

    const getBody = (payload) => {
      // Check direct body first
      if (payload?.body?.data) {
        return Buffer.from(payload.body.data, "base64").toString("utf-8");
      }
      // Check parts for text/html
      const htmlPart = payload?.parts?.find((p) => p.mimeType === "text/html");
      if (htmlPart?.body?.data) {
        return Buffer.from(htmlPart.body.data, "base64").toString("utf-8");
      }
      // Fallback to text/plain
      const textPart = payload?.parts?.find((p) => p.mimeType === "text/plain");
      if (textPart?.body?.data) {
        return Buffer.from(textPart.body.data, "base64").toString("utf-8");
      }
      return "";
    };

    const normalizeEmail = (mail) => {
      const headers = mail.payload?.headers || [];
      const body = getBody(mail.payload);
      return {
        id: mail.id,
        subject: getHeader(headers, "subject"),
        body,
        preview: mail.snippet || "",
        to: getHeader(headers, "to"), //  add this
        from: getHeader(headers, "from"),
        fromName: getHeader(headers, "from").split("<")[0].trim(),
        receivedAt: new Date(parseInt(mail.internalDate)).toISOString(),
        attachments: getAttachments(mail.payload),
      };
    };

    /** ------------------ Filter Logic ------------------ **/
    const isRelevantMail = (mail) => {
      if (!relatedTitles.length) return true;

      const text = `${mail.subject} ${mail.body}`.toLowerCase();

      return relatedTitles.some((title) => text.includes(title));
    };

    /** ------------------ MAIN FLOW ------------------ **/
    const { emails: rawEmails, nextPageToken } = await fetchGmailEmails();
    if (!rawEmails.length) return { data: [], nextPageToken: null };
    const normalizedEmails = rawEmails.map(normalizeEmail);

    /** ------------------ Clean Body ------------------ **/
    const cleanedEmails = normalizedEmails.map((mail) => ({
      ...mail,
      // body: htmlToText(mail.body || "", {
      //   wordwrap: 100,
      //   selectors: [{ selector: "img", format: "skip" }],
      // }),
      body: mail.body || "",
    }));
    const filteredEmails = cleanedEmails.filter(isRelevantMail);
    if (!filteredEmails.length) return { data: [], nextPageToken: null };
    return { data: filteredEmails, nextPageToken };
  } catch (error) {
    console.error("getGmailMail error:", error.message);
    return { data: [], nextPageToken: null }; //  not []
  }
};

// import { google } from "googleapis";
// import mongoose from "mongoose";
// import { htmlToText } from "html-to-text";

// const GMAIL_CLIENT_ID = process.env.GMAIL_CLIENT_ID;
// const GMAIL_CLIENT_SECRET = process.env.GMAIL_CLIENT_SECRET;

// export const getGmailMail = async (payload) => {
//   try {
//     const { email, uiid, timeframe = "24h", authId } = payload || {};

//     if (!email || !uiid) throw new Error("email and uiid are required");

//     /** ------------------ DB: Candidate ------------------ **/
//     const CandidateCollection = mongoose.connection.collection("candidates");
//     const candidate = await CandidateCollection.findOne(
//       { uiid: Number(uiid) },
//       { projection: { "preferences.titles": 1 } },
//     );

//     if (!candidate) return [];

//     const relatedTitles =
//       candidate?.preferences?.titles?.map((t) =>
//         String(t).toLowerCase().trim(),
//       ) || [];

//     if (!relatedTitles.length) return [];

//     /** ------------------ Gmail Auth ------------------ **/
//     const authTokenCollection = mongoose.connection.collection("authtokens");
//     const authToken = await authTokenCollection.findOne({
//       uiid: Number(authId),
//     });

//     if (!authToken?.refresh_token)
//       throw new Error("Gmail auth token not found");

//     const oAuth2Client = new google.auth.OAuth2(
//       GMAIL_CLIENT_ID,
//       GMAIL_CLIENT_SECRET,
//     );
//     oAuth2Client.setCredentials({
//       refresh_token: authToken.refresh_token,
//       access_token: authToken.access_token,
//     });

//     const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

//     /** ------------------ Timeframe ------------------ **/
//     const getTimeframeSeconds = () => {
//       const timeframeMap = { "24h": 24, "48h": 48, "72h": 72, "1w": 24 * 7 };
//       const hours = timeframeMap[timeframe] || 24;
//       return Math.floor((Date.now() - hours * 60 * 60 * 1000) / 1000);
//     };

//     /** ------------------ Helpers ------------------ **/
//     const getHeader = (headers, name) =>
//       headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())
//         ?.value || "";

//     const getBody = (payload) => {
//       if (payload?.body?.data) {
//         return Buffer.from(payload.body.data, "base64").toString("utf-8");
//       }
//       const htmlPart = payload?.parts?.find((p) => p.mimeType === "text/html");
//       if (htmlPart?.body?.data) {
//         return Buffer.from(htmlPart.body.data, "base64").toString("utf-8");
//       }
//       const textPart = payload?.parts?.find((p) => p.mimeType === "text/plain");
//       if (textPart?.body?.data) {
//         return Buffer.from(textPart.body.data, "base64").toString("utf-8");
//       }
//       return "";
//     };

//     const cleanBody = (html) =>
//       htmlToText(html || "", {
//         wordwrap: 100,
//         selectors: [{ selector: "img", format: "skip" }],
//       });

//     const normalizeMessage = (msg) => {
//       const headers = msg.payload?.headers || [];
//       const rawBody = getBody(msg.payload);
//       return {
//         id: msg.id,
//         from: getHeader(headers, "from"),
//         fromName: getHeader(headers, "from").split("<")[0].trim(),
//         subject: getHeader(headers, "subject"),
//         body: cleanBody(rawBody), // always clean before returning
//         preview: msg.snippet || "",
//         receivedAt: new Date(parseInt(msg.internalDate)).toISOString(),
//       };
//     };

//     /** ------------------ Fetch Threads (same as Gmail inbox) ------------------ **/
//     const fetchGmailThreads = async () => {
//       const after = getTimeframeSeconds();

//       // Fetch threads — exactly like Gmail inbox (no duplicate replies)
//       const listRes = await gmail.users.threads.list({
//         userId: "me",
//         q: `after:${after}`,
//         maxResults: 50,
//       });

//       const threads = listRes.data.threads || [];
//       if (!threads.length) return [];

//       const fullThreads = await Promise.all(
//         threads.map((t) =>
//           gmail.users.threads.get({
//             userId: "me",
//             id: t.id,
//             format: "full",
//           }),
//         ),
//       );

//       return fullThreads.map((res) => {
//         const messages = res.data.messages || [];
//         const latest = messages[messages.length - 1]; // latest for preview
//         const isThread = messages.length > 1;

//         return {
//           threadId: res.data.id,
//           isThread, // true = has replies, false = single mail
//           messageCount: messages.length,
//           // Latest message shown in list view (like Gmail)
//           latest: normalizeMessage(latest),
//           // All messages shown when thread is expanded
//           messages: isThread ? messages.map(normalizeMessage) : [],
//         };
//       });
//     };

//     /** ------------------ Filter Logic ------------------ **/
//     // Filter on cleaned text — no HTML noise
//     const isRelevantThread = (thread) => {
//       const { latest, messages, isThread } = thread;

//       // Check latest message
//       const latestText = `${latest.subject} ${latest.body}`.toLowerCase();
//       if (relatedTitles.some((title) => latestText.includes(title)))
//         return true;

//       // For threads, also check if any message in thread matches
//       if (isThread) {
//         return messages.some((msg) => {
//           const text = `${msg.subject} ${msg.body}`.toLowerCase();
//           return relatedTitles.some((title) => text.includes(title));
//         });
//       }

//       return false;
//     };

//     /** ------------------ MAIN FLOW ------------------ **/
//     const threads = await fetchGmailThreads();
//     if (!threads.length) return [];

//     const filteredThreads = threads.filter(isRelevantThread);
//     if (!filteredThreads.length) return [];

//     return filteredThreads;
//   } catch (error) {
//     console.error("getGmailMail error:", error.message);
//     return [];
//   }
// };
