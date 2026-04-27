import { model, Schema, Types } from "mongoose";
import { AddressSchema, EmailField, PhoneFormatSchema } from "./common.model.js";

const VendorSchema = new Schema({
  businessName: { // a.k.a legalName
    type: String,
    trim: true,
    index: true,
    // lowercase: true
  },
  uiid: {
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
  vendorType: {
    type: String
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
  estYear : {
    type: Date
  },
  consultantName: {
    type: Number
  },
  dbaName: {
    type: String
  },
  website: {
    type: String
  },
  generalInfo: {
    type: {
      businessSize: {
        type: Number,
        enum: [1,2,3] // BusinessSize
      },
      businessType: {
        type: Number,
        enum: [1,2,3,4,5] // BusinessType      
      },
      recordStatus: {
        type: Number,
        enum: [1, 2] // record status
      },
      employeesCount: { type: Number },
      terminationNotice: { type: Number },
      netTerms: { type: String },
      locations: {
        type: [{
          ...AddressSchema.obj,
          isDefaultBilling: { type: Boolean },
          _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() }
        }],
        // _id: false
    },
  },
  // _id: false
  },
  contacts: {
    type: [Number],
    // validate: {
    //   validator: function (value) { return value.length > 0 },
    //   message: `Vendor should have atleast 1 primary contact!`
    // }
  },
  confidential: {
    type: [{
      _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
      bankAccountName: { type: String },
      bankName: { type: String },
      accountType: { type: Number, enum: [1,2,3] }, // BankAccType
      abaRoutingNum: { type: String },
      accountNum: { type: String },
      depositAmt: { type: Number, enum: [1,2] }, // DepositAmtType
      priority: { type: Number, enum: [1, 2, 3, 4, 5] },
      comments: { type: String },
      location: { type: AddressSchema },
      recordStatus: { type: Number, enum: [1, 2] }, // record status
      voidCheck: { type: [String] }, // file s3 key
      attachment: { type: [String] }// file s3 key
    }]
  },
  comments: {
    type: String
  },
  documents: {
    type: [
      {
        _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
        placement: [Number],
        list: [Number] // doc schema
      }
    ]
  },
  consultants: { // Placement schema - Active consultants
    type: [Number],
    index: true,
    default: []
  },
  // linkPlacements: { // // (Archived - using AG_REFFERAL - 280725)
  //   type: [Number], // Placement schema - Referral-to placements
  //   index: true
  // },
  // placements: { // Placement schema - Active consultants
  //   type: [Number],
  //   index: true
  // },
  addedBy: { // ref user schema
    type: Number,
    required: true
  }
}, {
  timestamps: { createdAt: 'addedOn', updatedAt: 0 }
});

export const VendorModel = model("Vendor", VendorSchema);