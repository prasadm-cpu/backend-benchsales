import { model, Schema } from "mongoose";
import { EmployeeModel } from "../employee.model.js";

const H1BSchema = new Schema({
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

    type: { // Basis of h1b 
        type: Number,
        enum: [1,2,3,4,5,6,7,8,9,10,11]
    },
    status: { // H1bStatus
        type: Number,
        enum: [1,2,3,4,5,6,7,8,9,10,11,12,13,14]
    },
    filedOn: {
        type: Date
    },
    receiptNum: {
        type: String
    },
    expiryDate: {
        type: Date
    },
    documents: {
        type: [ String ] // file s3 key
    },
    processType: {
        type: Number,
        enum: [1,2] // Premium/ Normal
    },
    lcas: { // LCA number
        type: Number // LCA uiid
    },
    priority: {
        type: Number,
        enum: [1,2,3] // H1bPriority
    },
    recordStatus: {
        type: Number,
        enum: [1,2,3] // Active/Inactive/Extension
    },
    comments: {
        type: String
    },

    addedBy: { // ref user schema
        type: Number,
        required: true
    }
},
{
    timestamps: { createdAt: 'addedOn' }
});

H1BSchema.pre("save", async function (next) {
  try {  
      if (this.isNew) {
        await EmployeeModel.findOneAndUpdate({ uiid: this.employeeId }, { $push: { ['immigrations.h1b']: this.uiid } });
      };
      next();
  } catch (error) {
      next(new Error('Immigration h1b Schema Pre-save error ::: ' + error));
  }
});

export const H1BModel = model('H1B', H1BSchema);