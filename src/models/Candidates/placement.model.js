import { Schema, model } from "mongoose";

/**
 * Placement Schema
 * ---------------------------------------------------------------------------
 * Represents the final placement information of a candidate for a specific job.
 * Tracks employment type, joining details, and company/location metadata.
 */
const PlacementSchema = new Schema(
  {
    uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true,
    },
    jobId: {
      type: String,
      ref: "Job",
      required: true,
      index: true,
      trim: true,
    },

    companyId: {
      type: String,
      ref: "Company",
      required: true,
      index: true,
      trim: true,
    },

    candidateId: {
      type: Number,
      ref: "Candidate",
      required: true,
      index: true,
    },

    joiningDate: {
      type: Date,
      required: false,
    },

    employmentType: {
      type: Number,
      required: true,
      enum: [1, 2], // Example: 1=Full-time,  3=Part-time
    },

    workLocation: {
      type: String,
      required: true,
      trim: true,
    },
    payRate: {
      type: Number,
    },
    billRate: {
      type: Number,
    },
    addedBy: { type: Number },
    isPushedToWorkforce: { type: Boolean, default: false },
  },

  {
    timestamps: true,
    versionKey: false,
  },
);

// Explicit collection/model export
export const PlacementModel = model("Placement", PlacementSchema);
