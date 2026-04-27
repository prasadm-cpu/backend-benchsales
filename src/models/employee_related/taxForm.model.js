import { model, Schema } from "mongoose";
import { AddressSchema } from "../common.model.js";
import { EmployeeModel } from "../employee.model.js";

const EmpTaxformSchema = new Schema({
    uiid : {
        type: Number,
        unique: true,
        sparse: true,
        index: true
    },
    employeeId: {
        type: Number, // Employee schema
        required: true,
        index: true
    },
    taxType: {
        type: Number,
        required: true,
        index: true,
        enum: [1,2,3] // w4form, w2form, 1099
    },
    documents: { // doc schema
        type: [Number]
    },
    amount: { 
        type: Number
    },
    year: { // for w2form and 1099
        type: String
    },

    // W4-Form
    formType: { 
        type: String
    },
    title: {
        type: String
    },
    doj: {
        type: Date
    },
    federalFilingStatus: {
        type: Number,
        enum: [1,2,3] // FederalFilingStatus
    },
    payFrequency: {
        type: Number,
        enum: [2,3,4,5] // payFrequency
    },
    state: {
        sui: String,
        payrollWh: String
    },
    multipleJobs: {
        type: Boolean
    },
    dependentClaimNCredits: {
        type: Number
    },
    effectiveDate: {
        type: Date
    },
    status: {
        type: Number,
        enum: [1,2] // Active, Inactive
    },
    otherIncAmt: {
        type: Number
    },
    deductAmt: {
        type: Number
    },
    extraWithholdAmt: {
        type: Number
    },
    exemptFromWithhold: {
        type: Boolean
    },
    isExemptFromFederalTax: {
        type: Boolean
    },
    notes: {
        type: String
    },

    // W2-Form
    stateWithheld: {
        type: String
    },

    // 1099
    ein: {
        type: String
    },
    address: {
        type: AddressSchema
    },

    addedBy: {
        type: Number, // user schema ref
        required: true
    }
},
{
    timestamps: { createdAt: 'addedOn' }
});

EmpTaxformSchema.pre("save", async function (next) {
    try {   
        if (this.isNew) {
            let field = this.taxType === 1 ? 'w4Form': this.taxType === 2 ? 'w2Form' : 'form1099';
            await EmployeeModel.findOneAndUpdate({ uiid: this.employeeId }, { $push: { [field]: this.uiid } });
        };
        next();
    } catch (error) {
        throw new Error('EmpTaxform Schema Pre-save error ::: ' + error);
    }
});

export const EmpTaxformModel = model('EmpTaxform', EmpTaxformSchema);
