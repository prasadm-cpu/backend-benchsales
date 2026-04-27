import { model, Schema, Types } from "mongoose";
import { AddressSchema, EmailField, PhoneFormatSchema } from "./common.model.js";

const ClientSchema = new Schema({
  businessName: {
      type: String,
      trim: true,
      index: true,
      // lowercase: true
  },
  qbSync: {
    status: { type: Number, enum: [1,2,3], default: 1 }, // QBSyncStatus
    id: String,
    token: Number,
    lastSync: Date,
    error: String
  },
  uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true
  },
  email: {
    ...EmailField,
    type: [EmailField.type],
    index: true
  },
  phone: {
    type: [PhoneFormatSchema],
    required: false,
    default: null
  },
  roleContacts: {
    type: [{
      _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
      role: String,
      name: String,
      email: [EmailField],
      phone: [PhoneFormatSchema]
    }]
  },
  federalId: {
    type: String
  },
  website: {
      type: String,
  },
  recordStatus: {
    type: Number,
    enum: [1, 2] // record status
  },
  shortCode: {
    type: String,
    required: true,
    unique: true,
    index: true,
    immutable: true
  },
  jobCount: {
    type: Number,
    default: 0
  },
  ownership: {
    type: Number,
    enum: [1, 2] // ownership
  },
  generalInfo: {
    type: {
      currencyType: {
        type: Number,
        enum: [1, 2] // currency type
      },
      placementDetails: {
        recurring: {
          netTerms: { type: String },
          category: { type: String },
          jobTerminationNotice: { type: String }
        },
        permanent: {
          netTerms: { type: String },
          commission: { type: String },
          commissionType: { type: Number, enum: [ 1, 2] } // commission type
        }
      },
      locations: {
        type: [{
          ...AddressSchema.obj,
          isDefaultInvoice: { type: Boolean },
          _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() }
        }]
      },
      // invoiceLocation: {
      // type: AddressSchema
      // },
    },
    _id: false
  },
  contacts: {
    type: [ Number ]
  },
  additionalInfo: {
    type: String
  },
  documents: {
    type: [
      {
        _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
        // type: { type: String }, // has add-dropdown in frontend
        placement: [Number], // Placement schema
        list: [Number]
      }
    ]
  },
  placements: { // placement schema
    type: [Number],
    index: true
  },
  // timeSheetSettings: {
  //   enableBulkSubmit: Boolean,
  //   approval: {
  //     type: [{
  //       _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
  //       type: { type: Number, enum: [1, 2] }, // ApprovalType
  //       approveBy: Number // User schema
  //     }],
  //     // _id: false
  //   },
  //   tasks: {
  //     allowClientTask: Boolean,
  //     list: {
  //       type: [{
  //         _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
  //         name: String,
  //         billType: { type: Number, enum: [1, 2] }, // BillType
  //         description: String
  //       }],
  //       // _id: false
  //     }
  //   },
  //   restrictHrSubConfig: {
  //     billOnWeekends: { type: Number, enum: [1, 2, 3] }, // RHSCOptions
  //     nonBillOnWeekends: { type: Number, enum: [1, 2, 3] }, // RHSCOptions
  //     billOnHolidays: { type: Number, enum: [1, 2, 3] }, // RHSCOptions
  //     nonBillOnHolidays: { type: Number, enum: [1, 2, 3] }, // RHSCOptions
  //   }
  // },
  // subCustomers:{
  //   type: [{
  //     _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
  //     name: String
  //   }],
  //   // _id: false
  // },
  addedBy: { // ref user schema
    type: Number,
    required: true
  }
}, {
  timestamps: { createdAt: 'addedOn', updatedAt: 0 }
});

export const ClientModel = model("Client", ClientSchema);
