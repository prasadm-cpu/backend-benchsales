import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { corsOrigin, nodeEnv, tokenSecret } from '../configs/env.config.js';

let activeUsers= new Map();

class SocketService {
    constructor() {
        this.io = null;
    }
    
    initialize(server) {
        // logging socket errors instead of throwing to keep app running!
        if (!server) console.log(`\x1b[41m\x1b[32m%s\x1b[0m`, " Server instance is required for WebSocket setup ");

        this.io = new Server(server, {
            cors: {
                // origin: "*",  // Update for production security
                origin: corsOrigin,  // Update for production security
                methods: ["GET", "POST"],
                allowedHeaders: ["Origin", "X-Requested-With", "Content-Type", "Accept", "Authorization", "token", "cookie"],
                credentials: true
            },
            path: `/${nodeEnv}/socket.io`,
            cookie: true,
            pingTimeout: 60000
        });

        this.io.use((socket, next) => {
            try {  
                const token = socket.handshake.headers.cookie?.split('token=')[1].split(';')[0];
                if (!token) throw new Error('Authentication Error: Socket token not found!');
                
                const decoded = jwt.verify(token, tokenSecret);
                if (!decoded) throw new Error('Token not valid!');
                next();
            } catch (error) { 
                console.log('socket middleware error ::: ', error);
                next(new Error('socket middleware error'));
            }
        });

        this.io.on('connection', (socket) => {
          let userId = socket.handshake.query.userId;
          console.log(`\x1b[44m\x1b[37m%s\x1b[0m`, ` New client connected: ${socket.id} : user ${userId}`);
          activeUsers.set(Number(userId), socket.id);
        
          socket.on("test", (data) => {
            console.log("socket working", data); 
            this.io.emit('notification', {data: '234567'})
          });
        
          socket.on('connect_error', (err) => {
            console.error(`\x1b[41m\x1b[32m%s\x1b[0m`, ' Socket connection error: ', err.message);
        });

          socket.on("disconnect", () => {
            activeUsers.delete(userId);
            console.log(`\x1b[41m\x1b[32m%s\x1b[0m`, ` client disconnected: ${socket.id} `);
          });
        });

    }

    getIO() {
        if (!this.io) {
            console.log('some erro went wrong!')
            return;
        };
        return this.io;
    }
}

const SocketServer = new SocketService();

let io;

const initializer = server => new Promise((resolve, reject) => {
    try {
        SocketServer.initialize(server);
        io = SocketServer.getIO();
        resolve();
    } catch (error) {
        console.log('Promise error block :::', error);
        reject(error)
    }
});


export { initializer, io, activeUsers };