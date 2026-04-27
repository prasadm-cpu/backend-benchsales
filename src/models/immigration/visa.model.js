import { model, Schema } from "mongoose";
import { EmployeeModel } from "../employee.model.js";

const VisaSchema = new Schema({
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

    country: {
        type: String
    },
    type: { 
        type: Number,
        enum: [1,2] // VisaType
    },
    visaStatus: {
        type: String
    },
    consularLocation: {
        type: String
    },
    ds160Num: {
        type: String
    },
    interviewDate: {
        type: String
    },
    petitioner: {
        type: String
    },
    receiptNum: {
        type: String
    },
    petitionEndOn: {
        type: Date
    },
    status: {
        type: Number,
        enum: [1,2]
    }, // Active, Inactive
    approvalDetails: {
        issueDate: Date,
        expiryDate: Date,
        attachments: [Number] // doc schema
    },

    addedBy: { // ref user schema
        type: Number,
        required: true
    }
},
{
    timestamps: { createdAt: 'addedOn' }
});

VisaSchema.pre("save", async function (next) {
  try {  
      if (this.isNew) {
        await EmployeeModel.findOneAndUpdate({ uiid: this.employeeId }, { $push: { ['immigrations.visa']: this.uiid } });
      };
      next();
  } catch (error) {
      next(new Error('Immigration visa Schema Pre-save error ::: ' + error));
  }
});

export const VisaModel = model('Visa', VisaSchema);