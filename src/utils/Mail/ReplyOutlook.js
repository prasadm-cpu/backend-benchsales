
import axios from "axios";
import mongoose from "mongoose";
import { ResponseHandler } from "../wrappers/responseWrapper.util.js";
import OutlookService from "../../services/integrations/outlook.service.js";

export const ReplyOutlook = async (authId, messageId, comment, files = []) => {
  try {
    if (!authId || !messageId || !comment) {
      return ResponseHandler.error(21, 400, "Missing required fields");
    }

    if (!mongoose.connection?.readyState) {
      return ResponseHandler.error(21, 500, "Database not connected");
    }

  

    const outlook = await OutlookService.create(authId); // correct
    // //  always valid token
    const access_token = await outlook.getValidAccessToken();

    if (!access_token) {
      return ResponseHandler.error(21, 404, "Account not found");
    }

    const accessToken = access_token;

    const attachments = files.map((file) => ({
      "@odata.type": "#microsoft.graph.fileAttachment",
      name: file.originalname,
      contentType: file.mimetype,
      contentBytes: file.buffer.toString("base64"),
    }));

    await axios.post(
      `https://graph.microsoft.com/v1.0/me/messages/${messageId}/reply`,
      { comment, ...(attachments.length > 0 && { message: { attachments } }) },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      },
    );

    return ResponseHandler.success(1, 200, "Reply sent successfully");
  } catch (err) {
    console.error("Outlook Reply Error:", err?.response?.data || err.message);

    return ResponseHandler.error(
      21,
      err?.response?.status || 500,
      err?.message || "Failed to send reply",
    );
  }
};
