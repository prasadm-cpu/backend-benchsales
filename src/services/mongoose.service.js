import mongoose from "mongoose";
import {
  ResponseError,
  ResponseHandler,
} from "../utils/wrappers/responseWrapper.util.js";

class MongooseService {
  constructor(model) {
    if (!model) ResponseHandler.error(8, 500, "Model is required");
    this.model = model;
  }

  async execute(operation) {
    try {
      return await operation();
    } catch (error) {
      if (
        error instanceof ResponseError ||
        error.name === "CastError" ||
        error.name === "ValidationError" ||
        error.name === "MongooseError" ||
        error.name === "TypeError" ||
        error.name === "ObjectParameterError" ||
        error.name === "MulterError" ||
        error.name === "AxiosError"
      ) {
        throw error;
      } else {
        console.log("service layer error ::: ", error);
        ResponseHandler.error(6, 500, error);
      }
    }
  }

  create(
    payload,
    options = {},
    validatePayload = false,
    errorSm = 10,
    field = "Record"
  ) {
    if (validatePayload) ResponseHandler.error(21, 400);
    console.log(validatePayload, "HERE IS PAYLOAD");
    return this.execute(async () => {
      const newDoc = await this.model.create(payload, options);
      if (!newDoc) ResponseHandler.error(errorSm, 500, field);
      return newDoc;
    });
  }

  bulkCreate(
    payloadArray,
    options = {},
    validatePayload = false,
    errorSm = 10,
    field = "Record"
  ) {
    if (validatePayload) ResponseHandler.error(21, 400);
    return this.execute(async () => {
      const newDocs = await this.model.insertMany(payloadArray, options);
      if (!newDocs) ResponseHandler.error(errorSm, 500, field);
      return newDocs;
    });
  }

  patch(query, updateData, options = {}, errorSm = 11, field = "Record") {
    if (!updateData) ResponseHandler.error(21, 400);
    console.dir({ updateData }, { depth: null });

    return this.execute(async () => {
      const updatedDoc = await this.model.findOneAndUpdate(query, updateData, {
        new: true,
        runValidators: true,
        ...options,
      });
      if (!updatedDoc) return ResponseHandler.error(errorSm, 404, field);
      return updatedDoc;
    });
  }

  patchAll(query, updateData, options = {}, errorSm = 8, field = "Record(s)") {
    if (!updateData) ResponseHandler.error(21, 400);
    console.dir({ log: "updateMany", updateData }, { depth: null });

    return this.execute(async () => {
      const updatedDoc = await this.model.updateMany(
        query,
        updateData,
        options
      );
      if (!updatedDoc.acknowledged || updatedDoc.matchedCount === 0)
        return ResponseHandler.error(errorSm, 404, field);
      return updatedDoc;
    });
  }

  bulkWrite(
    uiid,
    operations,
    options = {},
    callback = null,
    errorSm = 11,
    field = "Record"
  ) {
    if (!operations) ResponseHandler.error(21, 400);
    // operations - insertOne, updateOne, updateMany, deleteOne, deleteMany, replaceOne

    console.dir({ log: "bulk-update", operations }, { depth: null });
    return this.execute(async () => {
      const writeDoc = await this.model.bulkWrite(
        operations,
        options,
        callback
      );
      if (!writeDoc) return ResponseHandler.error(errorSm, 404, field);
      if (uiid) {
        const updatedDoc = await this.findOne({ uiid });
        if (!updatedDoc) return ResponseHandler.error(errorSm, 404, field);
        return updatedDoc;
      } else {
        return writeDoc;
      }
    });
  }

  findAll(
    filter = {},
    options = {},
    validatePayload = false,
    populate = null,
    errorSm = 6,
    field = "",
    skipException = false
  ) {
    const { limit = 25, skip = 0, sort = {}, select = "" } = options;
    if (validatePayload) ResponseHandler.error(21, 400);
  
    return this.execute(async () => {
      const docs = await this.model
        .find(filter)
        .limit(limit)
        .skip(skip)
        .sort(sort)
        .select(select)
        .populate(populate);
      if (!skipException && !docs)
        ResponseHandler.error(errorSm, 404, "No Documents Found!");
      if (!skipException && docs.length === 0)
        ResponseHandler.error(22, 404, null, field);
      return docs;
    });
  }

