import { masterEndpoint, s2sSecret } from "../configs/env.config.js";
import { computeSignature } from "../utils/common.js";

class ApiService {
    constructor(url = masterEndpoint, communication = 's2s') {
        this.url = url;
        this.comms = communication;
    }

    async request({ endpoint, method = 'GET', options }) {
        try {
            const params = new URLSearchParams(options.params);
            const timestamp = Date.now().toString();
            const headers = {
                'Content-type': 'application/json',
                ...(this.comms === 's2s' && {
                    'X-Signature': computeSignature({ body: options.body || {}, secret: s2sSecret, method, endpoint, timestamp }),
                    'X-Timestamp': timestamp,
                    'X-Client': 'benchsales-service'
                }),
            };

            const res = await fetch(`${this.url}${endpoint}?${params}`, {
                method,
                headers,
                ...options,
                ...(method !== 'GET' ? { body: JSON.stringify(options.body || {}) } : {})
            });

            const text = await res.text(); // get raw response
            try {
                return JSON.parse(text); // try parse JSON
            } catch {
                return { error: text }; // fallback to plain text
            }

        } catch (error) {
            console.error(`APIConnector HTTP Error: [${method}] /${endpoint}`, error.message);
            throw error;
        }
    }

    // extend for socket methods between servers
}

export default ApiService;