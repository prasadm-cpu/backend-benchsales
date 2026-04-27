import { model, Schema, Types } from "mongoose";
import { EmailField, PhoneFormatSchema } from "./common.model.js";

const AccountsPayableSchema = new Schema({
    uiid : {
        type: Number,
        unique: true,
        sparse: true,
        index: true
    },
    qbSync: {
      status: { type: Number, enum: [1,2,3], default: 1 }, // QBSyncStatus
      id: String,
      token: Number,
      lastSync: Date,
      error: String
    }, 
    
    invoiceNum: { // auto-generated ??
        type: String,
        required: true
    },
    invoiceBy: {
      type: Number,
      enum: [1,2] // Vendor/Manual
    },
    vendorId: { // fetch bank details from here
        type: Number,
        required: true,
        index: true
    },
    employeeId: { // contractors
        type: [Number],
        required: true,
        index: true
    },
    approverId: { // approval flow - single
        type: Number,
        required: true,
        index: true
    },
    invoiceDate: {
        type: Date,
    },
    billedDate: {
      type: Date,
    },
    dueDate: {
        type: Date,
    },
    netTerms: {
        type: String
    },
    amounts: {
        billed: Number,
        paid: Number,
        discount: Number,
        due: Number,
    },
    isModify: {
        type: Boolean
    },
    status: {
        type: Number,
        enum: [1,2,3,4] // APStatus
    },
    category: {
        type: String
    },
    type: {
        type: String
    },
    mailAddress: {
        type: String
    },
    contacts: {
        type: [ PhoneFormatSchema ]
    },
    emails: [ EmailField ],
    invoiceDetails: {
        type: [
            {
                _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
                service: String,
                description: String,
                quantity: Number,
                rate: Number,
                amount: Number,
                clientId: Number, // either clientId or vendorId
                vendorId: Number, // either clientId or vendorId
                isTaxed: Boolean,
                accType: String
            }
        ]   
    },
    discount: {
        type: [
            {
                _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
                name: String,
                comment: String,
                type: { type: Number, enum: [1,2] }, // percentage/value
                value: Number
            }
        ]
    },
    memo: String,
    comments: String,
    documents: [ Number ], // document schema
    qbPayments: {
    type: [
      {
        _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
        txnId: { type: String },
        type: { type: String }
      }
    ],
    default: []
  },

    addedBy: { // ref user schema
        type: Number,
        required: true
    }
},{
    timestamps: { createdAt: 'addedOn', updatedAt: 'modifiedOn' }
});

export const AccountsPayableModel = model('AccountsPayable', AccountsPayableSchema);