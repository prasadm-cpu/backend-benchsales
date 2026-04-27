import { schedule } from "node-cron";
import logger from "./logger.util.js";
import { processEmails } from "../helpers/collections/emaillog.helper.js";

function scheduleCronJobs() {
  console.log("Cron scheduling setup initiated!");
  try {
    schedule("*/5 * * * *", () => processEmails()); // temp setup in place, can be replaced with job-queues
  } catch (error) {
    console.log("Failed to schedule cron jobs ::: ", error);
    logger.child({ label: "cron-jobs" }).error("Cron-job errors ::: ", error);
  }
}

export default scheduleCronJobs;
