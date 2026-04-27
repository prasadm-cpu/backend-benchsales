import { model, Schema } from "mongoose";

const ContactEmailLogSchema = new Schema({
  contactId: {
    type: Schema.Types.ObjectId,
    ref: "Contact"
  },
  from: {
    type: String
  },
  to: {
    type: String
  },
  templateId: {
    type: Schema.Types.ObjectId,
    ref: "EmailTemplate"
  },
  status: {
    type: String
  },
  sentBy: {
    type: Schema.Types.ObjectId,
  },
},{
  timestamps: { createdAt: 'sentOn', updatedAt: 0 }
});

// ContactEmailLogSchema.index({ sentOn: 1 }, { expires: '365d'}) // requires clarification, TTL index for archiving old logs

export const ContactEmailLogModel = model("ContactEmailLog", ContactEmailLogSchema);
