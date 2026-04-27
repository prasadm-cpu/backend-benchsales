import { Schema, model } from "mongoose";

const recordSchema = new Schema(
  {
    first_name: {
      type: String,
      trim: true,
    },
    last_name: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
  },
  {
    _id: false,
  },
);

const hotlistSchema = new Schema(
  {
    uiid: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    visibility: {
      type: Number,
      enum: [1, 2, 3], // 1: All user, 2: My Team, 3: Only me
      default: 1,
    },
    addedBy: {
      type: Number,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    records: {
      type: [recordSchema],
      default: [],
    },
    addedOn: {
      type: Date,
      default: Date.now,
    },
    updatedOn: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: {
      createdAt: "addedOn",
      updatedAt: "updatedOn",
    },
  },
);

export const HotlistModel = model("Hotlist", hotlistSchema);
