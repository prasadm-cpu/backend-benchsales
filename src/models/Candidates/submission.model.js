import { Schema, model } from "mongoose";

const SubmissionSchema = new Schema(
  {
    jobId: {
      type: String,
      ref: "Job",
      required: true,
      index: true,
    },

    companyId: {
      type: String,
      ref: "Company",
      required: true,
      index: true,
    },

    candidateId: {
      type: Number,
      ref: "Candidate",
      required: true,
      index: true,
    },
    poc: {
      type: String,
      ref: "Contact",
      required: false,
    },

    billRate: {
      type: Number,
      required: true,
      min: 0,
    },

    payRate: {
      type: Number,
      required: true,
      min: 0,
    },

    submissionDate: {
      type: Date,
      default: Date.now,
    },
    addedBy: { type: Number },
  },
  {
    timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" },
  },
);
SubmissionSchema.virtual("Interview", {
  ref: "Interview",
  localField: "candidateId",
  foreignField: "candidateId",
   justOne: false
  // justOne: true
});

SubmissionSchema.set("toObject", { virtuals: true });
SubmissionSchema.set("toJSON", { virtuals: true });

export const SubmissionModel = model("Submission", SubmissionSchema);
