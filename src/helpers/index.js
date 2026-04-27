import { masterEndpoint } from "../configs/env.config.js";
import { generateCode, generatePdf, processEncryption } from "../utils/common.js";
import CollectionService from "../services/collection.service.js";
import { ResponseHandler } from "../utils/wrappers/responseWrapper.util.js";
import { updateFieldInDoc, getDocFromTarget, upsertDoc } from "./db.helper.js";
import { UserRoles } from "../configs/templates.config.js";
import { processQBReq } from "../services/qb.service.js";
import { buildQBQuery } from "../utils/qb.util.js";
import { resume1Template } from "../configs/templates/resume1.template.js";
import { putFileTos3 } from "../services/s3.service.js";

const QBHandler = (collection, entity) => async ({uiid, ...data}, _, __) => {
    let payload = (data?.error || !data?.Id) ? { ...(data.payloadQBSync && data.payloadQBSync), status: 1, error: data.error }
            : { status: 2, id: data.Id, token: data.SyncToken, lastSync: new Date(data.MetaData?.LastUpdatedTime) };
    let updateData = { $set: { qbSync: { ...payload, entity } } };
    const response = await updateFieldInDoc({collection, uiid, updateData});
    return { coll: collection, uiid, success: Boolean(response) };
};

const preActionHandlers = {
    // Quickbooks: {
    //     GetQBDoc: async ({entity, payload}) => {
    //         const { employeeId, netPay } = payload;
    //         const qbDoc = await processQBReq(entity, 'GET', buildQBQuery(entity, { 'EmployeeNumber': { type: 'EQ', value: employeeId } }));
    //         if (qbDoc.error || !qbDoc || qbDoc.length === 0) ResponseHandler.error(22, 404, qbDoc.error || `QB-Employee doesn't exist`);
    //         return { ...qbDoc, CostRate:netPay };
    //     }
    // },
    // Timesheet: {
    //     DuplicateInvoice: async ({collection, data, uiid}, _, session) => { 
    //         const newEntries = (data?.$set && 'dailyEntries' in data.$set) ? data.$set.dailyEntries : undefined;
    //         if (!newEntries) ResponseHandler.error(23, 404, `No entries updated! Invalid preAction-hook passed.`, `entries`);
    //         const currentTimesheet = await getDocFromTarget({collection, filter: { uiid }});
    //         const { clientId, employeeId, placementId, period, invoiceId } = currentTimesheet;
    //         const placementPayments = await getDocFromTarget({collection: 'Placement', filter: { uiid: placementId }, retrieve: 'payments' }); // considering placement will always exist
    //         const payRate = placementPayments?.[placementPayments.length - 1]?.payRate.payType === 1 ? placementPayments?.[placementPayments.length - 1]?.payRate.payRatePerHour : 0; // salary paytype - no logic provided yet
    //         const invoiceEntries = new Map();
    //         const unqInvoiceIds = new Set();
    //         const totalOriginalHours = currentTimesheet?.dailyEntries.reduce((acc, entry) => acc += (entry.th || 0), 0) || 0;
    //         const totalOriginalPays = totalOriginalHours * payRate;
    //         let totalRevisedHours = 0;
    //         newEntries.forEach(entry => {
    //             totalRevisedHours += (entry.th || 0);
    //             const oldEntry = currentTimesheet?.dailyEntries.find(e => e.date === entry.date);
    //             const changed = !oldEntry || ( oldEntry.st !== entry.st || oldEntry.th !== entry.th || oldEntry.tbh !== entry.tbh || oldEntry.comment !== entry.comment || oldEntry.eventType !== entry.eventType);
    //             if (changed  && entry.invoiceId) unqInvoiceIds.add(entry.invoiceId);
    //         });
    //         const totalRevisedPays = totalRevisedHours * payRate; 
    //         newEntries.forEach(entry => {
    //             if (entry.invoiceId  && unqInvoiceIds.has(entry.invoiceId)) {
    //                 if (!invoiceEntries.has(entry.invoiceId)) invoiceEntries.set(entry.invoiceId, []);
    //                 invoiceEntries.get(entry.invoiceId).push(entry);
    //             };
    //         });
    //         // based on payroll status we need to handle adjustment creations - in progress
    //         let adjustmentResponse, payrollResponse, linkedPayroll;
    //         try { 
    //             linkedPayroll = await getDocFromTarget({collection: 'Payroll', filter: { 'timesheets.ids': uiid, employeeId, jobId: placementId } });
    //         } catch (error) { adjustmentResponse = { payroll: `No payrolls for timesheet ${uiid}, employee ${employeeId}, job ${placementId}` } }; // skip exception-throws
    //         if (linkedPayroll) {
    //             switch (linkedPayroll.status) {
    //                 case 4: { // payroll-paid
    //                     let adjusmentPayload = { employeeId, clientId, jobId: placementId, period, type: totalOriginalHours > totalRevisedHours ? 1 : 2, 
    //                         hours: { original: totalOriginalHours, revised: totalRevisedHours }, pay: { original: totalOriginalPays, revised: totalRevisedPays },
    //                         addedBy: data.$push.auditHistory?.[0]?.updatedBy || 0 
    //                     };
    //                     adjustmentResponse = await upsertDoc({ key: 'empadjustments', collection: 'EmpAdjustment', payload: adjusmentPayload, session});
    //                     break;
    //                 }
    //                 case 2: { // payroll-finalized
    //                     let updateData = { $set: { 'timesheets.totalHrs': totalRevisedHours, status: 1 }};
    //                     payrollResponse = await updateFieldInDoc({ collection: 'Payroll', uiid: linkedPayroll.uiid, updateData, session});
    //                     break;
    //                 }
    //                 default: // draft, hold
    //                     break;
    //             }
    //         }
    //         let result;
    //         if (invoiceEntries.size > 0) {
    //             result = await Promise.all(Array.from(invoiceEntries.entries()).map(async ([id, entries]) => {
    //                 const oldInvoice = await getDocFromTarget({collection: 'Invoice', filter: { uiid: id, 'version.isLatest': true } });
    //                 const {_id, uiid, ...doc} = oldInvoice.toObject();
    //                 let quantity = entries.reduce((sum, e) => sum + (e.th || 0), 0);
    //                 let rate = doc.serviceSummary?.[0]?.rate || 0;
    //                 let amount = quantity * rate;
    //                 const serviceSummary = [{ ...(doc.serviceSummary?.[0] || {}), quantity, rate, amount }, ...(doc.serviceSummary?.slice(1) || [])];
    //                 const subTotal = serviceSummary.reduce((sum, e) => sum + (e.amount || 0), 0);
    //                 const invoiced = subTotal - (doc.finalBill?.discounts.length > 0 ? doc.finalBill.discounts.reduce((acc, list) => 
    //                     acc += list.type === 1 ? (subTotal * (list.value/100)) : list.value, 0) : 0);
    //                 const payload = { ...(linkedPayroll && { ...doc, version: { number: (doc.version?.number || 1) + 1, isLatest: true }, parentId: id }), status: 1,
    //                     serviceSummary, amounts: { ...doc.amounts, invoiced, due: invoiced - (doc.amounts.received || 0) }, finalBill: { ...doc.finalBill, subTotal }, 
    //                 };

    //                 const response = await upsertDoc({ key: 'invoices', collection: 'Invoice', session, ...(linkedPayroll ? { payload } : { update: true, filter: { uiid }, payload: { $set: payload } })});
    //                 if (linkedPayroll) {
    //                     let updateData = { $set: { version: { ...doc.version, isLatest: false } } };
    //                     await updateFieldInDoc({ collection: 'Invoice', uiid: id, updateData, session});
    //                 }

    //                 data.$set.dailyEntries = entries.map(entry => {
    //                     if (entry.invoiceId === id) entry.invoiceId = response.uiid;  // Set the new invoiceId in the entry
    //                     return entry;
    //                 });
    //                 let filteredInvoices = (invoiceId || []).filter(invId => invId !== id);
    //                 filteredInvoices.push(response.uiid);
    //                 data.$set.invoiceId = filteredInvoices;
    //                 return {oldInvoice: id, newInvoice: response.uiid, version: response.version?.number};
    //             }));
    //         }
    //         return { invoiceResponse: result, adjustments: adjustmentResponse, payrollResponse, data };
    //     }
    // },
    // Invoice: {
    //     Default: async ({collection, data, uiid}, method, _) => {
    //         switch (method) {
    //             case 'POST': return { data: {...data, invoiceNum: generateCode('Invoice', uiid)} };                
    //             default:
    //                 return { data }; // passing back original payload
    //         }
    //     }
    // },
    // Placement: {
    //     Default: async ({collection, data, uiid}, method, _) => {
    //         switch (method) {
    //             case 'POST': {
    //                 const { shortCode, jobCount } =  await getDocFromTarget({ collection: 'Client', filter: { uiid: data.jobInfo.billClient } });
    //                 return { data: {...data, jobInfo: { ...data.jobInfo, jobCode: generateCode('Placement', { shortCode, jobCount }) }} };
    //             }
    //             default:
    //                 return { data }; // passing back original payload
    //         }
    //     }
    // },
    // Payroll: {
    //     UpdateUnpaidTs: async ({collection, data, payload: rawData, uiid}, _, session) => {
    //         const { unpaidAdjustments } = rawData[0]?.value;
    //         if (!unpaidAdjustments || unpaidAdjustments.length === 0) return { coll: 'Payroll', success: false, response: 'No unpaid timesheets adjustments found!' };
    //         let updationData = unpaidAdjustments.map(list => ({ updateOne: { filter: { uiid: list.timesheetId, 'amounts.adjustment.payrollId': uiid },
    //             update: { $set: { 'amounts.adjustment.$.amount': list.deduction } }}}));
    //         let insertData = unpaidAdjustments.map(list => ({ updateOne: { filter: { uiid: list.timesheetId, 'amounts.adjustment.payrollId': { $ne: uiid } },
    //             update: { $push: { 'amounts.adjustment': { payrollId: uiid, amount: list.deduction } } }}}));
    //         return { data, unpaidTsResponse: await updateFieldInDoc({collection: 'Timesheet', updateData: [...updationData, ...insertData], bulk: true, session}) };
    //     },
    //     Default: async ({collection, data, uiid}, method, session) => {
    //         switch (method) {
    //             case 'UPDATE': {
    //                 if (data?.$set && 'adjustments' in data.$set) {
    //                     const currentDoc =  await getDocFromTarget({ collection, filter: { uiid }, retrieve: 'adjustments' });
    //                     const currentAdjustments = currentDoc.toObject();
    //                     if (!currentAdjustments || (currentAdjustments.short.ids.length === 0 && currentAdjustments.excess.ids.length === 0)) return { data };
    //                     const replacedAdjustments = Object.keys(currentAdjustments).flatMap(k => currentAdjustments[k].ids.filter(id => !data?.$set.adjustments[k]?.ids.includes(id)));
    //                     console.log('Replaced Adjustments:', replacedAdjustments);

    //                     let updateData = [{ updateMany: { filter: { uiid: { $in: replacedAdjustments } }, update: { $unset: { usage: '' } } } }];
    //                     return { data, clearedAdjustments: await updateFieldInDoc({collection: 'EmpAdjustment', updateData, bulk: true, session}) };
    //                 }
    //                 return { data };
    //             }
    //             default:
    //                 return { data }; // passing back original payload
    //         }
    //     }
    // }

    Candidate: {
        Default: async ({ data }, method, _) => {
            switch (method) {
                case 'POST': {
                    return { data };
                    // const { firstName, middleName, lastName, email, jobTitle, mobileNumber, country, state, city, zip, summary, experiences, education, projects } = data;
                    // const html = resume1Template({
                    //     name: [firstName, middleName, lastName].filter(Boolean).join(' '),
                    //     location: [city, state, country, zip].filter(Boolean).join(' '),
                    //     email, phone: [mobileNumber?.code, mobileNumber?.number].filter(Boolean).join(' '),
                    //     jobTitle, summary, 
                    //     education, experiences, projects
                    // });
                    // const file = await generatePdf({html});
                    // const folderPath = `uploads/resumes/${new Date().toISOString().split("T")[0]}`; // this bucket path was confirmed by prasad
                    // const s3Result = await putFileTos3(folderPath, file, '.pdf');
                    // return { data: {...data, resumes: [{ url: s3Result.url, key: s3Result.key }] } };
                }
                
                default: 
                    return { data };
            }
        }
    }
};

