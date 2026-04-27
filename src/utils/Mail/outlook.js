import axios from "axios";
import { htmlToText } from "html-to-text";
import mongoose from "mongoose";
import OutlookService from "../../services/integrations/outlook.service.js";

export const getOutlookMail = async (payload) => {
  try {
    const { email, uiid, timeframe = "24h", authId, skip = 0 } = payload || {};

    if (!email || !uiid) {
      throw new Error("email and uiid are required");
    }

    /** ------------------ DB: Candidate ------------------ **/
    const CandidateCollection = mongoose.connection.collection("candidates");
    let relatedTitles = [];

    if (uiid && uiid !== "all") {
      const candidate = await CandidateCollection.findOne(
        { uiid: Number(uiid) },
        { projection: { "preferences.titles": 1 } },
      );
      if (!candidate) {
        return { data: [], hasMore: false }; 
      }

      relatedTitles =
        candidate?.preferences?.titles?.map((t) =>
          String(t).toLowerCase().trim(),
        ) || [];

      if (!relatedTitles.length) return { data: [], hasMore: false }; //
    }
    const outlook = await OutlookService.create(authId); // correct
    // //  always valid token
    const access_token = await outlook.getValidAccessToken();
    /** ------------------ Timeframe ------------------ **/
    const getTimeframeISO = () => {
      const now = Date.now();

      const timeframeMap = {
        "24h": 24,
        "48h": 48,
        "72h": 72,
        "1w": 24 * 7,
      };

      const hours = timeframeMap[timeframe] || 24;

      return new Date(now - hours * 60 * 60 * 1000).toISOString();
    };

    /** ------------------ Fetch Emails ------------------ **/
    const fetchOutlookEmails = async () => {
      try {
        const since = getTimeframeISO();

        const response = await axios.get(
          "https://graph.microsoft.com/v1.0/me/messages",
          {
            headers: {
              Authorization: `Bearer ${access_token}`,
            },
            params: {
              $filter: `receivedDateTime ge ${since}`,
              $top: 20, //  20 per page
              $skip: skip,
              $orderby: "receivedDateTime DESC",
              $expand: "attachments",
            },
          },
        );

        const hasMore = !!response.data["@odata.nextLink"];
        return {
          emails: response?.data?.value || [],
          hasMore,
        };
      } catch (error) {
        const msg =
          error?.response?.data?.error?.message ||
          error.message ||
          "Unknown error";

        throw new Error(`Outlook API error: ${msg}`);
      }
    };

    /** ------------------ Normalize ------------------ **/
    const normalizeEmail = (mail) => ({
      id: mail.id,
      subject: mail.subject || "",
      body: mail.body?.content || "",
      preview: mail.bodyPreview || "",
      from: mail.from?.emailAddress?.address || "",
      to:
        mail.toRecipients?.map((r) => r.emailAddress?.address).join(", ") || "", //      fromName: mail.from?.emailAddress?.name || "",
      receivedAt: mail.receivedDateTime,
      attachments: (mail.attachments || []).map((att) => ({
        filename: att.name,
        contentType: att.contentType,
        size: att.size,
        attachmentId: att.id,
      })),
    });

    /** ------------------ Filter Logic ------------------ **/
    const isRelevantMail = (mail) => {
      if (!relatedTitles.length) return true;
      const text = `${mail.subject} ${mail.body}`.toLowerCase();

      return relatedTitles.some((title) => text.includes(title));
    };

    /** ------------------ MAIN FLOW ------------------ **/
    const { emails: rawEmails, hasMore } = await fetchOutlookEmails(); 
    if (!rawEmails.length) return { data: [], hasMore: false };

    const normalizedEmails = rawEmails.map(normalizeEmail);

    const filteredEmails = normalizedEmails.filter(isRelevantMail);

    if (!filteredEmails.length) {
      return { data: [], hasMore: false }; //
    }

    /** ------------------ Clean Body ------------------ **/
    const finalEmails = filteredEmails.map((mail) => ({
      ...mail,
      // body: htmlToText(mail.body || "", {
      //   wordwrap: 100,
      //   selectors: [{ selector: "img", format: "skip" }],
      // }), 
      body: mail.body || "",
    }));

    return { data: finalEmails, hasMore };
  } catch (error) {
    return { data: [], hasMore: false };
  }
};
