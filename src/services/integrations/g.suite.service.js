import { google } from "googleapis";
import { gmailGSuiteScopes } from "../../configs/env.config.js";
import logger from "../../utils/logger.util.js";
import OAuthService from "./factory.js";

class GSuiteService extends OAuthService {
    constructor() {
        super('GSuite', true, 11, 1);
        this.client = null;
        this.gmail = null
    }

    static async create() {
        const instance = new GSuiteService();
        return instance;
    }

    async init(from) {
        if (this.client && this.gmail) return;
        await this.loadCredentials();
        this.client = new google.auth.JWT({
            email: this.credentials.client_email,
            key: this.credentials.private_key?.replace(/\\n/g, '\n'),
            scopes: gmailGSuiteScopes,
            subject: from,
        });
        await this.client.authorize();
        this.gmail = google.gmail({ version: "v1", auth: this.client });
    }

    formEmailBody({ query }) {
        const { subject, html, to, from, attachments = [] } = query;
        const boundary = "----=_Part_" + Date.now();

        let messageParts = [];
        messageParts.push(
            `From: ${from}`,
            `To: ${to}`,
            `Subject: ${subject}`,
            "MIME-Version: 1.0",
            `Content-Type: multipart/mixed; boundary="${boundary}"`,
            "",
            `--${boundary}`,
            'Content-Type: text/html; charset="UTF-8"',
            "Content-Transfer-Encoding: 7bit",
            "",
            html || "",
            ""
        );
        // Attachments
        for (const file of attachments) {
            const base64File = Buffer.from(file.content).toString("base64");

            messageParts.push(
                `--${boundary}`,
                `Content-Type: ${file.contentType || "application/octet-stream"}; name="${file.filename}"`,
                "Content-Transfer-Encoding: base64",
                `Content-Disposition: attachment; filename="${file.filename}"`,
                "",
                base64File,
                ""
            );
        }
        messageParts.push(`--${boundary}--`);
        const rawEmail = messageParts.join("\r\n");

        const encodedEmail = Buffer.from(rawEmail)
            .toString("base64")
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");
        return encodedEmail;
    }

    async sendMail({ query, template, payload = {} }) {
        try {
            const { from } = query;
            await this.init(from);

            const encodedEmail = this.formEmailBody({ query })
            await this.gmail.users.messages.send({ userId: "me", requestBody: { raw: encodedEmail }, });
            return { success: true, status: 202, provider: "gsuite" };
        } catch (error) {
            logger.child({ label: 'gsuite' }).error(`GSuite Api Error ::: `, error);
            console.log({ error });
            return { error: error.message || error }; // to save in db
        }
    }
}

export default GSuiteService;
