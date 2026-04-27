import { Schema, model, trusted } from "mongoose";

const versionSchema = new Schema(
  {
    uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true,
    },
    addedBy: { type: Number },
    candidateId: { type: Number, required: true },
    templateNo: { type: Number, required: true, min: 1 },
    summary: { type: String, required: false },

    experiences: [
      {
        jobTitle: String,
        employmentType: String,
        companyName: String,
        location: String,
        startDate: Date,
        endDate: Date,
        jobType: String,
        keyResponsibilities: String,
        skills: [String],
      },
    ],
     skills: {
      type: [String],
      default: [],
    },
    isLatest: { type: Boolean, default: true },
    notes: { type: String, required: false },
  },
  { timestamps: true, required: false }
);

versionSchema.index({ candidateId: 1, templateNo: 1 }, { unique: true });
export const candidateVersionModel = model("CandidateVersion", versionSchema);
