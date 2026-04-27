import { processEncryption } from "../../utils/common.js";
import { services } from "../../utils/dbRegistry.util.js";
import CollectionService from "../collection.service.js";

class OAuthService {
    constructor(provider, isNew = false, category = null, type = null) {
        this.provider = provider;
        this.credentials = null;

        // For new Integrationbs schema dilsekh - 120226
        this.isNew = isNew;
        this.category = category;
        this.type = type;

        this.credInstance = isNew ? services['Integrationbs'] : new CollectionService('integrations');
        this.authInstance = new CollectionService('authtokens');
    }

    async loadCredentials() {
        let creds;
        if (!this.isNew) creds = await this.credInstance.findOne({ source: this.provider, isDefault: true });
        else creds = await this.credInstance.service.findOne({ category: this.category, type: this.type, status: 1 });
        if (!creds) throw new Error(`No credentials found for provider: ${this.provider}`);

        this.credentials = {
            clientId: await processEncryption(creds.clientId, 'decrypt'),
            clientSecret: await processEncryption(creds.clientSecret, 'decrypt'),
            redirectUri: creds.redirectUri,
            environment: creds.environment,
            endpoint: creds.endpoint,
            callbackRedirect: creds.callbackRedirect,
            ...(creds.identifier && { identifier: creds.identifier }),
            ...(creds.webhookUrl && { webhookUrl: creds.webhookUrl }),
            ...(creds.appSecret && { appSecret: await processEncryption(creds.appSecret, 'decrypt') }),
            ...(creds.webhookSecret && { webhookSecret: await processEncryption(creds.webhookSecret, 'decrypt') }),
            ...(creds.tenantId && { tenantId: await processEncryption(creds.tenantId, 'decrypt') }), // Outlook - dilsekh 120226
            ...(creds.client_email && { client_email: await processEncryption(creds.client_email, 'decrypt') }), // GSuite - dilsekh 120226
            ...(creds.private_key && { private_key: await processEncryption(creds.private_key, 'decrypt') }), // GSuite - dilsekh 120226
        }
    }

    async storeToken({ source, identifiers, tokens = {}, isDefault, syncSettings, ...rest }) {
        if (!source || !identifiers) throw new Error('Source and identifiers are required to store token');
        const encryptedTokens = {};
        for (const key in tokens) encryptedTokens[key] = await processEncryption(tokens[key], 'encrypt');

        let data = {
            ...(isDefault && {isDefault}),
            ...(syncSettings && { syncSettings }),
            ...identifiers,
            ...encryptedTokens,
            ...rest,
            addedOn: new Date()
        };

        return await this.authInstance.update({ source, ...identifiers }, { $set: data }, { upsert: true });
    }

    async getAuthUri() { // will implement based on requirements
        throw new Error('getAuthUri method not implemented');
    }

    async handleAuthToken() { // will implement based on requirements
        throw new Error('handleAuthToken method not implemented');
    }

    async checkSession(identifier = 'refreshTokenExpiry') {
        const session = await this.authInstance.findOne({ source: this.provider.toLowerCase(), isDefault: true }, {}, false, null, null, true);

        if (!session) throw new Error(`Session not found! Please relogin ${this.provider}!`);
        if (session?.[identifier] < Date.now()) throw new Error(`Session expired! Please relogin ${this.provider}!`); // either delete existing db_document or leave it for history connections tracking
        return {...session, refreshToken: await processEncryption(session.refreshToken, 'decrypt'), 
            ...(session.accessToken && { accessToken: await processEncryption(session.accessToken, 'decrypt') }),
            ...(session.idToken && { idToken: await processEncryption(session.idToken, 'decrypt') })  
        };
    }

};

export default OAuthService;