  findOne(
    filter = {},
    project = null,
    options = {},
    validatePayload = false,
    populate = null,
    errorSm = 6,
    field = "No Document Found!",
    skipException = false
  ) {
    if (validatePayload) ResponseHandler.error(21, 400);
    return this.execute(async () => {
      const newDoc = await this.model
        .findOne(filter, project, options)
        .populate(populate);
      if (!skipException && !newDoc) ResponseHandler.error(errorSm, 404, field);
      if (!skipException && newDoc.length === 0)
        ResponseHandler.error(22, 404, null, field);
      return newDoc;
    });
  }

  aggregate(
    pipeline = [],
    validatePayload = false,
    errorSm = 6,
    field = "No Documents Found!",
    skipException = false
  ) {
    if (validatePayload) ResponseHandler.error(21, 400);

    // ADD THIS CHECK
    if (!Array.isArray(pipeline)) { 
      console.error("Invalid pipeline format:", pipeline);
      ResponseHandler.error(21, 400, "Pipeline must be an array");
    }

    return this.execute(async () => {
      const mixedDocs = await this.model.aggregate(pipeline);
      if (!skipException && !mixedDocs)
        ResponseHandler.error(errorSm, 404, "No Documents Found!");
      if (!skipException && mixedDocs.length === 0)
        ResponseHandler.error(22, 404, "End of list!", field);
      return mixedDocs;
    });
  }

  findById(
    id,
    filter,
    options = {},
    validatePayload = false,
    populate = null,
    errorSm = 6,
    field = "Record"
  ) {
    if (!mongoose.Types.ObjectId.isValid(id))
      ResponseHandler.error(24, 406, null, "Id");
    if (validatePayload) ResponseHandler.error(21, 400);
    return this.execute(async () => {
      const docById = await this.model
        .findById(id, filter, options)
        .populate(populate);
      if (!docById)
        ResponseHandler.error(errorSm, 404, "No Document Found!", field);
      return docById;
    });
  }

  updateById(
    id,
    payload,
    options,
    validatePayload = false,
    errorSm = 30,
    field = "Record"
  ) {
    if (!mongoose.Types.ObjectId.isValid(id))
      ResponseHandler.error(24, 406, null, "Id");
    if (validatePayload) ResponseHandler.error(21, 400);
    return this.execute(async () => {
      const updatedDoc = await this.model.findByIdAndUpdate(id, payload, {
        ...options,
        new: true,
      });
      if (!updatedDoc) ResponseHandler.error(errorSm, 404, null, field);
      return updatedDoc;
    });
  }

  delete(filter, options, errorSm = 27, field = "Record") {
    if (filter.uiid && typeof filter.uiid !== "number")
      ResponseHandler.error(24, 406, null, "uiid");
    return this.execute(async () => {
      const deletedDoc = await this.model.findOneAndDelete(filter, options);
      if (!deletedDoc) ResponseHandler.error(errorSm, 404, null, field);
      return deletedDoc;
    });
  }

  deleteById(id, errorSm = 27, field = "Record") {
    if (!mongoose.Types.ObjectId.isValid(id))
      ResponseHandler.error(24, 406, null, "Id");
    return this.execute(async () => {
      const deletedDoc = await this.model.findByIdAndDelete(id);
      if (!deletedDoc) ResponseHandler.error(errorSm, 404, null, field);
      return deletedDoc._id;
    });
  }

  count(filter = {}, errorSm = 27, field = "Record") {
    return this.execute(async () => {
      const DocsCount = await this.model.countDocuments(filter);
      return DocsCount;
    });
  }
}

export default MongooseService;
