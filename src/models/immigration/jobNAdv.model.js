import { model, Schema, Types } from "mongoose";
import { AddressSchema, EmailField, PhoneFormatSchema } from "../common.model.js";

const JobNAdvSchema = new Schema({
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

    jobDetails: {
        title: String,
        status: String,
        code: String,
        trackNum: Number,
        fos: String,
        minEdu: String,
        yoe: Number,
        jobClassCode: String, // for SOC/ONET code
        description: String
    },
    workAddr: {
        type: AddressSchema
    },
    caseStatus: {
        type: String
    },
    prevailWage: {
        type: { type: String },
        reqDate: Date,
        level: String
    },
    validity: {
        from: Date,
        until: Date
    },

    advertisments: {
        type: [{
            _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
            type: { type: String },
            publishOn: Date,
            publishTil: Date,
            status: String,
            attachment: [String], // file s3 key
            addedBy: { type: Number, required: true }, // ref user schema
            addedOn: { type: Date, default: Date.now, immutable: true }
        }]
    },

    resumes: {
        type: [{
            _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
            firstName: String,
            middleName: String,
            lastName: String,
            email: EmailField,
            contact: { type: PhoneFormatSchema },
            appliedDate: Date,
            status: { type: Number, enum: [1,2,3,4,5,6] }, // Approved, Hold, In Progress, Pending, Processed, Updated
            attachment: [String], // file s3 key
            comments: String,
            address: { type: AddressSchema },
            addedBy: { type: Number, required: true }, // ref user schema
            addedOn: { type: Date, default: Date.now, immutable: true }
        }]
    },

    beneficiary: {
        type: [{
            _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
            type: { type: Number, enum: [1,2] }, // BeneficiaryType
            employee: Number, // Employee schema
            comments: String,
            attachment: [Number], // Document schema
            addedBy: { type: Number, required: true }, // ref user schema
            addedOn: { type: Date, default: Date.now, immutable: true }
        }]
    },

    documents: {
        type: [Number] // Document schema
    },

    addedBy: { // ref user schema
        type: Number,
        required: true
    }
},
{
    timestamps: { createdAt: 'addedOn' }
});

export const JobNAdvModel = model('JobNAdv', JobNAdvSchema);