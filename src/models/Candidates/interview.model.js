import { Schema, model } from "mongoose";

/**
 * Interview Schema
 * Stores interview rounds and related metadata for a candidate.
 */
const InterviewSchema = new Schema(
  {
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
  addedBy: { type: Number },


    interviewDetails: [
      {
        interviewType: { type: Number },
        interviewDateTime: { type: Date, required: true },
        interviewStatus: { type: Number, required: true },
        interviewRound: { type: Number, required: true, min: 1 },
      },
    ],
  },
  {
    timestamps: {
      createdAt: "createdAt",
      updatedAt: "updatedAt",
    },
  }
);

/* -----------------------------
    Adding Virtual Populate Here
----------------------------- */
InterviewSchema.virtual("submissionData", {
  ref: "Submission",
  localField: "jobId",
  foreignField: "jobId",
  justOne: true,
  match: (doc) => ({ candidateId: doc.candidateId }),
});

// InterviewSchema.virtual("placementData", {
//   ref: "Placement",
//   localField: "jobId",
//   foreignField: "jobId",



//   //  localField: ["jobId", "candidateId"],
//   // foreignField: ["jobId", "candidateId"],
//   justOne: true,
// }); 



InterviewSchema.virtual("placementData", {
  ref: "Placement",
  localField: "jobId",
  foreignField: "jobId",
  justOne: true,
  match: function () {
    return { candidateId: this.candidateId };
  }
});


// Enable virtuals in JSON / Object output
InterviewSchema.set("toJSON", { virtuals: true });
InterviewSchema.set("toObject", { virtuals: true });

export const InterviewModel = model("Interview", InterviewSchema);
