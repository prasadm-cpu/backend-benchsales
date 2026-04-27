import { model, Schema, Types } from "mongoose";
import { EmployeeModel } from "../employee.model.js";
import { AddressSchema } from "../common.model.js";

const LcaSchema = new Schema({
    uiid: {
        type: Number,
        unique: true,
        sparse: true,
        index: true
    },
    employeeId: {
        type: Number,
        required: true,
        index: true
    },

    number: {
        type: String
    },
    status: {
        type: Number,
        enum: [1,2,3,4] // LcaStatus
    },
    // location: { type: AddressSchema },
    jobTitle: {
        type: String
    },
    startDate: {
        type: Date
    },
    endDate: {
        type: Date
    },
    certifyDate: {
        type: Date
    },
    positionReq: {
        type: String
    },
    submittedOn: {
        type: Date,
        default: Date.now()
    },
    soc: {
        code: { type: String },
        title: { type: String },
    },
    includePONum: {
        type: Boolean
    },
    visaClassification: {
        type: [String]
    },
    attachments: {
        paper: { type: [Number] }, // doc schema
        certified: { type: [Number] } // doc schema
    },
    salaryInfo: {
        wageRate: { type: Number },
        range: { from: Number, to: Number },
        duration: { type: String }, // Pay Frequency
        level: { type: String },
        sourceYear: { from: Date, to: Date }
    },
    placeOfEmployment: {
        type: [{
            _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
            endClient: String,
            address: { type: AddressSchema },
            prevailWage: Number
        }],
        // _id: false
    },
    // advertisements: { // // (Archived-220525)
    //     type: [{
    //         type: { type: String },
    //         postedAt: { type: Number, enum: [1,2] }, // LcaAdsPostAt
    //         displayed: { from: Date, till: Date },
    //         attachment: [String], // file s3 key
    //         displayOnDashboard: Boolean
    //     }],
    //     // _id: false
    // },
    // lcaDocs: [Number], // // (Archived-220525)
    jobDetails: {
        billClient: { type: Number, refPath: 'entityType' },
        entityType: { type: String, enum: ['Client', 'Vendor'] }, // note: entityType should match the schema names for dynamic ref to id
        jobTitle: String,
        startDate: Date,
        endDate: Date,
        comment: String,
    },
    payRevision: {
        effectiveFrom: Date,
        effectiveTill: Date,
        payRate: Number,
        payType: Number // PayFrequency
    },
    rolesNresponsibility: {
        type: String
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
      if (ret.entity) ret.jobDetails.billClient = ret.entity;
      return ret;
    }
  }
});

LcaSchema.virtual('entity', {
  ref: doc => doc.jobDetails.entityType,
  localField: 'jobDetails.entityType',
  foreignField: 'uiid',
  justOne: true
});

LcaSchema.pre("save", async function (next) {
  try {  
    if (this.isNew) {
      await EmployeeModel.findOneAndUpdate({ uiid: this.employeeId }, { $push: { ['immigrations.lca']: this.uiid } });
    };
    next();
  } catch (error) {
    next(new Error('Immigration Lca Schema Pre-save error ::: ' + error));
  }
});

export const LcaModel = model('LCA', LcaSchema);