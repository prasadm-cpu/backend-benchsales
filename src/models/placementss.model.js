// import { model, Schema, Types } from "mongoose";
// import { EmployeeModel } from "./employee.model.js";
// import { AddressSchema, EmailField, PhoneFormatSchema } from "./common.model.js";
// import { ClientModel } from "./client.model.js";
// import { getFieldFromUpdatePayload } from "../helpers/db.helper.js";
// import { VendorModel } from "./vendor.model.js";

// const PlacementSchema = new Schema({
//   uiid : {
//     type: Number,
//     unique: true,
//     sparse: true,
//     index: true
//   },
//   employeeId: {
//     type: Number,
//     required: true,
//     index: true
//   },
//   type: {
//     type: Number,
//     required: true,
//     index: true,
//     enum: [1, 2] // PlacementType
//   },
//   jobInfo: {
//     billClient: { type: Number, required: true }, // Client Schema
//     jobTitle: String,
//     status: { type: Number, enum: [1, 2] }, // Active or Inactive
//     startDate: Date,
//     endDate: Date,
//     projectEndDate: Date,
//     jobCode: String, // frontend auto-generated, format:  CLIENT_NAME-UNIQUE_NUM
//     reason: String
//   },
//   vendor: { // (only fills if employee is consultant/contractor)
//     id: Number, // Vendor schema
//     invFreq: { type: Number, enum: [1,2,3,4,5,6] }, // InvoiceFrequency
//     freqStart: Date,
//     subcontract: { type: Number, enum: [1,2,3] }, // SubContractList
//     contingency: { type: Number, enum: [1,2] }, // ContingencyList
//     probation: Number,
//     rightToHire: { type: Number, enum: [1,2,3,4] }, // RightToHire
//     liqDamages: { type: Number, enum: [1,2,3] }, // liquidatedDamages
//     indemnification: { type: Number, enum: [1,2,3] }, // Indemnification
//     comments: String
//   },
//   clientPlacement: {
//     placement: String, // placement type
//     project: String, // project title
//     autoUpdateOnJobEndDate: Boolean,
//     workLocation: {
//       mandatory: Boolean,
//       type: { type: Number, enum: [1, 2, 3] }, // WorkLocationType
//       workEmail: String,
//       address: AddressSchema,
//       phone: PhoneFormatSchema,
//       amendment: Boolean,
//       showInGeneral: Boolean
//     },
//   },
//   // permanentPlacement: {
//   //   // consultant: { // Archived 290525
//   //   //   firstName: String,
//   //   //   lastName: String,
//   //   //   middleName: String,
//   //   //   code: Number,
//   //   //   phone: PhoneFormatSchema,
//   //   //   email: EmailField,
//   //   //   gender: { type: Number, enum: [1, 2, 3, 4] },
//   //   //   source: String,
//   //   //   address: AddressSchema,
//   //   //   workAuth: String,
//   //   //   comments: String
//   //   // },
//   //   // documents: [Number] // document schema
//   // },
//   documents: [Number], // document schema
//   payments: { // requires tracking ?? - for history
//     type: [{
//       _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
//       payRate: {
//         effectiveDate: Date,
//         payType: { type: Number, enum: [1, 2] }, // PayType
//         payRatePerHour: Number,
//         percent: Number,
//         subPercent: Number // sub-division percentage
//       },
//       billRate: {
//         type: { type: Number, enum: [1, 2, 3, 4, 5] }, // BillRateType
//         rate: Number,
//       },
//       commission: {
//         type: { type: Number, enum: [1, 2] }, // CommissionType
//         value: Number,
//       },
//       annualPay: {
//         type: Number
//       },
//       vmsCharges: {
//         type: Number
//       },
//       poLink: {
//         type: [ String ] // file s3 key
//       },
//       poNum: {
//         type: String
//       },
//       comments: {
//         type: String
//       },
//       hasAgreement: {
//         type: { type: Boolean },
//         documents: [String] 
//       },
//       hasOffer: {
//         type: { type: Boolean },
//         documents: [String]
//       },
//       referral: {
//         type: [{
//           _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
//           vendorId: {
//             type: Number,
//           },
//           employeeId: {
//             type: Number,
//           },
//           margin: {
//             type: Number,
//           },
//           percentage: {
//             type: Number,
//           },
//           referralAmountType: {
//               type: Number,
//               enum: [1, 2]
//             },
//           referralAmount: {
//             type: Number
//           },
//         }],
//         default: []
//       },
//       added:{
//         on: { type: Date, default: Date.now, immutable: true },
//         by: { type: Number, required: true } // ref user schema
//       },
//       updated:{
//         on: { type: Date },
//         by: { type: Number } // ref user schema
//       }
//     }]
//   },
//   invoices: {
//     period: { type: String },
//     additionalInfo: { type: String },
//     cc: { type: [String] },
//     calcType: { type: Number, enum: [1, 2, 3] }, // From timesheets, default, etc.
//     frequency: { type: Number, enum: [1, 2, 3, 4, 5, 6] }, // Weekly, monthly, etc.
//     frequencyStartDay: { type: Number, enum: [1, 2, 3, 4, 5, 6, 7] }, // Monday - Sunday
//     frequencyStartDate: {
//       type: Date
//     },
//     invoiceDate: {
//       type: Date
//     },
//     includePONum: {
//       type: Boolean
//     },
//     isFunded: {
//       type: Boolean
//     },
//     billNNotify: {
//       POCName: String,
//       to: [String],
//       billingAddress: String,
//       cc: [String],
//       bcc: [String],
//       includeEmails: Boolean
//     },
//     qBIntegration: {
//       itemIncomeAcc: { type: String },
//       itemCategory: String,
//       subCustomer: String,
//       lineItem: String,
//       itemClass: String
//     },
//     documents: {
//       type: [Number]
//     },
//     discount: {
//       name: String,
//       type: { type: Number, enum: [1,2] }, // DiscountType
//       value: Number
//     },
//   },
//   apexDates: { // applies when timesheetcycle is 7(Apex calender)
//     type: [{
//       _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
//       from: Date,
//       to: Date
//     }]
//   },
//   timesheetDetails: {
//     submissionSettings: {
//       submitMethod: { type: Number, enum: [1,2] }, // TimesheetSubmitMethod
//       cycles: { type: Number, enum: [1, 2, 3, 4, 5, 6, 7] }, // TimesheetCycles
//       weekStartDay: { type: Number, enum: [1, 2, 3, 4, 5, 6, 7] }, // Weekdays
//       attachmentMandatory: Boolean,
//       startDate: Date,
//       submitPeriod: String,
//       format: { type: Number, enum: [1, 2] }, // TimesheetFormat
//       // geofencing: String
//     },
//     approvers: {
//       type: [{
//         _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
//         type: { type: Number, enum: [1, 2] }, // ApprovalType
//         id: Number // User schema
//       }],
//       // _id: false
//     },
//     payClassification: {
//       type: [{
//         _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
//         field: String,
//         description: String,
//         // billable: Boolean,
//         billRate: Number,
//         // payable: Boolean,
//         payRate: Number,
//         status: { type: Number, enum: [1,2]} // Active/Inactive
//       }],
//       // _id: false
//     },
//     // tasks: { // Archived 290525
//     //   enable: Boolean,
//     //   allowEmployeeAdd: Boolean,
//     //   mandatory: Boolean,
//     //   list: {
//     //     type: [{
//     //       _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
//     //       name: String,
//     //       billType: { type: Number, enum: [1, 2] }, // BillType
//     //       description: String
//     //     }],
//     //     // _id: false
//     //   }
//     // },
//     defaulterNotifiers: {
//       enable: Boolean,
//       emails: [EmailField]
//     },
//     // otherSettings: {
//     //   hoursPD: Number,
//     //   hoursInM: Number, // timesheet hours in month
//     //   hoursInWeeklyCycle: Number,
//     //   restrictHrSubConfig: {
//     //     billOnWeekends: { type: Number, enum: [1, 2, 3] }, // RHSCOptions
//     //     nonBillOnWeekends: { type: Number, enum: [1, 2, 3] }, // RHSCOptions
//     //     billOnHolidays: { type: Number, enum: [1, 2, 3] }, // RHSCOptions
//     //     nonBillOnHolidays: { type: Number, enum: [1, 2, 3] }, // RHSCOptions
//     //     SGDHoursPD: { type: Number, enum: [1, 2, 3] } // RHSCOptions
//     //   }
//     // }
//   },
//   addedBy: { // ref user schema
//     type: Number,
//     required: true
//   }
// },
// {
//   timestamps: { createdAt: 'addedOn' }
// });

