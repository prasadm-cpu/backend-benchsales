import { lookup } from "mime-types";
import { qbConfig } from "../configs/quickbooks/index.js";
import { BooleanType, CurrencyType, TaxType } from "../configs/templates.config.js";
import { formatDate, parseDate } from "./common.js";

export function buildQBQuery(collection, clientQuery, retrieve = '*') {
    const { entity } = qbConfig[collection];
    let query = `SELECT ${retrieve.split(' ').join(',') || '*'} FROM ${entity}`;
    
    if (clientQuery) {
        for (let key in clientQuery) {
        let { type, value } = clientQuery[key];
    
            switch (type) {
              case 'EQ': {
                  query += ` WHERE ${key} = '${value}'`
                  break;
              }
              case 'NEQ': {
                  query += ` WHERE ${key} != '${value}'`
                  break;
              }
              case 'GT': {
                  query += ` WHERE ${key} > '${value}'`
                  break;
              }
              case 'LT': {
                  query += ` WHERE ${key} < '${value}'`
                  break;
              }
              case 'GTE': {
                  query += ` WHERE ${key} >= '${value}'`
                  break;
              }
              case 'LTE': {
                  query += ` WHERE ${key} <= '${value}'`
                  break;
              }
              case 'IN': {
                  query += ` WHERE ${key} IN (${value.map(elem => `'${elem}'`).join(',')})`
                  break;
              }
              // will add more cases based on exact filter need from frontend
              default:
                  console.log('Invalid QB-query type!!!', key, type, value);
                  break;
            }
        }
    }
    // return encodeURIComponent(query);
    return query;
};

function getValidField(paths, data) {
  return paths.find(field => data[field] !== null);
};

export async function mapPayloadToQB(source, configuration, hasUpdate = false, targetId) { // targetId is docId which will be updated
  let payload = {};

  async function mapFields(data, config, target, index = null) {
    for (const key in config) {
      let configValue = config[key];

      if (!hasUpdate && ['Id', 'SyncToken'].some(field => field === key)) continue;
      if (configValue._field && configValue._value && data[configValue._field] !== configValue._value) continue;
      if (configValue._lookup) {
        if (Array.isArray(configValue._lookup._source)) configValue._lookup._source = getValidField(configValue._lookup._source, data);
        const value = (configValue._lookup._source === 'uiid') ? targetId : configValue._lookup._source.split('.').reduce((acc, k) => acc?.[k], data);
        if (!value) continue;
        let filter = { [configValue._lookup._target]: value };
        const result = await configValue._lookup._func({filter, collection: configValue._lookup._coll, retrieve: configValue._lookup._ret, relation: configValue._lookup._relation, index});
        if (configValue._lookup._type) {
          await mapFields({ [configValue._lookup._source]: result }, { [key]: configValue._lookup }, target);
        } else {
          target[key] = result;
        }
        continue;
      }

      if (Array.isArray(configValue._source)) configValue._source = getValidField(configValue._source, data);
      if (configValue._filter) {
        let filterObj = {};
        const array = configValue._filter._source.split('.').reduce((acc, k) => acc?.[k], data);
        if (configValue._filter._split) {
          filterObj = { ...array.split(' ') };
        } else {  filterObj = array.find(obj => obj[configValue._filter._field] === configValue._filter._value); }
        if (filterObj) {
          // target[key] = {};
          target[key] = configValue._filter._type === 'toArray' ? [] : {};
          if (configValue._root) {
            target[key] = filterObj[configValue._root._source];
            continue;
          }
          await mapFields(filterObj, configValue._obj, target[key]);
        }
        continue;
      }
      if (configValue._cond) {
        const condSource = configValue._cond._if._field.split('.').reduce((acc, key) => acc?.[key], data);
        const selectedConfig = condSource === configValue._cond._if._value ? configValue._cond._then : configValue._cond._else;
        const value = selectedConfig._source.split('.').reduce((acc, key) => acc?.[key], data);
        target[key] = value;
        continue;
      }
      if (Array.isArray(configValue)) {
        target[key] = [];
        for (const entry of configValue) {
          if (entry._type === 'toArray' && entry._source && entry._map) {
            let value = entry._source.split('.').reduce((acc, key) => acc?.[key], data);
            if (entry._addAll) value = value.reduce((acc, obj, idx) => { 
              if (idx === 0) { acc = { ...obj } } else { acc.value += obj.value; }
              return acc;
            }, null);
            if (typeof value === 'object' && value !== null && !Array.isArray(value)) value = [value];
            if (!Array.isArray(value)) continue;
            if (typeof entry._firstElem === 'boolean' ) value = entry._firstElem ? value.slice(0,1) : value.slice(1);
            const mappedItems = await Promise.all(value.map(async (field, idx) => {
              let mapped = {};
              await mapFields(field, entry._map, mapped, idx);
              return Object.keys(mapped).length ? mapped : null;
            }))
            target[key].push(...mappedItems.filter(item => item));
          } else { 
            const mapped = {};
            await mapFields(data, entry, mapped);
            if (Object.keys(mapped).length) { target[key].push(mapped); }
          }
        }
      } else if (configValue && typeof configValue === 'object' && !Array.isArray(configValue)) {
        if (configValue._default) {
          target[key] = configValue._default;
          continue;
        }
        if ('_source' in configValue) {
          let value = configValue._source.split('.').reduce((acc, key) => acc?.[key], data);
          if (configValue._type === 'firstElem') {
            if (configValue._join) {
              target[key] = configValue._join.reduce((acc, key, idx) => acc + (idx > 0 ? ' ' : '') + value?.[0][key], '');
            } else {
              if (configValue._reverse) { 
                if(!Array.isArray(target[key])) target[key] = [];
                target[key][0] = value;
              } else { target[key] = value?.[0] }
            }
            continue;
          }
          if (configValue._type === Date) {
            target[key] = configValue._reverse ? parseDate(value, '-') : formatDate(value, '-');
            continue;
          }
          if ([CurrencyType, BooleanType, TaxType].some(type => configValue._type === type)) {
            target[key] = configValue._reverse ? Object.keys(configValue._type).find(key => configValue._type[Number(key)] === value) : configValue._type[value];
            continue;
          }
          if (configValue._type === 'toString') {
            target[key] = String(value);
            continue;
          }
          if (configValue._type === 'toInt') {
            target[key] = value ? parseInt(value) : undefined;
            continue;
          }
          if (configValue._type === 'toDate') {
            target[key] = value ? new Date(value) : undefined;
            continue;
          }
          if (configValue._type === 'diff') {
            target[key] = configValue._field.slice(1).reduce((acc, key) => acc - data[key], data[configValue._field[0]]);
            continue;
          }
          if (configValue._type === 'toContentType') {
            target[key] = value ? lookup(value) : undefined;
            continue;
          }
          target[key] = value;
        } else {
          target[key] = {};
          await mapFields(data, configValue, target[key]);
        }
      }
    }
  }

  await mapFields(source, configuration, payload);
  return payload;
};

export function getQBObjByTarget(value, target) {
  for (const key in qbConfig) {
    if (qbConfig[key][target] === value) {
      return qbConfig[key];
    }
  }
  return null;
};