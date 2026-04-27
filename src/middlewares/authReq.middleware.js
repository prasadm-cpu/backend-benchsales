import JWT from "jsonwebtoken";
import {
  corsOrigin,
  env,
  orgSecret,
  tokenSecret,
  s2sSecret,
} from "../configs/env.config.js";
import {
  AsyncWrapper,
  ResponseHandler,
} from "../utils/wrappers/responseWrapper.util.js";
import { computeSignature } from "../utils/common.js";
import { chekUserSession } from "../utils/userSessions.js";

export const AuthenticateReq = AsyncWrapper(async (req, res, next) => {
  const userAgent = req.headers["user-agent"];
  const bypassRoutes = [
    `/apollo/auth`,
    `/apollo/callback`,
    `/server-logs`,
  ].some((path) => req.path === path); // keep only for dev or prod - will check later
  const deviceType = req.headers["x-device-type"];
  const userUiid = req.headers["x-user-uiid"];
  const [signature, timestamp] = [
    req.headers["x-signature"],
    req.headers["x-timestamp"],
  ];
  // const client =  req.headers['x-client'];   // for multiple-server communication
  const expSignature = signature
    ? computeSignature({
        body: req.body,
        secret: s2sSecret,
        method: req.method,
        endpoint: req.path,
        timestamp,
      })
    : null;
  const invalidReq =
    // (env.production && !req.headers.origin && !bypassRoutes) ||
    // (!env.production &&
    //   !req.headers.origin &&
    //   !userAgent?.includes("PostmanRuntime") &&
    //   !bypassRoutes) ||
    (!env.production &&
      !req.headers.origin &&
      !userAgent?.includes("PostmanRuntime") &&
      !userAgent?.includes("Electron") &&
      !userAgent?.includes("axios") &&
      !userAgent?.includes("node") &&
      !userAgent?.includes("curl") &&
      !bypassRoutes) ||
    (req.headers.origin && !corsOrigin.includes(req.headers.origin));

  // if (
  //   (!!signature && signature !== expSignature) ||
  //   (!!!signature && invalidReq)
  // )
  //   ResponseHandler.error(7, 403, undefined, "Forbidden Access!");

  if (!signature) {
    const userToken = req.cookies?.token;
    if (!userToken)
      ResponseHandler.error(5, 401, undefined, "Token not found!");
    const payload = JWT.verify(userToken, tokenSecret);

    if (payload.organizationId !== orgSecret)
      ResponseHandler.error(7, 401, undefined, "User not authorized!");
    req.user = payload;

    const sessionResult = await chekUserSession({userId: userUiid,deviceType,sessionToken: req.cookies?.token});
    if (sessionResult?.status === "INVALID") {
      ResponseHandler.error(5, 401, 'User session invalid or expired!', req.user)
    }
  }
  next();
});

export const authorizeRoles = (...roles) => {
  return AsyncWrapper(async (req, res, next) => {
    try {
      if (!roles.includes(req.user.role))
        ResponseHandler.error(26, 403, "User not authorized!", req.user.role);
      await next();
    } catch (error) {
      res.status(error.statusCode || 500).json(
        Object.hasOwn(error, "sm")
          ? error
          : {
              sm: 6,
              statusCode: error.statusCode || 500,
              error: error.message,
            },
      );
    }
  });
};
