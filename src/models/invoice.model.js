import { model, Schema, Types } from "mongoose";
import { AddressSchema } from "./common.model.js";
import { templateConfig } from "../configs/templates.config.js";
import { ActivityLogModel } from "./logging/activityLog.model.js";

const InvoiceSchema = new Schema({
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
  clientId: {
    type: Number, // Client schema
    required: true,
    index: true
  },
  invoiceCreatedBy: {
    type: Number,
    enum: [1,2,3] // Client/Employee/Manual
  },
  invoiceNum: { // auto-generated ??
    type: String,
    required: true,
    index: true,
    unique: true
  },
  poNum: {
    type: String
  },
  type: {
    type: Number,
    enum: [1,2], // Placement, Permanent
    required: true,
    index: true
  },
  frequency: {
    type: Number,
    enum: [1,2] // InvoiceFrequency
  },
  frequencyPeriod: {
    from: Date,
    till: Date
  },
  frequencyDuration: {
    type: Number
  },
  status: { // as per frontend Draft, Sent, Paid
    type: Number,
    enum: [1,2,3,4], // 'draft', 'sent', 'paid', 'overdue', 'cancelled', // these are sample statuses
  },
  inclPOEmail: {
    type: Boolean
  },
  employeeId: {
    type: Number, // Employee schema
    required: true,
    index: true
  },
  jobId: { // Placement schema
    type: Number,
    required: true,
    index: true
  },
  timesheetRef: {
    type: [{
      id: Number, // TimeSheet schema
      dates: [Number] // timesheet - dailyentries - date format for mapping - YYYYMMDD
    }]
  },
  address: {
    billing: AddressSchema,
    from: AddressSchema
  },
  netTerms: {
    type: String
  },
  invoiceDate: {
    type: Date,
    index: true
  },
  shippedDate: {
    type: Date,
  },
  dueDate: {
    type: Date,
    index: true
  },
  location: {
    type: String
  },
  amounts: {
    invoiced: Number,
    due: Number,
    received: Number,
  },
  funding: { // applicable only when placement isFunded: true
    status: { type: Number, enum: [1,2,3] }, // Ready to Fund, Funded, Rejected
    on: Date
  },
  recipients: {
    to: [String],
    cc: [String],
    bcc: [String],
  },
  serviceSummary: {
    type: [
      {
        _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
        ss: String,
        activity: String,
        quantity: Number,
        rate: Number,
        amount: Number,
        attachments: [String], // file s3 key
        inclMailAttch: Boolean
      }
    ]
  },
  finalBill: {
    subTotal: Number,
    discounts: [
      {
        _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
        name: String,
        comment: String,
        type: { type: Number, enum: [1,2] }, // Percentage/value
        value: Number
      }
    ],
  },
  notes: String,
  inclNotesPdf: Boolean,
  memo: String,
  memoPeriod: {
    from: Date,
    to: Date
  },
  // category: {
  //   type: String
  // },
  // attachments: {
  //   type: [String] // file s3 key
  // },
  // payableTo: {
  //   type: String
  // },
  additionalInfo: {
    type:String
  },
  location: {
    type: String
  },
  consultantName: {
    type: String
  },
  // class: {
  //   type: String
  // },
  currency: {
      type: Number, enum: [1,2], // INR/USD
      default: 1
  },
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
  version: {
    number:{ type:  Number, default: 1 },
    isLatest: { type: Boolean, default: true}
  },
  parentId: {
    type: Number // previous version uiid
  },

  addedBy: { // ref user schema
    type: Number,
    required: true
  }
},{
  timestamps: { createdAt: 'addedOn'}
});

InvoiceSchema.pre('save', async function (next) {
  try {
    if (this.isNew) {
      let action = templateConfig.invoice.created({ user: 'static@mail.com', hours: this.amounts.invoiced });
      await ActivityLogModel.create({ entityId: this.uiid, entityType: 'Invoice', action, performedBy: this.addedBy });
    }
  } catch (error) {
    next(new Error('Invoice Schema Pre-createOps error ::: ' + error)); 
  }
});

export const InvoiceModel = model('Invoice', InvoiceSchema);

// {
//   "_id": "ObjectId",
//   "invoice_number": "INV-2025-00123",
//   "client": {
//     "client_id": "ObjectId",
//     "name": "Acme Corp",
//     "contact_email": "billing@acmecorp.com",
//     "address": {
//       "line1": "123 Main St",
//       "line2": "",
//       "city": "New York",
//       "state": "NY",
//       "zip": "10001",
//       "country": "USA"
//     }
//   },
//   "employee": {
//     "employee_id": "ObjectId",
//     "name": "John Doe"
//   },
//   "job_id": "ObjectId",
//   "timesheet_ids": ["ObjectId1", "ObjectId2"],

//   "billing_period": {
//     "start": "2025-04-01",
//     "end": "2025-04-30"
//   },

//   "line_items": [
//     {
//       "description": "Week 1 Timesheet - 40 hrs",
//       "quantity": 40,
//       "unit": "hours",
//       "rate": 60.0,
//       "total": 2400.0
//     },
//     {
//       "description": "Week 2 Timesheet - 38 hrs",
//       "quantity": 38,
//       "unit": "hours",
//       "rate": 60.0,
//       "total": 2280.0
//     }
//   ],

//   "subtotal": 4680.0,
//   "discount": {
//     "type": "flat",  // or "percentage"
//     "value": 0
//   },
//   "tax": {
//     "type": "percentage",
//     "value": 10,
//     "amount": 468.0
//   },
//   "total": 5148.0,

//   "status": "Sent",  // Draft | Sent | Paid | Overdue | Cancelled
//   "issue_date": "2025-05-01",
//   "due_date": "2025-05-15",
//   "paid_date": null,

//   "payment": {
//     "amount_paid": 0.0,
//     "payment_method": null,
//     "transaction_id": null
//   },

//   "notes": "Please pay within 15 days.",
//   "created_by": {
//     "user_id": "ObjectId",
//     "name": "Recruiter A"
//   },

//   "attachments": [
//     {
//       "filename": "invoice_INV-2025-00123.pdf",
//       "url": "https://cdn.yoursaas.com/invoices/INV-2025-00123.pdf"
//     }
//   ],

//   "created_at": "2025-05-01T10:00:00Z",
//   "updated_at": "2025-05-01T10:00:00Z"
// }
