import { model, Schema } from "mongoose";

const ReportSchema = new Schema(
    {
        uiid: { type: Number, index: true },
        reportName: { type: String, required: true, trim: true },
        reportId: {type: String, required: true, trim: true, unique: true},
        category: {type: Number, enum: [1, 2], required: true}, //ReportCategory
        type: {type: String, trim: true},
    },
    {timestamps: {createdAt: "addedOn", updatedAt:"modifiedOn"}}
);

export const ReportModel = model("Report", ReportSchema);