
//////////////////////////////// // // (Deprecated-220525) // // ///////////////////////////////////////////


// import { Schema, model } from "mongoose";
// import { EmployeeModel } from "./employee.model.js";

// const WorkAuthSchema = new Schema({
//     uiid : {
//         type: Number,
//         unique: true,
//         sparse: true,
//         index: true
//     },
//     employeeId: {
//         type: Number,
//         required: true,
//         index: true
//     },
//     country: {
//         type: String,
//     },
//     documentType: {
//         type: String,
//         // enum: [1,2,3,4,5,6,7,8,9,10,11] // WADocType
//     },
//     ead: {
//         type: Boolean
//     },
//     h1b: {
//         _id: false,
//         type: {
//             record: { type: String },
//             status: { type: Number, enum: [1,2,3,4,5,6,7,8,9,10] } // H1BStatus
//         }
//     },
//     documentNum: {
//         type: Number
//     },
//     documentStatus: {
//         type: Number,
//         enum: [1,2,3] // WADocStatus
//     },
//     issueDate: {
//         type: Date
//     },
//     validFrom: {
//         type: Date
//     },
//     expiryDate: {
//         type: Date
//     },
//     aNum: {
//         type: Number
//     },
//     comments:{
//         type: String
//     },
//     currentlyActive: {
//         type: Boolean
//     },
//     documents: {
//         type: [Number],
//         _id: false
//     },
// },
// {
//     timestamps: { createdAt: "addedOn" }
// }
// );

// WorkAuthSchema.pre("save", async function (next) {
//     try {   
//         if (this.isNew) {
//             await EmployeeModel.findOneAndUpdate({ uiid: this.employeeId }, { $push: { workAuth: this.uiid } });
//         };
//         next();
//     } catch (error) {
//         throw new Error('WorkAuth Schema Pre-save error ::: ' + error);
//     }
// });

// export const WorkAuthModel = model('WorkAuth', WorkAuthSchema);