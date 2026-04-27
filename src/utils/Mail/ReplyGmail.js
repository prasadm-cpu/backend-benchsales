import { google } from "googleapis";
import mongoose from "mongoose";
import { ResponseHandler } from "../wrappers/responseWrapper.util.js";

const GMAIL_CLIENT_ID = process.env.GMAIL_CLIENT_ID;
const GMAIL_CLIENT_SECRET = process.env.GMAIL_CLIENT_SECRET;

export const ReplyGmail = async (authId, messageId, comment, files = []) => {
  try {


    console.log(files);
console.log(files[0]?.buffer?.length);
    if (!authId || !messageId || !comment) {
      return ResponseHandler.error(21, 400, "Missing required fields");
    }

    if (!mongoose.connection?.readyState) {
      return ResponseHandler.error(21, 500, "Database not connected");
    }

    /** ------------------ Auth ------------------ **/
    const authTokenCollection = mongoose.connection.collection("authtokens");
    const authToken = await authTokenCollection.findOne({
      uiid: Number(authId),
    });

    if (!authToken?.refresh_token) {
      return ResponseHandler.error(21, 404, "Gmail account not found");
    }

    const oAuth2Client = new google.auth.OAuth2(
      GMAIL_CLIENT_ID,
      GMAIL_CLIENT_SECRET,
    );
    oAuth2Client.setCredentials({
      refresh_token: authToken.refresh_token,
      access_token: authToken.access_token,
    });

    const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

    /** ------------------ Fetch Original Message ------------------ **/
    // Need original to get threadId, Message-ID header for proper threading
    const original = await gmail.users.messages.get({
      userId: "me",
      id: messageId,
      format: "full",
    });

    const headers = original.data.payload?.headers || [];
    const getHeader = (name) =>
      headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ||
      "";

    const threadId = original.data.threadId;
    const originalMessageId = getHeader("Message-ID"); // for In-Reply-To header
    const subject = getHeader("subject");
    const extractEmail = (str) => {
      const match = str?.match(/<(.+?)>/);
      return match ? match[1] : str;
    };

    const replyToRaw = getHeader("reply-to") || getHeader("from");
    const replyTo = extractEmail(replyToRaw);
    const fromEmail = authToken.email;

    /** ------------------ Build Raw MIME Message ------------------ **/
    // Gmail reply requires raw RFC 2822 format with threading headers
    const boundary = `boundary_${Date.now()}`;
    const hasAttachments = files.length > 0;

    const mimeLines = [
      `To: ${replyTo}`,
      `From: ${fromEmail}`,
      `Subject: Re: ${subject}`,
      `In-Reply-To: ${originalMessageId}`, // links to original for threading
      `References: ${originalMessageId}`, // links to original for threading
      `MIME-Version: 1.0`,
      hasAttachments
        ? `Content-Type: multipart/mixed; boundary="${boundary}"`
        : `Content-Type: text/html; charset=UTF-8`,
      ``,
    ];

    if (hasAttachments) {
      const chunkBase64 = (b64) => (b64.match(/.{1,76}/g) || []).join("\r\n");

      // Body part
      mimeLines.push(
        `--${boundary}`,
        `Content-Type: text/html; charset=UTF-8`,
        `Content-Transfer-Encoding: 7bit`,
        ``,
        comment,
        ``,
      );

      // Attachments
      for (const file of files) {
        const base64 = chunkBase64(file.buffer.toString("base64"));

        mimeLines.push(
          `--${boundary}`,
          `Content-Type: ${file.mimetype}; name="${file.originalname}"`,
          `Content-Transfer-Encoding: base64`,
          `Content-Disposition: attachment; filename="${file.originalname}"`,
          ``,
          base64,
          ``,
        );
      }

      mimeLines.push(`--${boundary}--`);
    } else {
      mimeLines.push(`Content-Transfer-Encoding: 7bit`, ``, comment);
    }

    const rawMessage = mimeLines.join("\r\n");
    const encodedMessage = Buffer.from(rawMessage)
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    /** ------------------ Send ------------------ **/
    await gmail.users.messages.send({
      userId: "me",
      requestBody: {
        raw: encodedMessage,
        threadId, // ensures reply appears in same thread
      },
    });

    return ResponseHandler.success(1, 200, "Reply sent successfully");
  } catch (err) {
    console.error("Gmail Reply Error:", err?.response?.data || err.message);
    return ResponseHandler.error(
      21,
      err?.response?.status || 500,
      err?.message || "Failed to send reply",
    );
  }
};
