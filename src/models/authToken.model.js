import mongoose from "mongoose";
import { model, Schema, Types } from "mongoose";

const authTokenSchema = new Schema(
  {


    uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },

    source: {
      type: String,
      required: true, // gmail, outlook, etc
      enum: ["gmail", "outlook"],
    },

    access_token: {
      type: String,
      required: true,
    },

    refresh_token: {
      type: String,
    },

    expiry_date: {
      type: Number, // token expiry timestamp (milliseconds)
      required: true,
    },

    displayName: {
      type: String,
      trim: true,
    },

    isAuthenticated: {
      type: Number,
      default: 1, // 1 = active, 2 = inactive
    },
  },
  {
    timestamps: true,
  },
);

// Prevent duplicate account tokens
authTokenSchema.index({ email: 1, source: 1 }, { unique: true });

// export default mongoose.model("AuthToken", authTokenSchema);
export const AuthTokenModel = model("AuthToken", authTokenSchema);
