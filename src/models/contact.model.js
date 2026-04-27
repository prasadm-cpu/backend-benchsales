import { model, Schema } from "mongoose";
import { PhoneFormatSchema } from "./common.model.js";

const ContactSchema = new Schema(
  {
    uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true,
    },

    companyId: {
      type: String,
      required: true,
    },
    entityType: {
      type: String,
      required: true,
      enum: ["Client", "Vendor"], // note: entityType should match the schema names for dynamic ref to id
    },

    jobId: {
      type: String,
      required: false,
    },

    firstName: { type: String },
    lastName: { type: String },
    peopleId: { type: String },
    hasEmail: {
      type: Boolean,
      default: false,
    },

    email_lock: {
      type: Boolean,
      default: false,
    },
    phone: { type: PhoneFormatSchema },
    email: { type: String },
    designation: { type: String },
    location: { type: String },
    isInternallyVerified: { type: Boolean, default: false },
    isValidEmailVerified: { type: Boolean, default: false }
  },

  {
    timestamps: true,
    versionKey: false,
  }
);

export const ContactModel = model("Contact", ContactSchema);

// import { model, Schema } from "mongoose";
// import { PhoneFormatSchema } from "./common.model.js";

// const ContactSchema = new Schema(
//   {
//     uiid: {
//       type: Number,
//       unique: true,
//       sparse: true,
//       index: true,
//     },

//     companyId: {
//       type: String,
//       required: true,
//     },

//     jobId: {
//       type: String,
//       required: false,
//     },

//     contacts: [
//       {
//         firstName: { type: String },
//         lastName: { type: String },
//         peopleId: { type: String },
//         hasEmail: {
//           type: Boolean,
//           default: false,
//         },

//         email_lock: {
//           type: Boolean,
//           default: false,
//         },
//         phone: { type: PhoneFormatSchema },
//         email: { type: String },
//         designation: { type: String },
//         location: { type: String },
//       },
//     ],
//   },

//   {
//     timestamps: true,
//     versionKey: false,
//   }
// );

// export const ContactModel = model("Contact", ContactSchema);