// PlacementSchema.pre("save", async function (next) {
//     try {  
//         if (this.isNew) { 
//             await EmployeeModel.findOneAndUpdate({ uiid: this.employeeId }, { $addToSet: { placements: this.uiid } });
//             await ClientModel.findOneAndUpdate({ uiid: this.jobInfo.billClient }, { ...(this.jobInfo.status === 1 && {$addToSet: { placements: this.uiid }}), $inc: { jobCount: 1 } });
//             if (this.jobInfo.status === 1 && this.vendor.id) await VendorModel.findOneAndUpdate({ uiid: this.vendor.id }, { $addToSet: { consultants: this.uiid } });
//             // if (Array.isArray(this.payments)) { // // (Archived - using AG_REFFERAL - 280725)
//             //   for (const pay of this.payments) {
//             //     if (Array.isArray(pay.referral)) {
//             //       for (const ref of pay.referral) {
//             //         if (ref.vendorId) await VendorModel.findOneAndUpdate({ uiid: ref.vendorId }, { $addToSet: { linkPlacements: this.uiid } });
//             //       }
//             //     }
//             //   }
//             // }
//         };
//         next();
//     } catch (error) {
//         next(new Error('Placement Schema Pre-save error ::: ' + error));
//     }
// });

// PlacementSchema.pre("findOneAndUpdate", async function (next) {
//   try {
//     const updatePayload = getFieldFromUpdatePayload(this.getUpdate());
//     const docToUpdate = await this.model.findOne(this.getQuery());
//     const { uiid, jobInfo: { billClient }, vendor: { id } } = docToUpdate;
    
