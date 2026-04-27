import { LRUCache } from 'lru-cache';
import crypto from 'crypto';

class CacheManager {
    constructor( maxSize, options) {
        this.cache = new LRUCache({ max: maxSize, ...options })
    }

    async getCachedData(key, service) {
        let output = [];

        const cachedData = this.cache.get(key);
        if (cachedData) {
            output = cachedData;
        } else {
            output = await service();
            this.cache.set(key, output);
        }

    return output;
    }
    async clearCache() {
        this.cache.clear();
        console.log(`\x1b[34m%s\x1b[0m`, `cache cleared !!!`);
    }
};

function generateCacheKey(endpoint, body) {
    const sortedKeys = Object.keys(body).sort();
    const sortedBodyString = sortedKeys.map((key) => `${key}:${body[key]}`).join("|");
    // return crypto.createHash("sha256").update(endpoint + sortedBodyString).digest("hex");
    return `${endpoint}?${sortedBodyString}`;
}

const EmployeeCache = new CacheManager(100);
const ClientCache = new CacheManager(100);

export { EmployeeCache, ClientCache, generateCacheKey };