import { model, Schema } from "mongoose";

const TemplateSchema = new Schema({
    uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true
  },
    name: {
      type: String,
      required: [true, "Template name is required!"],
      unique: [true, "Template name already exists!"],
      index: true,
    },
    channel: {
      type: Number,
      enum: [1, 2, 3, 4], // email, sms, notification, documents, communication(whatsapp)
      required: [true, "Template channel is required!"],
      index: true,
    },
    entity: {
      type: Number,
      enum: [1, 2], // Client, Candidate
      index: true,
    },
    category: {
      type: Number,
      enum: [1, 2, 3, 4,5], // candidate, job , client, recruiter, hotlist,
      index: true,
    },
    subject: {
      type: String,
      default: "",
    },
    body: {
      type: String,
      required: [true, "Template body is required!"],
    },
    placeholders: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    attachments: {
      resume: Boolean,
    },
    addedBy: {
      type: Number,
    },
  },
  {
    timestamps: { createdAt: "addedOn", updatedAt: "modifiedOn" },
  }
);

export const TemplateModel = model("Template", TemplateSchema);
