import mongoose from "mongoose";
import { mongoUrl } from "./env.config.js";

const mongoConnect = async () => {
    try {
      const resp = await mongoose.connect(mongoUrl);
      console.log(`\nMongoDB Connected!! DB HOST: ${resp.connection.host}`);
      return resp;
    } catch (err) {
      console.log("Connection issue", err);
    }
  };

const mongoClose = async () => {
    try {
      const resp = await mongoose.connection.close();
      console.log("MongoDB connection closed!");
      return resp;
    } catch (err) {
      console.error("Error closing MongoDB connection:", err);
    }
}

export { mongoConnect, mongoClose };
