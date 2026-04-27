import { Schema, model, trusted } from "mongoose";

const companySchema = new Schema(
  {
    companyId: {
      type: String,
      required: true,
    },
    uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true,
    },
    companyName: {
      type: String,
      required: true,
    },
    companyProfileDiceUrl: {
      type: String,
      default: "",
    },
    companyWebsiteUrl: {
      type: String,
      default: "",
    },
    addedOn: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false, // you already have addedOn manually
  }
);

companySchema.index({
  coordinates: "2dsphere",
});
export const CompanyModal = model("Company", companySchema);
