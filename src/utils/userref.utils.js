import mongoose from "mongoose";
import { ResponseError, ResponseHandler } from "./wrappers/responseWrapper.util.js";

class UserRefs {
    constructor() {
        this.collection = mongoose.connection.collection("userrefs");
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
                || error.name === 'MulterError'
                || error.name === 'AxiosError'
            ) {
                throw error;
            } else {
                console.log('service layer error ::: ', error);
                ResponseHandler.error(6, 500, error);
            }
        }
    }

    buildMongoFilter(fil = {}) {
        const mongoFilter = {};

        for (const field in fil) {
            const cond = fil[field];

            if (cond.type === "IN") {
                mongoFilter[field] = { $in: cond.value };
                if (cond.organizationId) {
                    mongoFilter.organizationId = cond.organizationId;
                }
            } else if (cond.type === "EQ") {
                mongoFilter[field] = cond.value;
            } else {
                mongoFilter[field] = cond;
            }
        }

        return mongoFilter;
    }

    buildProjection(ret = "") {
        if (!ret) return {};

        return ret.split(" ").reduce((acc, key) => {
            if (key.trim().length) acc[key] = 1;
            return acc;
        }, {});
    }

    getUserDetails({ fil, ret, pg = 1, lim = 10 }) {
        return this.execute(async () => {
            const filter = this.buildMongoFilter(fil);
            const projection = this.buildProjection(ret);

            const data = await this.collection
                .find(filter, { projection })
                .skip((pg - 1) * lim)
                .limit(lim)
                .toArray();

            return data;
        });
    }

    aggregate({ pipeline, pg, lim }) {
        return this.execute(async () => {
            const aggPipeline = [...pipeline];

            if (pg && lim) {
                aggPipeline.push({ $skip: (pg - 1) * lim });
                aggPipeline.push({ $limit: lim });
            }

            const results = await this.collection.aggregate(aggPipeline).toArray();
            return results;
        });
    }

    count({ filter = {} }) {
        return this.execute(async () => {
            const DocsCount = await this.collection.countDocuments(filter);
            return DocsCount;
        });
    }

    async getAllUserDetails({ fil = {}, useAggregate = false, pipeline, pg, lim }) {
        if (useAggregate) {
            return this.aggregate({ pipeline, pg, lim });
        }
        return this.getUserDetails({ fil, pg, lim });
    }
}

export default new UserRefs();