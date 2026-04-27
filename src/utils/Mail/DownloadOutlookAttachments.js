import OutlookService from "../../services/integrations/outlook.service.js";
import axios from "axios";


export const downloadOutlookAttachment = async (req, res) => {
  try {
    const { attachmentId, messageId, filename, authId } = req.query;

    const outlook = await OutlookService.create(authId);
    const access_token = await outlook.getValidAccessToken();

    const response = await axios.get(
      `https://graph.microsoft.com/v1.0/me/messages/${messageId}/attachments/${attachmentId}/$value`,
      {
        headers: { Authorization: `Bearer ${access_token}` },
        responseType: "arraybuffer", // ✅ get raw bytes from Microsoft
      },
    );

    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Content-Length", response.data.byteLength);
    res.send(Buffer.from(response.data));
  } catch (err) {
    console.error("Outlook attachment download error:", err);
    res.status(500).json({ error: "Failed to download attachment" });
  }
};