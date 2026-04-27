import { model, Schema, Types } from "mongoose";
import { EmployeeModel } from "../employee.model.js";
import { PayrollModel } from "../payroll.model.js";

const EmpPayConfigSchema = new Schema({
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
    jobId: {
        type: Number, // Placement schema
        required: true,
        index: true
    },
    profile: {
        // type: String
        type: Number // salary profile schema
    },
    period: {
        from: Date,
        to: Date
    },
    lastGeneratedPeriod: { // tells when was the last payroll generated
        from: Date,
        to: Date
    },
    type: {
        type: Number, // PaymentType
        enum: [1,2,3]
    },
    basePay: {
        type: Number
    },
    lca: {
       wages: Number,
       type: { type: Number, enum: [1,2] }, // Monthly, Yearly
       period: {
        from: Date,
        to: Date
       }
    },
    // onlyBasePay: { // // Deprecated - 170625
    //     type: Boolean
    // },
    // basePay: {
    //     value:  { type: Number },
    //     per: { type: String } 
    // },
    // perdiemPayType: {
    //     type: String
    // },
    addedBy: {
        type: Number,
        required: true
    }
},
{
    timestamps: { createdAt: 'addedOn' }
});

// const EmpAdvancePaySchema = new Schema({ // // Deprecated - 040625
//     uiid : {
//         type: Number,
//         unique: true,
//         sparse: true,
//         index: true
//     },
//     employeeId: {
//         type: Number, // Employee schema
//         required: true,
//         index: true
//     },
//     payName:  {
//         type: String,
//         index: true
//     },
//     amount: { 
//         type: Number
//     },
//     recoverAmt: {
//         type: Number
//     },
//     payCycle: {
//         type: String
//     },
//     comments: {
//         type: String
//     },
//     inclInPayCycle: {
//         type: Boolean
//     },
//     payType: {
//         type: String
//     },
//     paidOn: {
//         type: Date
//     },
//     deductAmt: {
//         type: Boolean
//     },
//     addedBy: {
//         type: Number,
//         required: true
//     }
// },
// {
//     timestamps: { createdAt: 'addedOn', updatedAt: 'modifiedOn' }
// });

const EmpAdjustmentSchema = new Schema({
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
    type: { type: Number, enum: [1,2] }, // short, excess
    jobId: {
        type: Number
    },
    clientId: { // Client schema
        type: Number
    },
    status: {
        type: Number, enum: [1,2], default: 1 // Active, Inactive
    },
    period: {
        from: Date, to: Date
    },
    hours: {
        original: Number,
        revised: Number
    },
    pay: {
        original: Number,
        revised: Number
    },
    usage: {
        payrollId: Number,
        usedOn: Date,
        finalised: { type: Boolean, value: false }
    },
    addedBy: {
        type: Number,
        required: true
    }
},
{
    timestamps: { createdAt: 'addedOn', updatedAt: 'modifiedOn' }
});

const EmpDeductionSchema = new Schema({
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
    type: {
        type: Number,
        enum: [1,2,3] // "deduction" | "repayment" | "caution"
    },

    // Deduction
    name: { type: String, index: true },
    deductionType: { type: Number, enum: [1,2] }, // DeductionType
    deductionMode: { type: Number, enum: [1,2] }, // DeductionMode
    payType: { type: Number, enum: [1,2,3] }, // DeductionPayPlan
    retailInvNum: { type: String }, // alphanumeric?
    startCycle: { from: Date, to: Date },
    endCycle: { type: Date },
    installmentNum: { type: Number },
    installments: {
        type: [{
            _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
            schedule: String,
            payCycle: { from: Date, to: Date },
            receivable: Number,
            received: Number,
            comments: String,
            payrollId: Number
            // // if tracking has to be enabled, one of the approach
            // deductions: [{
            //     entity: String, // Payroll, Timesheet, Repayments, Caution
            //     id: Number,
            //     amt: Number
            // }]
        }]
    },
    taxType: { type: Number, enum: [1,2] }, // TaxDeductionType
    
    // repayment // caution
    method: { type: String },
    refNum: { type: String },
    depositTo: { type: String },
    freezeAmt: { type: Boolean },
    timesheets: { type: [Number], index: true },

    amounts: {
        // Deduction
        deducted: Number,
        recovered: Number,
        balance: Number,
        waived: Number,
        // repayment // caution
        inr: Number,
        exchange: Number,
        received: Number
    },
    payDate: { type: Date },
    status: { type: Number, enum: [1,2] }, // pending, settled
    stop: { type: Boolean, default: false },
    attachments:{ type: [String] }, // file s3 key
    comments: { type: String },
    addedBy: {
        type: Number,
        required: true
    }
},
{
    timestamps: { createdAt: 'addedOn' }
});

