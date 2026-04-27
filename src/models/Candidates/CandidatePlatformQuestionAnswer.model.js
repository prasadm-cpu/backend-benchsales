import { Schema, model } from "mongoose";

const CandidatePlatformQuestionAnswerSchema = new Schema({
  key: {
    type: String,
    required: true,
    index: true
  },

  questions: [{
    type: String
  }],
  fieldType: {
    type: String,
    enum: [
      "text",
      "textarea",
      "number",
      "email",
      "phone",
      "radio",
      "checkbox",
      "select",
      "multiselect",
      "date",
      "file",
      "unknown"
    ],
    required: true
  },

  answers: [{
    value: Schema.Types.Mixed,
    label: String,
  }],

  options: [{
    value: String,
    label: String
  }],

  validation: {
    required: Boolean,
    min: Number,
    max: Number,
    pattern: String
  },

  context: {
    domain: String,
    formId: String,
    step: Number
  },

  confidence: {
    type: Number,
    default: 1
  },
  usageCount: {
    type: Number,
    default: 0
  },

  lastUsedAt: Date,

  version: {
    type: Number,
    default: 1
  }

}, {
  timestamps: true
});

CandidatePlatformQuestionAnswerSchema.index({ key: 1, "context.domain": 1 });
CandidatePlatformQuestionAnswerSchema.index({ questions: "text" });

export const CandidatePlatformQuestionAnswerModel = model("CandidatePlatformQuestionAnswer", CandidatePlatformQuestionAnswerSchema);