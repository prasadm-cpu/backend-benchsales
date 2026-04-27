import { model, Schema, Types } from "mongoose";

const PaymentSchema = new Schema({
    uiid : {
        type: Number,
        unique: true,
        sparse: true,
        index: true
    },
    entityId: {
        type: Number,
        required: true,
        index: true,
        refPath: 'entityType',
        required: true
    },
    qbSync: {
      status: { type: Number, enum: [1,2,3], default: 1 }, // QBSyncStatus
      entity: String,
      id: String,
      token: Number,
      lastSync: Date,
      error: String
    },
    entityType: {
      type: String,
      required: true,
      enum: ['Client', 'Vendor'], // note: entityType should match the schema names for dynamic ref to id
      index: true,
      required: true
    },
    paymentDate: {
        type: Date
    },
    accType: {
        type: String
    },
    refNum: {
        type: String, // Alphanumeric ??
        required: true,
        index: true
    },
    attachments: {
        type: [String] // file s3 key
    },
    comments: {
        type: String
    },
    
    // VENDOR
    payType: {
        type: String
    },
    paidAmt: {
        type: Number
    },
    payments: {
        type: [
            {
                _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
                description: String,
                dueDate: Date,
                orgAmt: Number,
                payReceived: Number,
                openBal: Number,
                payAmt: Number,
                payDisc: Number,
                discType: String // experimental - might change in future
            }
        ]
    },

    // CLIENT
    status: {
        type: Number,
        enum: [1,2,3,4] // Pending, Completed, Failed // sample statuses
    },
    method: {
        type: String
    },
    businessUnit: {
        type: String
    },
    amounts: {
        received: Number,
        credit: Number,
        discount: Number
    },
    billedInvoices: {
        type: [
            {
                _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
                invoiceId: Number, // invoice schema
                balance: Number,
                payAmt: Number,
                discount: Number,
                discType: { type: String, enum: ['Invoice', 'Payment'] },
                invDiscs: [
                    {
                      _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
                      name: String,
                      type: { type: Number, enum: [1,2] }, // Percentage/value
                      value: Number
                    }
                  ],
                payDisc: {
                    waiveOffReason: String,
                    waiveOffAcc: { type: Number, enum: [1,2,3,4,5,6,7,8,9] }, // WaiveOffAcc
                    waiveOffAmt: Number,
                    comments: String,
                    markRecieved: Boolean
                }
            }
        ]
    },
    addedBy: { // ref user schema
        type: Number,
        required: true
    }
},
{
    timestamps: { createdAt: 'addedOn' },
    toJSON: {
        virtuals: true,
        transform: function (_, ret) {
            if (ret.entity) ret.entityId = ret.entity;
            return ret;
        }
    }
});

PaymentSchema.virtual('entity', {
    ref: doc => doc.entityType,
    localField: 'entityId',
    foreignField: 'uiid',
    justOne: true
})

export const PaymentModel = model('Payment', PaymentSchema);