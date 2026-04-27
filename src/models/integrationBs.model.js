import { model, Schema } from "mongoose";

const IntegrationBsSchema = new Schema(
  {
    uiid: { type: Number, unique: true, index: true },
    name: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    bearerToken: {
      type: String,
      trim: true,
    },
    authId: { type: Number, index: true },
    category: {
      type: Number,
      enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      required: true,
      index: true,
    },
    type: {
      type: Number,
      enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      required: true,
      index: true,
    },
    status: {
      type: Number,
      enum: [1, 2],
      default: 1,
      index: true,
    },
    accessIds: {
      type: [Number],
      default: [],
    },
    addedBy: { type: Number, required: true },
    modified: {
      by: { type: Number },
      on: { type: Date, default: Date.now },
    },
  },
  { timestamps: { createdAt: "addedOn" }, strict: false },
);
IntegrationBsSchema.index({ type: 1, name: 1, category: 1 }, { unique: true });

export const IntegrationBsModel = model("IntegrationBs", IntegrationBsSchema);
