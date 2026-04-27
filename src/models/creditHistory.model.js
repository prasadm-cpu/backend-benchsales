import { model, Schema } from "mongoose";

const CreditHistory = new Schema({
    uiid: { type: Number, unique: true, index: true, required: true },
    addedBy: { type: Number, sparse: true, index: true, required: false }, // User
    integrationId: { type: Number, sparse: true, index: true, required: true }, // Integration
    integrationAccessId: { type: Number, sparse: true, index: true, required: true }, // IntegrationAccess
    userId: { type: Number, sparse: true, index: true, required: true }, // User
    transactionType: {
        type: Number, enum: [1, 2],
        default: 1,
        index: true,
        required: true
    }, // transactionType
    credits: { type: Number, sparse: true, index: true, required: true },
}, { timestamps: { createdAt: "addedOn", updatedAt: "modifiedOn" } });

CreditHistory.index({ transactionType: 1, addedBy: 1 });
CreditHistory.index({ userId: 1, transactionType: 1 });
CreditHistory.index({ userId: 1, addedOn: -1 });
CreditHistory.index({ integrationId: 1, });

export const CreditHistoryModel = model("credithistory", CreditHistory);