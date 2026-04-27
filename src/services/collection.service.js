import mongoose from "mongoose";
import { ResponseError, ResponseHandler } from "../utils/wrappers/responseWrapper.util.js";

class CollectionService {
    constructor(collection, ttl = null) {
        if (!collection) ResponseHandler.error(8, 500, "collection name is required");
        this.collectionInstance = mongoose.connection.collection(collection);
        if (ttl !== null) this.enableTTL(ttl);
    }

    async execute(operation) {
        try {
            return await operation();
        } catch (error) {
            if (error instanceof ResponseError
                || error.name === 'CastError'
                || error.name === 'ValidationError'
                || error.name === 'MongooseError'
                || error.name === 'TypeError'
                || error.name === 'ObjectParameterError'
                || error.name === 'AxiosError'
            ) {
                throw error;
            } else {
            console.log('collection-service layer error ::: ', error);
            ResponseHandler.error(6, 500, error);
            }
        }
    }

    enableTTL(expireAfterSeconds) { this.collectionInstance.createIndex({ 'addedOn': 1 }, { expireAfterSeconds }); }

    create(payload, options = {}, validatePayload = false, errorSm = 10, field = 'Record') {
        if (validatePayload) ResponseHandler.error(21, 400);
        return this.execute(async () => {
            const newDoc = await this.collectionInstance.insertOne(payload, options);
            if (!newDoc) ResponseHandler.error(errorSm, 500, `${field} collection data insertion error!!!`);
            return newDoc;
        });
    }

    findOne(filter = {}, options = {}, validatePayload = false, errorSm = 6, field = 'No Document Found!', skipException = false) {
        if (validatePayload) ResponseHandler.error(21, 400);
        return this.execute(async () => {
            const doc = await this.collectionInstance.findOne(filter, options);
            if (!skipException && !doc) ResponseHandler.error(errorSm, 404, field);
            if (!skipException && doc.length === 0) ResponseHandler.error(22, 404, null, field);
            return doc;
        });
    }

    update(filter, updateData, options = {}) {
        return this.execute(async () => await this.collectionInstance.findOneAndUpdate(filter, updateData, { returnDocument: 'after', ...options}));
    }

};

export default CollectionService;