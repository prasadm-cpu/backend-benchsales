import './src/configs/env.config.js';
import dotenv from "dotenv";
import { mongoConnect, mongoClose } from './src/configs/db.config.js';
import server from "./app.js";
import { env, runCron } from './src/configs/env.config.js';
import { io } from './src/services/socket.service.js';
import scheduleCronJobs from './src/utils/cron.util.js';
import { updateUserSession } from './src/utils/userSessions.js';

dotenv.config();

// // disabled temporarily for testing sockets
// if (env.production) console.log = console.warn = console.error = console.info = console.debug = console.table = console.trace = function () {};

mongoConnect().then(() => {
    server;
    if (runCron) scheduleCronJobs();
    updateUserSession();
    }).catch((error) => {
        console.log("Mongo connection error ::: ", error);
    }
);

async function shutdown(signal) {
  console.log(`Received ${signal || 'shutdown'} signal`);
  
  let exitCode = 0;
  
  try {
    console.log('Closing MongoDB connection...');
    await mongoClose();
    io.disconnectSockets();
    console.log('MongoDB connection closed successfully');
  } catch (error) {
    console.error('Failed to close MongoDB connection:', error);
    exitCode = 1;
  }
  
  try {
    console.log('Closing HTTP server...');
    const closeServer = () => {
      return new Promise((resolve, reject) => {
          server.close((err) => {
            if (err) {
              console.error('Error while closing server:', err);
              reject(err);
          } else {
            console.log('Server closed successfully');
            resolve();
          }
        });
      });
    };
     
    await closeServer();
  } catch (error) {
    console.error('Failed to close server:', error);
    exitCode = 1;
  }
   
  console.log(`Exiting process with code ${exitCode}`);
  process.exit(exitCode);
}
  
const forceExit = (signal) => {
  return () => {
    console.error(`Forcing exit after ${signal} (graceful shutdown timed out after 10s)`);
    process.exit(1);
  };
};
  
const handleSignal = (signal) => {
  return () => {
    console.log(`Received ${signal}`);
    if (isShuttingDown) return;
    isShuttingDown = true;
      
    const forceExitTimeout = setTimeout(forceExit(signal), 10000);
    forceExitTimeout.unref();
      
    shutdown(signal);
  };
};
  
let isShuttingDown = false;
  
process.on('SIGINT', handleSignal('SIGINT'));
process.on('SIGTERM', handleSignal('SIGTERM'));
process.on('SIGHUP', handleSignal('SIGHUP'));
  
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  handleSignal('uncaughtException')();
});
  
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  handleSignal('unhandledRejection')();
});