//     const updateData = (field, condition) => condition ? { $addToSet: { [field]: uiid } } : { $pull: { [field]: uiid } };

//     if (updatePayload['jobInfo.billClient'] !== billClient) await ClientModel.findOneAndUpdate({ uiid: billClient }, updateData('placements', false));
//     if(updatePayload['vendor.id'] !== id) await VendorModel.findOneAndUpdate({ uiid: id }, updateData('consultants', false));
//     if (updatePayload['jobInfo.status']) {
//       await ClientModel.findOneAndUpdate({ uiid: updatePayload['jobInfo.billClient'] }, updateData('placements', updatePayload['jobInfo.status'] === 1));
//       if (updatePayload['vendor.id']) await VendorModel.findOneAndUpdate({ uiid: updatePayload['vendor.id'] }, updateData('consultants', updatePayload['jobInfo.status'] === 1));
//     }
//       // if (updatePayload['payments']) { // // (Archived - using AG_REFFERAL - 280725)
//       //   const paymentsList = Array.isArray(updatePayload['payments']) ? updatePayload['payments'] : [updatePayload['payments']];
//       //   for (const pay of paymentsList) {
//       //     if (pay?.referral) {
//       //       for (const ref of pay.referral) {
//       //         if (ref.vendorId) await VendorModel.findOneAndUpdate({ uiid: ref.vendorId }, { $addToSet: { linkPlacements: uiid } }); // only adds to vendor, replaced vendor removal handled at frontend
//       //       }
//       //     }
//       //   }
//       // }
//       next();
//   } catch (error) {
//       next(new Error('Placement Schema Pre-findOneAndUpdate error ::: ' + error));
//   }
// });

// export const PlacementModel = model("Placement", PlacementSchema);