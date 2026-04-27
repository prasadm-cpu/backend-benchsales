import { createServer } from "http";
import express from "express";
import cors from "cors";
import path from "path";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { corsOrigin, nodeEnv, port } from "./src/configs/env.config.js";
import apiRouter from "./src/routes/apiRoute.js";
import { initializer } from "./src/services/socket.service.js";
import logger from "./src/utils/logger.util.js";
import multer from "multer";

const app = express();

export const corsOptions = {
  origin: corsOrigin,
  methods: ["GET", "POST", "PATCH", "DELETE", "PUT", "OPTIONS"],
  allowedHeaders: [
    "Origin",
    "X-Requested-With",
    "Content-Type",
    "Accept",
    "Authorization",
    "Set-Cookies",
    "X-Device-Type",
    "X-User-Uiid",
    "X-User-IP",
  ],
  exposedHeaders: ["Content-Disposition"],
  credentials: true,
};

const httpServer = createServer(app);
initializer(httpServer);

app.use(cors(corsOptions));
app.use(morgan("dev"));
app.use("/public", express.static(path.join(process.cwd(), "./public"))); // later, add correct static files route
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(express.json({ limit: "50mb" }));
app.use(cookieParser());
const upload = multer();
//app.use(upload.none()); // Parse multipart/form-data (no files, only fields)

app.get(`/${nodeEnv}/test`, (_, res) => {
  res.send(`Working ${nodeEnv}`);
});

app.use(
  `/${nodeEnv}`,
  (_, res, next) => {
    let response = res.json;
    res.json = function (body) {
      const { sm, data, ...rest } = body;
      if (data && Array.isArray(data))
        body = {
          sm,
          total: (data?.[0]?.data && data[0]?.data.length) ?? data.length,
          data,
          ...rest,
        }; // data[0].data.length when response is a faceted one
      return response.call(this, body);
    };
    next();
  },
  apiRouter,
);

app.use((err, req, res, next) => {
  console.log("🔥 Incoming request:", req.method, req.url);
  res.on("finish", () => {
    logger.error("Unhandled Error ::: ", {
      url: req.originalUrl,
      method: req.method,
      body: req.body,
      stack: err.stack,
    });
  });
  next();
});

const server = httpServer.listen(port, () => {
  console.log(`App is running on ON PORT 'http://localhost:${port}'`);
});

export default server;
