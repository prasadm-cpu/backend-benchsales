import { Schema, model } from "mongoose";

const SalaryProfileSchema = new Schema({
    uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true,
    },
    name: {
      type: String,
      required: true
    },
    status: {
      type: Number,
      enum: [1, 2], // Active or Inactive
      index: true
    },
    payCycle: {
      type: Number,
      enum: [1], // SalaryProfileCycle
      index: true
    },
    lastPayCycle: {
      type: Date,
    },
    payDay: {
      type: Date,
    },
    payableDaysConfig: {
      type: Number,
      enum: [1, 2, 3], // 1: All days payable, 2: Only working days, 3: Only working days and calendar holidays are payable
    },

    addedBy: { // ref user schema
    type: Number,
    required: true
    }
},
{
  timestamps: { createdAt: "addedOn", updatedAt: "updatedOn" },
}
);

export const SalaryProfileModel = model("SalaryProfile", SalaryProfileSchema);