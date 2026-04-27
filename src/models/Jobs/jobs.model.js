import { Schema, model, Types } from "mongoose";

const JobSchema = new Schema(
  {
    jobId: {
      type: String,
      required: true,
      unique: true,
    },
    uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true,
    },

    companyId: {
      type: String,
      required: true,
    },

    jobTitle: {
      type: String,
      required: true,
      trim: true,
    },

    jobDescription: {
      type: String,
      default: "",
      trim: true,
    },

    jobSummaryBrief: {
      type: String,
      default: "",
    },

    jobPageUrl: {
      type: String,
      default: "",
    },

    jobLocation: {
      type: String,
      default: "Remote",
    },

    source: {
      type: String,
      default: "",
    },

    reposted: {
      type: Boolean,
      default: false,
    },

    repostedOn: {
      type: Date,
      default: "",
    },

    postedOn: {
      type: String,
      default: "",
    },
    dateTime: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ["Call", "Interview", "Placed"],
    },
    statusDate: {
      type: Date,
      default: Date.now,
    },
    industry: {
      type: [String],
      default: [],
    },

    addedOn: {
      type: Date,
      default: Date.now,
    },
    skills: {
      type: [String],
      default: [],
    },
    viewedBy: {
      type: [String],
      default: [],
    },
    candidateUiid: {
      type: Number,
      default: null,
    },
  },

  {
    timestamps: {
      createdAt: "addedOn",
      updatedAt: "modifiedOn",
    },
  },
  {
    timestamps: { createdAt: "addedOn", updatedAt: "modifiedOn" },
  },
);

export const JobModel = model("Job", JobSchema);
