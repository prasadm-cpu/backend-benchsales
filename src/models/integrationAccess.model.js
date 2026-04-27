import { model, Schema } from "mongoose";
import { services } from "../utils/dbRegistry.util.js";

const IntegrationAccessSchema = new Schema(
  {
    uiid: { type: Number, unique: true, sparse: true, index: true },
    integrationId: { type: Number, required: true, index: true }, // refer to IntegrationBs collection uiid
    userId: { type: Number, required: true, index: true }, // ref to User collection
    status: { type: Number, enum: [1, 2, 3], default: 1, index: true }, // 1 - active, 2 - inactive , 3-expired/old
    accessConfig: {
      type: Schema.Types.Mixed,
      required: true,
    },
    addedBy: { type: Number, required: true }, // ref to User collection
    modified: {
      by: { type: Number }, // ref user coll
      on: { type: Date, default: Date.now },
    },
  },
  { timestamps: { createdAt: "addedOn" } }
);
IntegrationAccessSchema.post("save", async function (doc, next) {
  try {
    const Integrationbs = services["Integrationbs"];
    const IntegrationAccess = services["Integrationaccess"];
    await Integrationbs.service.patch({ uiid: doc.integrationId }, { $addToSet: { accessIds: doc.uiid } }, {}, 12, "Integration");
    // const operations = [
    //   {
    //     updateMany: {filter: {integrationId: doc.integrationId,userId: doc.userId,uiid: { $ne: doc.uiid },status: { $ne: 3 },},update: { $set: { status: 3 } },}
    //   }
    // ];
    // await IntegrationAccess.service.bulkWrite({operations,errorSm: 13,field: "IntegrationAccess",});
    next();
  } catch (err) {
    next(err);
  }
});

export const IntegrationAccessModel = model("IntegrationAccess",IntegrationAccessSchema);