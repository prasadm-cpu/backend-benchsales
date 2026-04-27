import { model, Schema } from "mongoose";

const candidatePlatformCredentialsSchema = new Schema(
  {
    userId: {
      type: String,
      required: true,
    },
    candidateId: {
      type: String,
      required: true,
    },
    uiid: {
      type: Number,
      required: true,
    },
    platform: {
      type: String,
      required: true,
      lowercase: true, 
      trim: true,
    },
    emailId: {
      type: String,
      required: true,
      lowercase: true, 
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
  },
  { timestamps: true },
);
candidatePlatformCredentialsSchema.index(
  { emailId: 1, platform: 1 },
  { unique: true }
);
candidatePlatformCredentialsSchema.pre("save", function (next) {
  if (this.isModified("platform")) {
    this.platform = this.platform.toLowerCase();
  }
  next();
});

export const CandidatePlatformCredentialModel = model(
  "CandidatePlatformCredential",
  candidatePlatformCredentialsSchema,
);
