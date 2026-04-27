import { model, Schema } from "mongoose";
import { activeUsers, io } from "../../services/socket.service.js";

// const NotificationLogSchema = new Schema({
//     userId: {
//         type: Number,
//         required: true,
//         index: true,
//     },
//     thread: {
//         type: [{
//             title: String,
//             message: String,
//             metaUrl: String,
//             notifyType: {
//                 type: Number,
//                 enum: [1,2,3,4] // 'Candidate', 'Job', 'Interview', 'Client', 'Submission'
//             },
//             eventType: {
//                 type: Number,
//                 enum: [1,2,3,4,5], // 'info', 'success', 'warning', 'error', 'system'
//                 default: 1
//             },
//             timestamp: {
//                 type: Date,
//                 default: Date.now()
//             },
//             isRead: {
//                 status: { type: Boolean, default: false },
//                 timestamp: Date
//             },
//         }],
//         _id: false
//     },
//     // addedBy: { // ref user schema
//     //     type: Number,
//     //     required: true
//     // }
// },
// {
//     timestamps: { createdAt: 'addedOn' }
// });

const NotificationLogSchema = new Schema({
    userId: {
        type: Number,
        required: true,
        index: true,
    },
    title: {
        type: String
    },
    message: {
        type: String
    },
    metaUrl: {
        type: String
    },
    notifyType: {
        type: Number,
        enum: [1,2,3,4] // 'Candidate', 'Job', 'Interview', 'Client', 'Submission'
    },
    eventType: {
        type: Number,
        enum: [1,2,3,4,5], // 'info', 'success', 'warning', 'error', 'system'
        default: 1
    },
    isRead: {
        status: { type: Boolean, default: false },
        timestamp: Date
    },
    // addedBy: { // ref user schema
    //     type: Number,
    //     required: true
    // }
},
{
    timestamps: { createdAt: 'addedOn' }
});

NotificationLogSchema.index({ addedOn: 1 }, { expires: '30d' });

NotificationLogSchema.post('insertMany', async function (docs, next) {
  try {
    for (const doc of docs) {
        let socketId = activeUsers.get(doc.userId);
        if (socketId) {
            io.to(socketId).emit('notification', { title: doc.title, message: doc.message });
            console.log("notification post socket triggered ::: ");
        }
    };
    next();
  } catch (error) {
    next(new Error('Timesheet Schema Post-bulk insertOps error ::: ' + error));
  }
});

NotificationLogSchema.post('save', async function (doc, next) {
    try {
        let socketId = activeUsers.get(doc.userId);
        if (socketId) {
            io.to(socketId).emit('notification', { title: doc.title, message: doc.message });
            console.log("notification post socket triggered ::: ");
        }
      next();
    } catch (error) {
      next(new Error('Timesheet Schema Post-createOps error ::: ' + error));
    }
});

export const NotificationLogModel = model("NotificationLog", NotificationLogSchema);