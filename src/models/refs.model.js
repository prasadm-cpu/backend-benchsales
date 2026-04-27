// import { model, Schema } from "mongoose";

// const generateSchema = (schema, collection) => model(schema, new Schema({}, { strict: false }), collection);

// export const UserRefModel = generateSchema('UserRef', 'userrefs');

import { model, Schema } from "mongoose";

const UserRefSchema = new Schema(
  {
    uiid: {
      type: Number,
      required: true,
      unique: true, 
      index: true,
    },

    firstName: {
      type: String,
      trim: true,
    },

    lastName: {
      type: String,
      trim: true,
    },

    email: {
      primary: {
        type: String,
        required: true,
        index: true,
      },
      secondary: {
        type: String,
        default: null,
        sparse: true,
      },
    },

    mobile: {
      primary: {
        code: String,
        number: Number,
      },
      secondary: {
        code: String,
        number: Number,
      },
    },

    status: {
      type: Number,
      enum: [1, 2],
      default: 2,
    },

    role: {
      _id: String,
      uiid: Number,
      name: String,
      type: Number,
      module: Number,
    },

    designation: {
      type: String,
      trim: true,
    },

    addedBy: {
      type: Number,
      required: true,
    },

    reportTo: {
      type: Number,
    },

    level: {
      type: Number,
      enum: [1, 2, 3, 4, 5],
    },
  },
  {
    timestamps: { createdAt: "addedOn" },
  },
);

// Optional search index
UserRefSchema.index({ "email.primary": "text" });

export const UserRefModel = model("UserRef", UserRefSchema, "userrefs");
