//////////////////////////////// // // (Archived-220525) // // ///////////////////////////////////////////

// import { model, Schema } from "mongoose";
// import { EmployeeModel } from "../employee.model.js";

// const GreencardSchema = new Schema({
//     uiid: {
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

//     labor: {
//                 advertisements: { type: String },
//                 workAuth: { type: String },
//                 classification: { type: String },
//                 laborStatus: { type: Number, enum: [1,2,3,4,5] }, // LaborStatus
//                 state: { type: String },
//                 contact: { type: PhoneFormatSchema },
//                 email: EmailField,
//                 comments: { type: String },
//                 prevailWage: { type: Number },
//                 category: { type: String },
//                 recordStatus: { type: Number, enum: [1,2] }, // Active/Inactive
//                 jobDetails: {
//                     title: String,
//                     status: String,
//                     code: String,
//                     trackingNum: Number,
//                     description: String
//                 },
//                 documents: [ Number ] // document schema
//             },
            
//             i140: {
//                 recordStatus: { type: Number, enum: [1,2] }, // Active/Inactive
//                 processType: { type: String}, // Premium/ Normal
//                 i140: { type: Schema.Types.ObjectId }, // employee schema --> i94.i140 object_id
//                 labourDocNum: { type: String },
//                 comments: { type: String },
//                 receiptDate: { type: Date },
//                 approveDate: { type: Date },
//                 priorityDate: { type: Date }
//             },
            
//             i485: {
//                 recordStatus: { type: Number, enum: [1,2] }, // Active/Inactive
//                 receiptNum: { type: String },
//                 status: { type: String },
//                 issueDate: { type: Date },
//                 expiryDate: { type: Date },
//                 greenCardStatus: { type: String },
//                 documents: [ Number ]
//             },
            
//             status: { type: String },
//             appliedOn: { type: Date },
//             comments: { type: String },
//             // documents: { type: [Number] }, // doc schema    

//     addedBy: { // ref user schema
//         type: Number,
//         required: true
//     }
// },
// {
//     timestamps: { createdAt: 'addedOn' }
// });

// GreencardSchema.pre("save", async function (next) {
//   try {  
//       if (this.isNew) {
        // await EmployeeModel.findOneAndUpdate({ uiid: this.employeeId }, { $push: { ['immigrations.greencard']: this.uiid } });
//       };
//       next();
//   } catch (error) {
//      next(new Error('Immigration Greencard Schema Pre-save error ::: ' + error));
//   }
// });

// export const GreencardModel = model('Greencard', GreencardSchema);