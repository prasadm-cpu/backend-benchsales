import { CronLogConfig } from "../../configs/mappings.config.js";
import CollectionService from "../../services/collection.service.js";
import logger from "../../utils/logger.util.js";
import { runTransactions } from "../../utils/wrappers/transactionWrapper.util.js";
import { getDocFromTarget } from "../db.helper.js";
import { triggerActions } from "../index.js";

function getMonthPeriod(date) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1)); // start of last month
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 0));       // end of last month
  return { start, end };
}

async function generatePayroll(dateStr = null) {
    const triggerDate = new Date(dateStr ?? Date.now()); // triggerDate = new Date('2025-10-01') // Oct 10, 2022
    let BATCH_COUNT = 1;
    const BATCH_SIZE = 10;
    let success = 0, failedIds = [], skipped = 0;
    let lastId = null;
    let hasMore = true;
    const { start, end } = getMonthPeriod(triggerDate);

    while (hasMore) {
        const filter = lastId ? { _id: { $gt: lastId } } : {};
        const payConfigs = await (async () => {
                        try {
                            return await getDocFromTarget({ filter, multiple: true, collection: 'EmpPayConfig', retrieve: 'uiid jobId employeeId period lastGeneratedPeriod profile lca addedBy', sort: { _id: 1 }, limit: BATCH_SIZE });
                        } catch (error) {
                            return null;
                        }
                    })();
        if (!payConfigs || payConfigs.length === 0) break;

        for (const config of payConfigs) {
            try {
                const { uiid, employeeId, jobId, profile, period, lca, addedBy, ...rest } = config;
                const job = await getDocFromTarget({ filter: { uiid: config?.jobId}, collection: 'Placement' });
                if (!job || job.jobInfo?.status !== 1 ) {
                    logger.child({ label: 'payroll' }).warn(`Skipping payroll for payconfig ${config.uiid} — placement inactive or not found.`);
                    skipped++;
                    continue;
                };

                if (['P2', 'P3'].some(list => list === job.clientPlacement?.placement)) { // considering P1, P2, P3 will be as it is named
                    let empType = await (async () => {
                        try {
                            return await getDocFromTarget({ filter: { uiid: employeeId }, collection: 'Employee', retrieve: 'employmentType' });
                        } catch (error) {
                            return null;
                        }
                    })();
                    if (empType !== 4) {
                        logger.child({ label: 'payroll' }).warn(`Skipping payroll for payconfig ${config.uiid} — P2 or P3 Placement. Payroll to be created for its Ref-Emp.`);
                        skipped++;
                        continue;
                    }
                }

                const jobStart = new Date(job.jobInfo?.startDate);
                const jobStartDate = new Date(Date.UTC(jobStart.getUTCFullYear(), jobStart.getUTCMonth(), jobStart.getDate()));
                const jobEnd = new Date(job.jobInfo?.endDate);
                const jobEndDate = new Date(Date.UTC(jobEnd.getUTCFullYear(), jobEnd.getUTCMonth(), jobEnd.getDate()));
                console.log({jobStartDate, jobEndDate, start, end});

                if (jobStartDate > end || jobEndDate < start) {
                    logger.child({ label: 'payroll' }).warn(`Skipping payroll for payconfig ${config.uiid} — ${jobEndDate < start ? 'Placement has ended.' : 'current PayConfig payCycle is in past than Job StartDate'}`);
                    skipped++;
                    continue;
                };
                const from = (jobStartDate && jobStartDate > start && jobStartDate <= end) ? jobStartDate : start;
                const to = (jobEndDate && jobEndDate > start && jobEndDate <= end) ? jobEndDate : end;

                console.log({triggerDate, isFinal: jobEndDate && jobEndDate > start && jobEndDate <= end, jobEndDate, from, to});
                await runTransactions(async (_, session) => {
                    const exists = await (async () => {
                        try {
                            return await getDocFromTarget({ filter: { payConfigId: uiid, 'payCycle.from': { $gte: from, $lt: to } }, collection: 'Payroll' });
                        } catch (error) {
                            return null;
                        }
                    })();
                    if (exists) {
                        console.log(`WARN: --- Payroll already exists for payconfig ${config.uiid}: ${from}-${to} ---`);
                        skipped++;
                        return;
                    }
                    await triggerActions('Post', { collection: 'EmpPayConfig' }, ['CreatePayroll'], {uiid, employeeId, jobId, profile, period, lca, addedBy, period: { from, to }, generatedBy: 'System' }, session);
                    config.lastGeneratedPeriod = { from, to };
                    await config.save({ session });
                    console.log(`--- Payroll created for payconfig ${config.uiid} ---`);
                    success++;
                    // return config;
                })
            } catch (error) {
                failedIds.push(config.uiid);
                logger.child({ label: 'payroll' }).error(`Payroll creation failed for payconfig ${config.uiid} ::: ERR_STACK: ${error}`);
            }
        };
        BATCH_COUNT++;
        lastId = payConfigs[payConfigs.length - 1]._id;
        hasMore = payConfigs.length === BATCH_SIZE;
    };

    const logDoc = CronLogConfig['Payroll']({ start, end, triggerDate, success, failedIds, skipped });
    const logs = await new CollectionService('logs').create(logDoc, null, null, null, 'logs - Reports');
    console.log(`--- Monthly Report generated ::: \n ${JSON.stringify(logs, null, 2)} \n---`);
    // finally add to logs collection this months report - success, failure - if no logs found for that month then cron didn't trigger 
    return {success: success > 0, collection: 'logs', response: logs};
};

export { generatePayroll };