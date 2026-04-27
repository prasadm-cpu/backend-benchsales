import mongoose from "mongoose";
import { services } from "../utils/dbRegistry.util.js";
import { ResponseHandler } from "../utils/wrappers/responseWrapper.util.js";
import { runCounterTransactionWithRetry } from "../utils/wrappers/transactionWrapper.util.js";

async function getDocFromTarget({filter, multiple = false, collection, retrieve = null, relation = null, index, sort = {}, limit, skipException = false}) {
    if (!filter && !collection) throw Error('Missing collection/payload!');
    let response = {};

    if (collection === 'Dropdown') {
        const flexCollection = mongoose.connection.collection('dropdowns');
        response = await flexCollection.findOne(filter, retrieve);
    } else {
        const serviceInstance = services[collection];
        response = multiple ? await serviceInstance.service.findAll(filter, { select: retrieve, limit, sort }, null, null, 27, `${collection}s`, skipException)
        : await serviceInstance.service.findOne(filter, retrieve, {sort}, null, null, 23, `${collection} doesn't exist`, skipException);
    }
    const result = (retrieve && !multiple) ? retrieve.split('.').reduce((obj, key) => obj && obj[key], response) : response;
    if (index !== null && relation) return result?.[index]?.[relation];
    return result;
};

function getFieldFromUpdatePayload(payload) {
  let result = {};

  for (const op in payload) {
    if (typeof payload[op] !== 'object') continue;
    Object.assign(result, payload[op]);
  }
  
  return result;
}

async function updateFieldInDoc({collection, uiid, updateData, filters, arrayFilters = null, session = null, bulk = false, updateMany = false}) {
    if (!updateData) ResponseHandler.error(2, 500, 'Missing collection update payload!');
  
    const serviceInstance = services[collection];
    if (!serviceInstance) ResponseHandler.error(27, 406, null, `${collection} service`);
    let options = (session || arrayFilters) ? { ...(session && {session}), ...(arrayFilters && {arrayFilters}) } :  null;
    if (bulk) return await serviceInstance.service.bulkWrite(null, updateData, options, null, 27, collection);
    if (updateMany) return await serviceInstance.service.patchAll(filters, updateData, options, 30, collection);

    return await serviceInstance.service.patch({ uiid }, updateData, options, 27, collection);
};

async function upsertDoc({key, filter, collection, payload, update = false, session: funcSession}) {
    if (!collection || !payload) ResponseHandler.error(2, 500, 'Missing collection update payload!');
    let response;
    if (update) {
        response = await services[collection].service.patch(filter, payload, { session: funcSession }, 27, collection);
    } else {
        response = await runCounterTransactionWithRetry(key, async ({ count }, session) => {
            const createdDoc = await services[collection].service.create([{ ...payload, uiid: count }], { session }, false, 31, collection);
            return createdDoc[0];
        });
    }
    if (!response) ResponseHandler.error(31, 500, collection);
    return response;
};

export { getDocFromTarget, getFieldFromUpdatePayload, updateFieldInDoc, upsertDoc };