import mongoose from 'mongoose';
import OAuthClient from 'intuit-oauth';
import { qbCreds } from "../configs/env.config.js";
import { qbConfig } from "../configs/quickbooks/index.js";
import { dateToValue, processEncryption, valueToDate } from '../utils/common.js';
import { mapPayloadToQB } from '../utils/qb.util.js';
import CollectionService from './collection.service.js';
import logger from '../utils/logger.util.js';
import { gets3File } from './s3.service.js';
import { lookup } from "mime-types";
import FormData from "form-data";
 
const AuthTokenCollection = mongoose.connection.collection('authtokens');
// AuthTokenCollection.createIndex({ "addedOn": 1 },{ expireAfterSeconds: 20 });

const oauthClient = new OAuthClient({
    clientId: qbCreds.id,
    clientSecret: qbCreds.secret,
    environment: qbCreds.environment,
    redirectUri: qbCreds.redirect,
    logging: true // logs captured under the directory /logs/oAuthClient-log.log
});

function getQBAuthUri(payload) {
    let state = Buffer.from(JSON.stringify(payload ? JSON.parse(payload) : {})).toString('base64');
    return oauthClient.authorizeUri({
        scope: [
            OAuthClient.scopes.Accounting, OAuthClient.scopes.OpenId, OAuthClient.scopes.Profile, OAuthClient.scopes.Email
        ],
        state // forwards state to callback
    });
};

// exchange auth_code_from_url for access_tokens
async function handleQBAuthToken(callbackUrl, payload, isRefresh = false) {
    try {
        const { userId, isDefault = false, lastSyncAt = null, syncSettings } = payload ? isRefresh ? payload : JSON.parse(Buffer.from(payload, 'base64').toString('utf-8')) : {};
        const { token } = isRefresh ? await oauthClient.refresh() : await oauthClient.createToken(callbackUrl);
        const { CompanyName, domain } = await processQBReq('company', 'GET', null, {docId: token.realmId});

        if (!token) throw new Error('Failed to get QB token details!');
        let data = {
            source: 'quickbooks',
            ...(isDefault && {isDefault}),
            userId, lastSyncAt: valueToDate(lastSyncAt, 'unix'),
            realmId: token.realmId,
            companyName: CompanyName,
            intType: domain,
            accessToken: await processEncryption(token.access_token, 'encrypt'),
            refreshToken: await processEncryption(token.refresh_token, 'encrypt'),
            idToken: await processEncryption(token.id_token, 'encrypt'),
            tokenExpiry: valueToDate(token.expires_in),
            refreshTokenExpiry: valueToDate(token.x_refresh_token_expires_in),
            addedOn: valueToDate(token.createdAt, 'unix')
        };

        return await AuthTokenCollection.findOneAndUpdate({ source: 'quickbooks', realmId: token.realmId }, { $set: { ...data, ...(syncSettings && { syncSettings })} }, { upsert: true });
    } catch (error) {
        throw error;
    }
};

async function InitQBSession() {
    try {
        let session = await AuthTokenCollection.findOne({ source: 'quickbooks', isDefault: true });

        if (!session) throw new Error('Session not found! Please relogin QB!');
        if (session.refreshTokenExpiry < Date.now()) throw new Error('Session expired! Please relogin QB!'); // either delete existing db_document or leave it for history connections tracking

        oauthClient.setToken({
            realmId: session.realmId,
            token_type: 'bearer', // as per docs, this always has the value bearer
            access_token: await processEncryption(session.accessToken, 'decrypt'),
            refresh_token: await processEncryption(session.refreshToken, 'decrypt'),
            id_token: await processEncryption(session.idToken, 'decrypt'),
            expires_in: dateToValue(session.tokenExpiry),
            x_refresh_token_expires_in: dateToValue(session.refreshTokenExpiry),
            createdAt: dateToValue(session.addedOn,'unix')
        });

        if (!oauthClient.isAccessTokenValid()) {
            const { userId, syncSettings } = session;
            session = await handleQBAuthToken(null, { userId, lastSyncAt: Date.now(), syncSettings }, true);
        };
    } catch (error) {
        throw error;
    }
};

async function processQBReq(collection, method, query, { docId, update, limit = 25, page = 1, skipMapping = false } = {}, version = 75) {
    const { entity, config } = qbConfig[collection];
    const skip = (page - 1) * limit;
    try {
        if (collection !== 'company') await InitQBSession(); // persists the qb_instance
        const companyId = oauthClient.getToken().realmId;

        const baseUrl = `${qbCreds.endpoint}/v3/company/${companyId}`;
        let url = `${baseUrl}/${entity.toLowerCase()}`;
        let params = { url };
        
        switch (method) {
            case 'GET': {
                if (query) url = `${baseUrl}/query?query=${query} STARTPOSITION ${skip} MAXRESULTS ${limit}`;
                if (docId) url += `/${docId}`;
                break;
            }
            case 'POST': {
                let body = skipMapping ? query : await mapPayloadToQB(query, config, update);
                if (entity === 'upload') {
                    const form = new FormData();
                    const { Attachment, FileName, ...data } = body;
                    let fileBuffer = await (await fetch(await gets3File(Attachment))).arrayBuffer();
                    form.append("file_metadata_01", JSON.stringify(data), { contentType: 'application/json' });
                    form.append("file_content_01", Buffer.from(fileBuffer), { fileName: FileName, contentType: lookup(Attachment) });
                    body = form;
                }
                params = { url, method, body, ...(entity === 'upload' && {headers: {...body.getHeaders(), 'Accept': 'application/json'}}) };
                break;
            }
            case 'DELETE': {
                url += `?operation=delete`
                params = { url, method:'POST', body: query }; // as per documentation
                break;
            }

            default:
                console.log('Invalid method type!!!', method);
                break;
        }

        url += url.includes('?') && (method != 'POST') ? `&minorversion=${version}` : `?minorversion=${version}`;
        params.url = url;
        console.dir({params}, {depth: null});

        const { response } = await oauthClient.makeApiCall(params);
        const fault = response.data?.AttachableResponse?.[0]?.Fault || response.data?.Fault; // QB-SOAP Api responses
        if (fault) throw { response };

        if (method == 'GET' && query) return response.data.QueryResponse?.[entity] || [];
        if (entity === 'upload') return response.data?.AttachableResponse?.[0].Attachable;
        return response.data?.[entity];
    } catch (error) {
            let message;
        if (error.response && error.response.data && (error.response.data.AttachableResponse?.[0]?.Fault || error.response.data.Fault)) {
            const qbError = error.response.data.AttachableResponse?.[0]?.Fault.Error[0] || error.response.data.Fault.Error[0];
            message = `QuickBooks Error: ${qbError.Message} - ${qbError.Detail}`;
        } else {
            message = `Unknown error: ${error.message}`; // to save in db
        }
        logger.child({ label: 'quickbooks' }).error('QuickBooks Api Error ::: ', { intuidId: error.response?.headers?.['intuit_tid'], message, stack: error.stack });
        // throw new Error(message);
        return { error: message }; // to save in db
    }
}

export { getQBAuthUri, handleQBAuthToken, processQBReq };