// const EmpMiscPaySchema = new Schema({ // Deprecated - 040625
//     uiid : {
//         type: Number,
//         unique: true,
//         sparse: true,
//         index: true
//     },
//     employeeId: {
//         type: Number, // Employee schema
//         required: true,
//         index: true
//     },
//     name: {
//         type: String,
//         index: true
//     },
//     amount: {
//         type: Number
//     },
//     applicableTax: {
//         type: Number,
//         enum: [1,2] // ApplicableTaxType
//     },
//     payMode: { 
//         type: Number, 
//         enum: [1,2] // MiscPayMode 
//     },
//     comments: { 
//         type: String
//     },
//     addedBy: {
//         type: Number,
//         required: true
//     }      
// },
// {
//     timestamps: { createdAt: 'addedOn' }
// });

const EmpOtherPaySchema = new Schema({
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
    timesheetId: {
        type: [Number],
        // required: true,
        index: true
    },
    cycle: {
        type: String
    },
    payDate: {
        type: Date
    },
    amounts: {
      total: Number,
      paid: Number,
      pending: Number,
      payroll: Number
    },
    exchange: {
        amt: Number,
        rate: Number
    },
    empCharges: {
        type: Number
    },
    mode: {
        type: Number,
        enum: [1,2] // OtherPayMode
    },
    attachments: {
        type: [String] // s3 file key
    },
    comments: { 
        type: String
    },
    addedBy: {
        type: Number,
        required: true
    }
},
{
    timestamps: { createdAt: 'addedOn' }
});

const EmpPrevPaySchema = new Schema({ // Deprecated - 040625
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
    frequency: {
        type: String
    },
    payType: {
        type: String
    },
    cycle: {
        type: String
    },
    payDate: {
        type: Date
    },
    amounts: {
        earnings: Number,
        salary: Number,
        advance: Number,
        advDeduction: Number,
        deduction: Number,
        expenses: Number,
        paid: Number,
        misc: Number,
        lop: Number,
    },
    total: {
        type: Number
    },
    status: {
        type: String
    },
    accPerCycle: {
        type: Number
    },
    perdiem: {
        type: Number
    },
    commision: {
        type: Number
    },
    addedBy: {
        type: Number,
        required: true
    }      
},
{
    timestamps: { createdAt: 'addedOn' }
});

const EmpBonusPaySchema = new Schema({
    uiid : {
        type: Number,
        unique: true,
        sparse: true,
        index: true
    },
    employeeId: {
        type: Number, // Referral-Employee schema
        required: true,
        index: true
    },
    invoiceNum: {
        type: String, // For which invoice the bonus is created
        index: true
    },
    totalHours: {
        type: Number
    },
    billingType: {
        type: Number,
        enum: [1,2,3,4,5], // BillRateType
    },
    referredId: {
        type: Number, // Referred-Employee schema
        required: true,
        index: true
    },
    jobId: {
        type: Number, // Placement schema
        required: true,
        index: true
    },
    period: {
        from: Date,
        to: Date
    },
    bonusAmt: {
        type: Number,
        required: true
    },
    balanceAmt: {
        type: Number
    },
    status: {
        type: Number,
        enum: [1,2,3], // unpaid, progress, paid, skipped, 
        default: 1
    },
    usage: { // payroll to which this bonus is checked
        payrollId: Number,
        usedOn: Date
    },

    paidOn: {
        type: Date
    },
    // addedBy: {
    //     type: Number, // auto created from Invoice Post Handler
    //     required: true
    // }
},
{
    timestamps: { createdAt: 'addedOn' }
});

