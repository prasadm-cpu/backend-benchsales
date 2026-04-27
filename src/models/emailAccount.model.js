import { Schema, model } from "mongoose";
import { mongoose } from "mongoose";

const emailAccountSchema = new Schema(
  {
    uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true,
    },
    // 🔹 Reference to  authtokens
    authTokenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AuthToken",
      required: true,
      unique: true, //  one doc per email account
    },

    // 🔹 Provider (gmail / outlook)
    provider: {
      type: String,
      enum: ["gmail", "outlook"],
      required: true,
    },

    // 🔹 Email (for UI)
    email: {
      type: String,
      unique: true,
      required: true,
    },

    // 🔹 Display name (can be default/global)
    displayName: {
      type: String,
      required: true,
    },

    // 🔹 IMPORTANT: recruiters who can access this email
    accessIds: [
      {
        uiid:{
        type: Number, // since your uiid is number
        required: true,
      },
      isActive:{
        type: Number,
        default: 1, // 1 = active, 2 = inactive
      }
    }
    ],

    isActive: {
      type: Number,
      default: 1, // 1 = active, 2 = inactive
    },
  },
  {
    timestamps: true,
  },
);

//  Prevent duplicate recruiters inside array
emailAccountSchema.index({ authTokenId: 1, "accessIds.uiid": 1 }, { unique: true });
export const EmailAccountModel = model("EmailAccount", emailAccountSchema);
