import { model, Schema } from "mongoose"

const ActivityLogSchema = new Schema({
    entityId: { // entity's uiid
        type: Number
    },
    entityType: { // collection
        type: String
    },
    action: {
        type: String
    },
    performedBy: {
        type: Number // uiid
    },
    details: {
        type: String
    },
    comments: {
        type: String
    }
},
{
    timestamps: { createdAt: 'addedOn', updatedAt: 1 }
});

export const ActivityLogModel = model('ActivityLog', ActivityLogSchema);