[
    { schema: EmpPayConfigSchema, field: 'payConfig' },
    // { schema: EmpAdvancePaySchema, field: 'advancePay' }, // Deprecated - 040625
    { schema: EmpAdjustmentSchema, field: 'adjustments' },
    { schema: EmpDeductionSchema, field: 'deductions' },
    // { schema: EmpMiscPaySchema, field: 'miscPays' }, // Deprecated - 040625
    { schema: EmpOtherPaySchema, field: 'otherPays' },
    { schema: EmpPrevPaySchema, field: 'prevPays' },
    { schema: EmpBonusPaySchema, field: 'bonusPays' }
].forEach(({ schema, field }) => {
    schema.pre("save", async function (next) {
        try {   
            if (this.isNew) {
                await EmployeeModel.findOneAndUpdate({ uiid: this.employeeId }, { $addToSet: { [field]: this.uiid } });
            };
            next();
        } catch (error) {
            throw new Error(`${schema} Pre-save error ::: ` + error);
        }
    });
});

EmpAdjustmentSchema.pre('updateMany', async function (next) {
    try {
        const update = this.getUpdate();
        const originalDoc = await this.model.find(this.getQuery(), 'uiid type usage pay');
        
        const newPayrollId = update?.$set?.usage.payrollId;
        if (newPayrollId) {
                for (const doc of originalDoc) {
                    if (doc.usage?.payrollId && doc.usage?.payrollId !== newPayrollId) {
                        const isDocShort = doc?.type === 1;
                        const diff = (doc?.pay?.original || 0) - (doc?.pay?.revised || 0);
                        // console.log({isDocShort, diff, usage: doc?.usage, doc});
                            await PayrollModel.findOneAndUpdate({ uiid: doc?.usage.payrollId }, 
                                { $pull: { [`adjustments.${isDocShort ? 'short': 'excess'}.ids`]: doc?.uiid }, 
                                    $inc: { [`adjustments.${isDocShort ? 'short': 'excess'}.amt`]: -diff, 'amounts.netPay': isDocShort ? diff : -diff } });
                    }
                }
        }
        // console.log({newPayrollId});
        // console.dir({originalDoc, update}, {depth: null});
        next();
    } catch (error) {
        throw new Error(`EmpAdjustment Pre-updateMany error ::: ` + error);
    }
});

const EmpPayConfigModel = model('EmpPayConfig', EmpPayConfigSchema);
// const EmpAdvancePayModel = model('EmpAdvancePay', EmpAdvancePaySchema);
const EmpAdjustmentModel = model('EmpAdjustment', EmpAdjustmentSchema);
const EmpDeductionModel = model('EmpDeduction', EmpDeductionSchema);
// const EmpMiscPayModel = model('EmpMiscPay', EmpMiscPaySchema);
const EmpOtherPayModel = model('EmpOtherPay', EmpOtherPaySchema);
const EmpPrevPayModel = model('EmpPrevPay', EmpPrevPaySchema);
const EmpBonusPayModel = model('EmpBonusPay', EmpBonusPaySchema);

export { 
    EmpPayConfigModel,
    // EmpAdvancePayModel,
    EmpAdjustmentModel,
    EmpDeductionModel,
    // EmpMiscPayModel,
    EmpOtherPayModel,
    EmpPrevPayModel,
    EmpBonusPayModel
};