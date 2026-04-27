 import mongoose from "mongoose";
 import { google } from "googleapis"; 



export const downloadGmailAttachment = async (req, res) => {
  try {
    const { attachmentId, messageId, filename, authId } = req.query;

    const authTokenCollection = mongoose.connection.collection("authtokens");
    const authToken = await authTokenCollection.findOne({ uiid: Number(authId) });

    const oAuth2Client = new google.auth.OAuth2(
      process.env.GMAIL_CLIENT_ID,
      process.env.GMAIL_CLIENT_SECRET
    );
    oAuth2Client.setCredentials({
      refresh_token: authToken.refresh_token,
      access_token: authToken.access_token,
    });

    const gmail = google.gmail({ version: "v1", auth: oAuth2Client });

    const attachment = await gmail.users.messages.attachments.get({
      userId: "me",
      messageId,
      id: attachmentId,
    });

    // const fileBuffer = Buffer.from(attachment.data.data, "base64url");
    const base64Data = attachment.data.data
  .replace(/-/g, "+")
  .replace(/_/g, "/");
const fileBuffer = Buffer.from(base64Data, "base64");

    //  detect correct MIME type from filename
    const getMimeType = (filename) => {
      const ext = filename?.split(".").pop()?.toLowerCase();
      const mimeTypes = {
        pdf:  "application/pdf",
        doc:  "application/msword",
        docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        xls:  "application/vnd.ms-excel",
        xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        png:  "image/png",
        jpg:  "image/jpeg",
        jpeg: "image/jpeg",
        txt:  "text/plain",
        zip:  "application/zip",
      };
      return mimeTypes[ext] || "application/octet-stream";
    };

    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Type", getMimeType(filename)); //  correct MIME type
    res.setHeader("Content-Length", fileBuffer.length);
    res.send(fileBuffer);
  } catch (err) {
    console.error("Gmail attachment download error:", err);
    res.status(500).json({ error: "Failed to download attachment" });
  }
};