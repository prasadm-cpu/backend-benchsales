// import { model, Schema, Types } from "mongoose";

// const PayrollSchema = new Schema({
//     payrollNumber: {
//         type:String
//     },
//     employeeId: {
//         type: Schema.Types.ObjectId,
//         ref:"Employee"
//     },
//     associations: [{
//         _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
//         jobId: {
//             type: Schema.Types.ObjectId,
//             ref:"Job"
//         },
//         companyId: {
//             type: Schema.Types.ObjectId,
//             ref:"Company"
//         },
//         timesheet: {
//             type: Schema.Types.ObjectId,
//             ref:"TimeSheet"
//         }
//     }],
//     payrollDate: {
//         type:Date
//     },
//     payrollBill: [{
//         _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
//         type: {
//             type:String, //salary incentives bonus allowance deductions
//         },
//         amout: {
//             type:Schema.Types.Int32
//         },
//         tax:{
//         type: {
//                 type:String
//             },
//             logic: {
//                 type:String
//             },
//             value: {
//                 type:Schema.Types.Int32
//             }
//         },
//         finalAmount: {
//             type:Schema.Types.Int32
//         }
//     }],
//     finalBill: {
//         finalAmount: {
//             type:Schema.Types.Int32
//         }
//     },
//     dueDate: {
//         type:Date
//     },
//     currency: {
//         type:String
//     },
//     status: {
//         type:String,//pending aproved onhold paid
//     },
//     statusDetails: {
//         organization: {
//             approvedBy: {
//                 type: Schema.Types.ObjectId,
//                 ref:"User"
//             },
//             apporvedOn: {
//                 type: Schema.Types.ObjectId,
//                 ref:"User"
//             },
//             paymentDetails: [{
//                 type: {
//                     type:String,//full payment partila payment
//                 },
//                 logic: {
//                     type:String,//Percentage fixed amount
//                 },
//                 paymentDate: {
//                     type:Date
//                 },
//                 amountpaid: {
//                     type:Schema.Types.Int32,
//                 },
//                 notes: {
//                     type:String
//                 },
//                 paymentMethod: {
//                     type:String,
//                 }

//             }]
//         },
//         communication: [{
//             _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
//             message: {
//                 type:String,
//             },
//             from: {
//                 ///organization or employee
//             },
//             addedBy: {
//                 type: Schema.Types.ObjectId,
//                 ref:"User"
//             },
//             addedOn: {
//                 type:Date
//             }
//         }]
//     }
// });

// export const PayrollModel = model('Payroll', PayrollSchema);

import { Schema, Types, model } from "mongoose";

const PayrollSchema = new Schema({
    uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true
    },
    employeeId: { // Employee schema
      type: Number,
      index: true
    },
    jobId: { // Placement schema
      type: Number,
      required: true,
      index: true
    },
    timesheets: {
      totalHrs: { type: Number, default: 0 }, // Total worked hours for the pay period
      totalPay: { type: Number, default: 0 },
      totalUnpaid: { type: Number, default: 0 },// temporaray only storing amount for second project amount
      modifications: { 
        type: { type: Number, enum: [1,2] }, // Enter Custom Value, Match LCA value
        amt: { type: Number } 
      },
      ids: [Number], // Timesheet schema 
      unpaidIds: [Number] // Timesheet schema 
    },
    bonuses: {
      totalPay: { type: Number, default: 0 },
      ids: [Number] // EmpBonusPay schema 
    },
    status: {
      type: Number,
      enum: [1, 2, 3, 4], // PayrollStatus
    },
    salaryProfileId: { // SalaryProfile Schema
      type: Number,
      index: true
    },
    payConfigId: { // EmpPayConfig schema
      type: Number,
      index: true
    },
    payCycle: {
      from: { type: Date, required: true },
      to: { type: Date, required: true }
    },
    payDay: {
      type: Date
    },

    // payrollAmounts
    adjustments: { // EmpAdjustment schema
      short: {
        ids: [Number],
        amt: { type: Number, default: 0 },
      },
      excess: {
        ids: [Number],
        amt: { type: Number, default: 0 },
      }
    },
    deductions: { // EmpDeduction schema
      insurance: {
        ids: Number,
        installmentId: [Schema.Types.ObjectId]
      },
      regular: {
        type: [{
          _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
          ids: Number,
          installmentId: [Schema.Types.ObjectId]
        }]
      }
    },
    otherPays: {
      inrAmt: { type: Number },
      receivedDate: { type: Date },
      exchangeRate: { type: Number },
      attachments: { type: [String] },
      totalAmt: { type: Number },
      payrollAmt: { type: Number },
      employersCharge: { type: Number },
      comments: { type: String },
      morePay: {
        type: [{
          _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
          type: { type: String },
          amount: Number,
          comments: String
        }]
      },
    },
    amounts: {
      // gross: Number,
      netPay: Number,
      lcaAmt: Number,
      diff: Number,
      insurance: Number, // deduction amt
      regular: Number, // deduction amt
      paid: { type: Number, default: 0 }
    },
    // Approval workflow
    approval: {
      by: Number,
      on: Date
    },
    finalized: {
      by: Number,
      on: Date
    }, 
    paymentInfo: {
      paidBy: Number,
      on: Date,
      mode: String,
      checkNum: String,
      transId: String,
      payRef: String
    },
    comments: {
      type: String
    },
    generatedBy: {
      type: String,
      enum: ['System', 'Manual'],
      default: 'Manual'
    },

    addedBy: {
      type: Number,
    },
  },
  {
    timestamps: { createdAt: "addedOn", updatedAt: "updatedOn" },
  }
);

export const PayrollModel = model("Payroll", PayrollSchema);