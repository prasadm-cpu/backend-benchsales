import { createLogger, format, transports } from 'winston';
import { env, mongoUrl } from '../configs/env.config.js';
import { join } from 'path';
// import ('winston-mongodb'); // not installed

const errorFormat = format.printf(({timestamp, level, message, label, stack}) => `${timestamp} [${label}] ${level}: ${stack || message}`);
const labelFilter = (labelName) => format((info) => info.label === labelName ? info : false)();
// const __dirname = dirname(fileURLToPath(import.meta.url));
const __dirname = process.cwd();

console.log({__dirname});

const logger = createLogger({
  level: 'info',
  format: format.combine(
    format((info) => {
      info.label = info.label || 'general';
      return info;
    })(),
    format.timestamp(),
    format.errors({ stack: true }),
    // format.json()
    errorFormat
  ),
  transports: [
    new transports.File({ filename: 'logs/combined.log' }),
  
    // error logs
    // new transports.File({ filename: 'logs/error.log', level: 'error' }),
    new transports.File({ filename: join(__dirname, 'logs/errors/email-logs.log'), level: 'error', format: format.combine(labelFilter('emailLogs'), errorFormat) }),
    new transports.File({ filename: join(__dirname, 'logs/errors/quickbooks.log'), level: 'error', format: format.combine(labelFilter('quickbooks'), errorFormat) }),
    new transports.File({ filename: join(__dirname, 'logs/errors/cron-jobs.log'), level: 'error', format: format.combine(labelFilter('cron-jobs'), errorFormat) }),

    // warn logs
    new transports.File({ filename: join(__dirname, 'logs/warnings/payroll.log'), level: 'warn', format: format.combine(labelFilter('payroll'), format.timestamp(), errorFormat) }),
    new transports.File({ filename: join(__dirname, 'logs/warnings/quickbooks.log'), level: 'warn', format: format.combine(labelFilter('quickbooks'), format.timestamp(), errorFormat) }),

    // new winston.transports.MongoDB({     // in future to persist logs to DB
    //   db: mongoUrl, collection: 'errorlogs', level: 'error', tryReconnect: true
    // })
  ]
});

if (!env.production) {
  logger.add(new transports.Console({
    format: format.combine(
      format.colorize(),
      format.simple()
    )
  }));
}

export default logger;
