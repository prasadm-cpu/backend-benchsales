import { createHmac } from "crypto";
import { AsyncWrapper, ResponseHandler } from "../utils/wrappers/responseWrapper.util.js";
import { qbCreds } from "../configs/env.config.js";

export const verifyQBWebhookReq =  AsyncWrapper(async (req, _, next) => {
    const signature = req.headers['intuit-signature'];
    const payload = JSON.stringify(req.body);

    let hash = createHmac('sha256', qbCreds.webhook_secret).update(payload).digest('base64');
    if (signature !== hash) ResponseHandler.error(7, 403, undefined, 'Forbidden QB-webhook Access!');
    next();
});