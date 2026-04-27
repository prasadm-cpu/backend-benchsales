import { Schema, model } from "mongoose";

const SkillsSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: { createdAt: "addedOn", updatedAt: "updatedOn" },
  },
);

export const SkillsModel = model("Skills", SkillsSchema);