const postActionHandlers = {
    // Employee: {
    //     AddToUser: async (payload, _ , session) => {
    //         const decryptedPassword = payload.password ? await processEncryption(payload.password, 'decrypt') : "Demo@123";
    //         const userRole = Number(Object.keys(UserRoles).find(key => UserRoles[key] === payload.jobRole)) || 5;
    //         let body = { organizationId: payload.organizationId, firstName : payload.firstName, lastName : payload.lastName, email:payload.email, mobile: payload.mobile, password: decryptedPassword, profilePhotoUrl: payload.profilePhotoUrl, role: userRole, designation: 5, addedBy: payload.addedBy, employeeId: payload.employeeId };
    //         const newUser = await fetch(`${masterEndpoint}/users/register`, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-type': 'application/json' } });
    //         const resp = await newUser.json();
    //         if (!newUser.ok) ResponseHandler.error(resp.sm, resp.statusCode, resp.error);
    //         await updateFieldInDoc({collection: 'Employee', uiid:payload.employeeId, updateData: { userId: resp?.data?.uiid }, session})
    //         return resp?.data?.uiid;
    //         // later handle email trigger in post hook/ workers threads, child process with the generated password
    //     }
    // },
    // Invoice: {
    //     AddToTimesheet: async (data, __, session) => {
    //         return await Promise.all(data.timesheetRef.map(async ({id: uiid, dates}) => {
    //             let updateData = { 
    //                 $addToSet: { invoiceId: data.uiid },
    //                 $set: dates.reduce((acc, __, i) => {
    //                         acc[`dailyEntries.$[entry${i}].eventType`] = 9;
    //                         acc[`dailyEntries.$[entry${i}].invoiceId`] = data.uiid;
    //                         return acc;
    //                     }, {})
    //             };
    //             let arrayFilters = dates.map((date, i) => ({ [`entry${i}.date`]: date }));
    //             const response = await updateFieldInDoc({collection: 'Timesheet', uiid, updateData, arrayFilters, session});
    //             const allInvoiced = response.dailyEntries.every(entry => entry.invoiceId != null);

    //             if (allInvoiced && response.status !== 6) await updateFieldInDoc({collection: 'Timesheet', uiid, updateData: { status: 6 }, session});
    //             return { coll: 'Timesheet', uiid, success: Boolean(response) };
    //         }));
    //     },
    //     Default: async (data, _, session) => {
    //       const { invoiceNum, status, amounts, jobId, serviceSummary } = data;
    //       let totalHours = serviceSummary?.reduce((sum, e) => sum + (e.quantity || 0), 0);
    //       if (status === 3 || amounts?.due === 0) {
    //         const jobs = await getDocFromTarget({ collection: "Placement", filter: { uiid: jobId } });
    //         const lastPayment = jobs?.payments?.[jobs.payments.length - 1];
    //         if (!lastPayment.referral.length) return { coll: "EmpBonusPay", success: false, response: "No Referrals found!" };
    //         const response = await Promise.all(lastPayment.referral.filter((item) => item?.employeeId).map(async (empRef) => {
    //               let billRate=lastPayment.billRate.rate || 0
    //               let afterDeduction = billRate || 0;
    //               let vmsCharges = lastPayment.vmsCharges || 0;
    //               if (parseInt(vmsCharges) > 0) afterDeduction = parseInt(billRate) * (1 - parseInt(vmsCharges) / 100);
    //               let deducted = afterDeduction;
    //               let bonusAmt = empRef.margin ? lastPayment.billRate.type === 1 ? totalHours * empRef.referralAmount : empRef.referralAmount : lastPayment.billRate.type === 1
    //                 ? empRef.referralAmountType ===2 ? deducted *empRef.referralAmount/100 : totalHours * empRef.referralAmount : null;
    //               const parseMMDDYYYY = str => {
    //                 const [month, day, year] = str.trim().split("/").map(Number);
    //                 if (!month || !day || !year) return null;
    //                 const date = new Date(Date.UTC(year, month - 1, day));
    //                 return isNaN(date) ? null : date;
    //               };
    //               const validDateRanges = serviceSummary.map(e => {
    //                   const actualDate = (e.activity || "").split("FROM ");
    //                   const [startStr, endStr] = (actualDate.length > 1 ? actualDate[1] : "").split("-");
    //                   const start = parseMMDDYYYY(startStr);
    //                   const end = parseMMDDYYYY(endStr);
    //                   return start && end ? [start, end] : null;
    //               }).filter(Boolean);
    //             const allDates = validDateRanges.flat().sort((a, b) => a - b);
    //             console.log("allDates",allDates);
    //               const startDate = allDates[0] || null;
    //               const endDate = allDates.at(-1) || null;
    //               const payload = { employeeId: empRef.employeeId, invoiceNum, totalHours, period: { from: startDate, to: endDate }, balanceAmt: bonusAmt,
    //                   billingType: lastPayment.billRate.type, referredId: jobs.employeeId, jobId, bonusAmt, status: 1 };
    //               const existing = await (async () => {
    //                 try {
    //                   return await getDocFromTarget({ filter: { invoiceNum, employeeId: empRef.employeeId }, collection: "EmpBonusPay" });
    //                 } catch (error) {
    //                   return null;
    //                 }
    //               })();
    //               const result = await upsertDoc({ key: "empbonuspays", collection: "EmpBonusPay", payload, filter: { invoiceNum, employeeId: empRef.employeeId }, update: !!existing, session });
    //               return result?.uiid;
    //             })
    //         );
    //         return { coll: "EmpBonusPay", success: Boolean(response), response };
    //       }
    //         return { response: 'No PostAction handler triggered!' };
    //     }
    // },
    // EmpPayConfig: {
    //     CreatePayroll: async (data, method, session) => {
    //         const { uiid, employeeId, jobId, profile, period, lca, addedBy, generatedBy = 'Manual' } = data;
    //         let utcPeriod = { from: new Date(period.from.toISOString()), to: new Date(period.to.toISOString()) };
    //         const payDay = new Date(Date.UTC(utcPeriod.to.getUTCFullYear(), utcPeriod.to.getUTCMonth() + 1, 15));
    //         const dataObj = { employeeId, jobId, status: 1, salaryProfileId: profile, payConfigId: uiid, 
    //             payCycle: { from: utcPeriod.from, to: utcPeriod.to }, payDay, amounts: { lcaAmt: lca.wages }, addedBy, generatedBy };
    //         const payload = method === 'UPDATE' ? { $set: dataObj } : dataObj;
    //         let response = await upsertDoc({ key: 'payrolls', collection: 'Payroll', payload, filter: { payConfigId: uiid, 'payCycle.from': utcPeriod.from }, update: method === 'UPDATE', session});
    //         return { coll: 'Payroll', success: Boolean(response), response };
    //     }
    // },
    // Payroll: {
    //     Default: async (data, method, session) => {
    //         const { uiid: payrollId, adjustments, bonuses, status, updatedOn: usedOn } = data;
    //         let query = [{ field: adjustments.short, collection: 'EmpAdjustment', update: { $set: { usage: { payrollId, usedOn, finalised: status === 2 } } } }, 
    //             { field: adjustments.excess, collection: 'EmpAdjustment', update: { $set: { usage: { payrollId, usedOn, finalised: status === 2 } } } }, 
    //             { field: bonuses, collection: 'EmpBonusPay', update: { $set: { usage: { payrollId, usedOn }, status: 2 } } }];
    //         const response = await Promise.all(query.filter(({field}) => Array.isArray(field.ids) && field.ids.length > 0).map(async ({field, collection, update}) => {
    //             let filters = { uiid: { $in: field.ids } };
    //             let updateData = update;

    //             return { collection, ...await updateFieldInDoc({collection, updateData, updateMany: true, filters, session}) };
    //         }));
    //         return { coll: 'Payroll', success: Boolean(response), response };
    //     }
    // },

    // // quickbooks_related
    // Quickbooks: {
    //     AddQBToClient: QBHandler('Client'),
    //     AddQBToInvoice: QBHandler('Invoice'),
    //     AddQBToVendor: QBHandler('Vendor'),
    //     AddQBToAccPay: QBHandler('AccountPayable'),
    //     AddQBToClientPay: QBHandler('Payment', 'Payment'),
    //     AddQBToVendorPay: QBHandler('Payment', 'BillPayment'),
    //     AddQBToTimesheet: QBHandler('Timesheet'),
    //     Default: async (data, method, _) => {
    //         if (data.error) return { coll: 'logs', success: false, error: data.error };
    //         switch (method) {
    //             // add cases for CRUD ops
    //         }
    //         let payload = { source: 'qb-webhooks', id: data.Id, name: data.entity, operation: data.payloadQBSync ? 'UPDATE' : method, addedOn: new Date(data.MetaData?.CreateTime), lastUpdated: new Date(data.MetaData?.LastUpdatedTime) }
    //         const logs = await new CollectionService('webhooklogs', 20).create(payload, null, null, null, 'webhooklogs');
    //         return { coll: 'logs', success: logs.acknowledged, id: logs.insertedId };
    //     }
    // }
};

async function triggerActions(actionType, { collection, method }, actions = [], payload, session = null) {
    if (!actionType || !collection || !payload) ResponseHandler.error(21, 500, `Missing ${actionType}-actions props!`);
    console.log('triggered actions - ', actionType, collection, method, actions);

    const isPre = actionType === 'Pre';
    const handlerMap = isPre ? preActionHandlers : postActionHandlers;
    const collectionHandlers = handlerMap[collection] || {};

    let actionResult = [];
    const fullActions = ['Default', ...(actions || [])];
    if (isPre && fullActions.length === 1 && !collectionHandlers['Default']) return { data: payload?.data };
    for (const action of fullActions) {
        const hookFunction = collectionHandlers[action];
        if (action === 'Default' && !hookFunction) {
            if (isPre && fullActions.length === 1) return { data: payload?.data };
            continue;
        }
        if (action !== 'Default' && !hookFunction) ResponseHandler.error(6, 500, `Invalid ${actionType}-action element!`, action);
        if (isPre) return await hookFunction(payload, method, session); // returns the result of 1st pre-action, ends function

        // for post-action - executes all actions
        actionResult.push({ action, result: await hookFunction(payload, method, session) });
    }
    return actionResult;
};

export { triggerActions };