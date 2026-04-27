import { processQBReq } from "../services/qb.service.js";
import { services } from "../utils/dbRegistry.util.js";
import { buildQBQuery, getQBObjByTarget, mapPayloadToQB } from "../utils/qb.util.js";
import { ResponseHandler } from "../utils/wrappers/responseWrapper.util.js";

async function syncEntityToQB(entity, source, update = false) {
    if (!entity && !source) ResponseHandler.error(2, 500, 'Missing collection/payload!', 'QB');

    if (update && (!source?.qbSync.id && !source?.qbSync.token)) ResponseHandler.error(21, 404, `QB Id & SyncToken missing!`);
    const response = await processQBReq(entity, 'POST', source);
    if (response.error) {
        return { qbSync: { ...(update && payload.qbSync), status: 1, error: response.error } };
    }
    return { qbSync: { status: 2, id: response.Id, token: Number(response.SyncToken), lastSync: new Date(response.MetaData.LastUpdatedTime) } };
};

async function getQBUpdateData(collection, id, uiid) {
    if (!collection && !id) ResponseHandler.error(2, 500, 'Missing collection/qbId!', 'QB');
    const { dbConfig } = getQBObjByTarget(collection, 'collection');

    const qbDoc = await processQBReq(services[collection].qbEntity, 'GET', null, { docId: id });
    console.dir({qbDoc}, { depth: null });
    if (qbDoc.error) ResponseHandler.error(2, 500, qbDoc.error, 'QB');
    return [{ type: 'SET', value: await mapPayloadToQB(qbDoc, dbConfig, null, uiid) }];
};

const qbPayloadConfig = {
    items: {
        Invoice: async ({title, relation}) => ({ title, incAccId: await upsertQBRecord({ collection: 'accounts', filter: { Name: 'Sales of Product Income' }, retrieve: 'Id', relation}) }),
        APInvoice: async ({title, relation}) => ({ title, expAccId: await upsertQBRecord({ collection: 'accounts', filter: { Name: 'Cost of Goods Sold' }, retrieve: 'Id', relation }) })
    },
    accounts: {
        Invoice: async () => ({ title: 'Sales of Product Income', accType: 'Income', accSubType: 'SalesOfProductIncome'}), // setting default title as per email 01/07/25
        APInvoice: async () => ({ title: 'Cost of Goods Sold', accType: 'Cost of Goods Sold', accSubType: 'CostOfLaborCos'}), // setting default title as per email 03/07/25
        Discount: async ({title}) => ({ title, accType: 'Income', accSubType: 'DiscountsRefundsGiven'})
    }
};

async function upsertQBRecord({collection: entity, filter, retrieve = 'Id', relation}) {
    if (!entity && !filter) ResponseHandler.error(2, 500, 'Missing entity/query!', 'QB');

    const [key, value] = Object.entries(filter)[0];
    const qbQuery = buildQBQuery(entity, { [key]: { type: 'EQ', value } }, retrieve);

    let qbDoc = await processQBReq(entity, 'GET', qbQuery);
    console.dir({method: 'GET', qbDoc, retrieve}, { depth: null });
    if ((!qbDoc || qbDoc.length === 0) && !relation) ResponseHandler.error(22, 500, `Missing QB-${entity} for "${value}"`, `QB-${entity} for "${value}"`);
    if (!qbDoc || qbDoc.length === 0) {
        let newDoc = await processQBReq(entity, 'POST', await qbPayloadConfig[entity][relation]({title: value, relation}));
        console.dir({method: 'POST', newDoc, retrieve}, { depth: null });
        return newDoc?.[retrieve];
    }
    return qbDoc[0]?.[retrieve];
};




const extractUserId = (clientFilter = {}) => {
  const keys = ["assignedBy", "reportTo", "addedBy", "userId"];
  

  for (const key of keys) {
    const source = clientFilter[key];
    if (!source) continue;

    // { type: 'IN', value: 231 }
    if (typeof source === "object" && "value" in source) {
      const id = parseInt(source.value, 10);
      if (Number.isInteger(id)) return id;
    }

    // direct number
    const id = parseInt(source, 10);
    if (Number.isInteger(id)) return id;
  }

  return null;
};


export { syncEntityToQB, getQBUpdateData, upsertQBRecord, extractUserId };