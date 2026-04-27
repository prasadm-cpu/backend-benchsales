//// this file handles controllers for all non-schema based mongoDB collections & third-party integrations ////
import crypto from "crypto";
import mongoose from "mongoose";
import { join } from "path";
import { existsSync, createReadStream } from "fs";
import { google } from "googleapis";
import axios from "axios";

import {
  AsyncWrapper,
  ResponseHandler,
} from "../utils/wrappers/responseWrapper.util.js";
import { buildFilters, parseProjection } from "../utils/db.util.js";
import {
  getQBAuthUri,
  processQBReq,
  handleQBAuthToken,
} from "../services/qb.service.js";
import { getQBObjByTarget, buildQBQuery } from "../utils/qb.util.js";
import { qbConfig } from "../configs/quickbooks/index.js";
import { syncEntityToQB } from "../helpers/qb.helper.js";
import { triggerActions } from "../helpers/index.js";
import { qbCreds } from "../configs/env.config.js";
import { services, taskServices } from "../utils/dbRegistry.util.js";
import CollectionService from "../services/collection.service.js";
import { processAIPrompt } from "../services/openai.service.js";
import { FlexCollectionConfig } from "../configs/mappings.config.js";
import { getIntegration } from "../services/integrations/index.js";
import { apolloConfig } from "../configs/apollo/index.js";
import {
  runTransactions,
  runCounterTransactionWithRetry,
} from "../utils/wrappers/transactionWrapper.util.js";
import { addUserSession } from "../utils/userSessions.js";
import { processAIDraft } from "../services/openAiDraft.service.js";
import { getOutlookMail } from "../utils/Mail/outlook.js";
import { ReplyOutlook } from "../utils/Mail/ReplyOutlook.js";
import { getGmailMail } from "../utils/Mail/gmail.js";
import { ReplyGmail } from "../utils/Mail/ReplyGmail.js";
import { downloadGmailAttachment } from "../utils/Mail/DownloadGmailAttachments.js";
import { downloadOutlookAttachment } from "../utils/Mail/DownloadOutlookAttachments.js";
//import UserRefs from "../utils/userref.utils.js";
const flexConfig = {
  dropdown: {
    coll: "dropdowns",
    filters: (clientFilter, limit, skip) =>
      buildFilters({ clientFilter, collection: "Dropdown_all", limit, skip }),
  },
  integration: {
    coll: "authtokens",
    filters: (clientFilter) => buildFilters({ clientFilter }),
  },
};

export const handleFlexGet = AsyncWrapper(async (req, res) => {
  const {
    path,
    params: { source, entity, action },
    query: {
      fil,
      lim: limit = 10,
      pg: page = 1,
      ret: retrieve = "",
      id: docId = null,
      state = null,
      file,
      type = "",
      code = null,
      coll = "", // for search
    },
    url,
  } = req;
  const basePath = path.split("/")?.[1];
  let skip = (parseInt(page) - 1) * parseInt(limit);

  switch (basePath) {
    case ["dropdown", "integration"].find((path) => path === basePath): {
      let filters = fil
        ? { source: { type: "NONE", value: source }, ...JSON.parse(fil) }
        : { source: { type: "NONE", value: source } }; // for postman, it auto stringyfies filters

      const collectionData = flexConfig[basePath];
      let cleanedFilter =
        collectionData.filters(filters, parseInt(limit), skip) || {};

      const flexCollection = mongoose.connection.collection(
        collectionData.coll,
      );
      const result = await flexCollection
        .find(cleanedFilter)
        .sort({ addedOn: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .project(parseProjection(retrieve))
        .toArray();

      if (!result)
        ResponseHandler.error(
          10,
          404,
          `${source} collection data insertion error!!!`,
        );
      if (result.length === 0) ResponseHandler.error(22, 204, null, source);
      return res.status(200).json(ResponseHandler.success(1, result));
    }
    case "server-logs": {
      if (type && !["errors", "warnings"].includes(type))
        ResponseHandler.error(10, 404, `${type} - Invalid log type!!!`);
      const filepath = join(process.cwd(), "logs", type, `${file}.log`);
      if (!existsSync(filepath))
        ResponseHandler.error(8, 500, `${file} file doesn't exist!!!`);

      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Transfer-Encoding", "chunked");
      const fileStream = createReadStream(filepath, { encoding: "utf-8" });
      return fileStream.pipe(res);
    }
    case "apollo": {
      const integration = await getIntegration(basePath); // temporary
      switch (entity) {
        case "auth": {
          const uri = integration.getAuthUri(state);
          return res.redirect(uri);
        }

        case "callback": {
          if (!url) ResponseHandler.error(21, 404, "req url is not provided!!");
          const session = await integration.handleAuthToken(
            { url, code },
            state,
          );
          let query = Buffer.from(
            JSON.stringify({
              sm: 1,
              message: `${basePath} has connected successfully! You can now proceed with implementing the frontend logic, such as defining what should happen next.`,
            }),
          ).toString("base64");
          return res.redirect(
            `${await integration.credentials.callbackRedirect}?state=${query}`,
          );
        }

        case Object.keys(qbConfig).find((list) => list === entity): {
          let qbQuery = docId
            ? null
            : buildQBQuery(entity, fil ? JSON.parse(fil) : null, retrieve);
          const response = await processQBReq(entity, "GET", qbQuery, {
            docId,
            limit,
            page,
          });
          if (response.length === 0)
            ResponseHandler.error(22, 204, null, entity);
          if (response.error)
            ResponseHandler.error(
              10,
              500,
              `Failed to get QB data! ::: ${response.error}`,
            );
          return res.status(200).json(ResponseHandler.success(1, response));
        }

        default:
          ResponseHandler.error(8, 500);
      }
    }
    case "userrefs": {
      switch (action) {
        case "getAll": {
          const flexCollection = mongoose.connection.collection("userrefs");

          let filters = fil ? JSON.parse(fil) : {};
          let cleanedFilter = buildFilters({
            clientFilter: filters,
            collection: "UserRef",
            limit: parseInt(limit),
            skip,
            select: retrieve,
          });
          let docs;

          // Check if buildFilters returned an aggregation
          if (cleanedFilter?.type === "AGGREGATE") {
            console.log("Using aggregation pipeline");

            // Run aggregation
            docs = await flexCollection
              .aggregate(cleanedFilter.pipeline)
              .toArray();
          } else {
            console.log("Using regular find");

            // Build projection for regular find
            let projection = {};
            if (retrieve) {
              retrieve.split(" ").forEach((f) => {
                if (f.trim()) projection[f.trim()] = 1;
              });
            }

            // Regular find query
            docs = await flexCollection
              .find(cleanedFilter, { projection })
              .limit(parseInt(limit))
              .skip(parseInt(skip))
              .toArray();
          }

          if (!docs || docs.length === 0) {
            return ResponseHandler.error(22, 404, "No Documents Found!");
          }

          // Only add counts for non-aggregation queries (existing functionality)
          if (cleanedFilter?.type !== "AGGREGATE") {
            const uiids = docs.map((d) => d.uiid);

            async function getCounts(collectionName) {
              const col = mongoose.connection.collection(collectionName);
              const counts = await col
                .aggregate([
                  {
                    $match: {
                      addedBy: { $in: uiids },
                    },
                  },
                  {
                    $group: {
                      _id: "$addedBy",
                      count: { $sum: 1 },
                    },
                  },
                ])
                .toArray();

              return counts.reduce((acc, c) => {
                // c._id will be an array, so take first element
                const key = Array.isArray(c._id) ? c._id[0] : c._id;
                acc[key] = c.count;
                return acc;
              }, {});
            }

            const submissionCountMap = await getCounts("submissions");
            const interviewCountMap = await getCounts("interviews");
            const placementCountMap = await getCounts("placements");

            docs.forEach((d) => {
              d.submissionsCount = submissionCountMap[d.uiid] || 0;
              d.interviewsCount = interviewCountMap[d.uiid] || 0;
              d.placementsCount = placementCountMap[d.uiid] || 0;
            });
          }

          return res.status(200).json(ResponseHandler.success(1, docs));
        }

        case "count": {
          const flexCollection = mongoose.connection.collection("userrefs");
          let filters = fil ? JSON.parse(fil) : {};

          let cleanedFilter = buildFilters({
            clientFilter: filters,
            collection: "UserRef",
          });

          let total;

          if (cleanedFilter?.type === "AGGREGATE") {
            const result = await flexCollection
              .aggregate([...cleanedFilter.pipeline, { $count: "total" }])
              .toArray();

            total = result[0]?.total || 0;
          } else {
            total = await flexCollection.countDocuments(cleanedFilter);
          }

          return res.status(200).json(ResponseHandler.success(1, total));
        }

        // implemented to get desktop app user config, can be changed if needed, keeping the logic undisturbed
        case "getById": {
          const uiid = parseInt(req.query.uiid) || undefined;
          if (!uiid) {
            return ResponseHandler.error(400, 400, "`uiid` is required!");
          }

          const flexCollection = mongoose.connection.collection("userrefs");

          const doc = await flexCollection.findOne({ uiid });

          if (!doc) {
            return ResponseHandler.error(22, 404, "Document Not Found!");
          }
          return res.status(200).json(ResponseHandler.success(1, doc));
        }
      }
    }
    case "search": {
      let filters = fil ? JSON.parse(fil) : {};
      let cleanedFilter = buildFilters({
        clientFilter: filters,
        collection: coll,
        limit: parseInt(limit),
        skip,
        select: retrieve,
      });

      const flexCollection = mongoose.connection.collection(coll);
      const doc = await flexCollection.findOne(cleanedFilter);

      if (!doc) {
        ResponseHandler.error(22, 404, "No Document Found!");
      }

      return res.status(200).json(ResponseHandler.success(1, doc));
    }
    case "settings": {
      const settingsCollection = mongoose.connection.collection("settings");
      const settingsData = await settingsCollection.findOne({});

      return res.status(200).json(ResponseHandler.success(1, settingsData));
    }
    case "gmail": {
      const { googleClient } = await import("../configs/googleAuth.js");
      switch (entity) {
        //  LOGIN
        case "auth": {
          const { displayName } = req.query;
          const url = googleClient.generateAuthUrl({
            access_type: "offline",
            scope: [
              "https://www.googleapis.com/auth/gmail.send",
              "https://www.googleapis.com/auth/gmail.readonly",
              "https://www.googleapis.com/auth/userinfo.email",
            ],
            prompt: "consent",
            state: JSON.stringify({ displayName }),
          });

          return res.redirect(url);
        }
        case "accounts": {
          const collection = mongoose.connection.collection("authtokens");

          const result = await collection
            .find({
              source: "gmail",
            })
            .project({
              access_token: 0,
              refresh_token: 0,
            })
            .sort({ updatedAt: -1 })
            .toArray();

          if (!result.length) {
            return ResponseHandler.error(22, 404, "No Gmail accounts found");
          }

          return res.json(ResponseHandler.success(1, result));
        }
      }
    }
    case "callback-gmail": {
      try {
        const { googleClient } = await import("../configs/googleAuth.js");

        const { code } = req.query;
        if (!code) {
          return ResponseHandler.error(21, 400, "Missing code");
        }
        const stateData = req.query.state ? JSON.parse(req.query.state) : {};
        console.log({ stateData });

        const displayNameFromUI = stateData.displayName;
        const { tokens } = await googleClient.getToken(code);
        googleClient.setCredentials(tokens);

        const oauth2 = google.oauth2({
          auth: googleClient,
          version: "v2",
        });

        const userInfo = await oauth2.userinfo.get();
        const email = userInfo.data.email;
        const name = userInfo.data.name;

        const collection = mongoose.connection.collection("authtokens");

        const existing = await collection.findOne({ email, source: "gmail" });

        if (existing) {
          // Update existing — no counter needed
          await collection.updateOne(
            { email, source: "gmail" },
            {
              $set: {
                email,
                source: "gmail",
                displayName: displayNameFromUI || name,
                access_token: tokens.access_token,
                refresh_token: tokens.refresh_token
                  ? tokens.refresh_token
                  : existing?.refresh_token,
                expiry_date: tokens.expiry_date,
                isAuthenticated: 1,
                updatedAt: new Date(),
              },
            },
          );
        } else {
          await runCounterTransactionWithRetry(
            "authtokens",
            async ({ count }, session) => {
              await collection.insertOne(
                {
                  email,
                  source: "gmail",
                  displayName: displayNameFromUI || name,
                  access_token: tokens.access_token,
                  refresh_token: tokens.refresh_token,
                  expiry_date: tokens.expiry_date,
                  isAuthenticated: 1,
                  uiid: count,
                  createdAt: new Date(),
                  updatedAt: new Date(),
                },
                { session },
              );
            },
          );
        }

        const savedToken = await collection.findOne({
          email,
          source: "gmail",
        });

        console.log("SAVED TOKEN ::: ", savedToken);
        return res.send(`
  <script>
    window.opener.postMessage({ 
      type: "GMAIL_CONNECTED",
      email: "${email}",
      authId: "${savedToken.uiid}"
    }, "*");
    window.close();
  </script>
`);
      } catch (err) {
        console.error(err);
        return ResponseHandler.error(22, 500, "OAuth Failed");
      }
    }

    case "outlook": {
      const axios = (await import("axios")).default;

      const clientID = process.env.OUTLOOK_CLIENT_ID || "";
      const clientSecret = process.env.OUTLOOK_CLIENT_SECRET || "";
      const redirectUri = process.env.OUTLOOK_REDIRECT_URI || "";

      switch (entity) {
        //  LOGIN
        case "auth": {
          const scopes = encodeURIComponent(
            "offline_access Mail.Read Mail.Send User.Read",
          );

          const url =
            `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?` +
            `client_id=${clientID}` +
            `&response_type=code` +
            `&redirect_uri=${encodeURIComponent(redirectUri)}` +
            `&response_mode=query` +
            `&scope=${scopes}`;

          return res.redirect(url);
        }

        case "accounts": {
          const collection = mongoose.connection.collection("authtokens");

          const result = await collection
            .find({
              source: "outlook",
            })
            .project({
              access_token: 0,
              refresh_token: 0,
            })
            .sort({ updatedAt: -1 })
            .toArray();

          if (!result.length) {
            return ResponseHandler.error(22, 404, "No Outlook accounts found");
          }

          return res.json(ResponseHandler.success(1, result));
        }

        case "reply": {
          try {
            console.log(req.body);
            console.log("here is complete body");
            const { authId, messageId, comment } = req.body;

            if (!authId || !messageId || !comment) {
              return ResponseHandler.error(400, 400, "Missing required fields");
            }

            const collection = mongoose.connection.collection("authtokens");

            const tokenData = await collection.findOne({
              uiid: Number(authId),
              source: "outlook",
            });

            if (!tokenData) {
              return ResponseHandler.error(404, 404, "Account not found");
            }

            const accessToken = tokenData.access_token;

            // 🔹 Reply to email
            await axios.post(
              `https://graph.microsoft.com/v1.0/me/messages/${messageId}/reply`,
              {
                comment: comment,
              },
              {
                headers: {
                  Authorization: `Bearer ${accessToken}`,
                  "Content-Type": "application/json",
                },
              },
            );

            return res.json(
              ResponseHandler.success(1, "Reply sent successfully"),
            );
          } catch (err) {
            console.error(err?.response?.data || err.message);
            return ResponseHandler.error(500, 500, "Failed to send reply");
          }
        }
      }
    }

    case "callback-outlook": {
      //  Import here — completely independent scope
      const axios = (await import("axios")).default;

      const clientID = process.env.OUTLOOK_CLIENT_ID || "";
      const clientSecret = process.env.OUTLOOK_CLIENT_SECRET || "";
      const redirectUri = process.env.OUTLOOK_REDIRECT_URI || "";

      const { code } = req.query;
      if (!code) {
        return ResponseHandler.error(21, 400, "Missing code");
      }

      const params = new URLSearchParams();
      params.append("client_id", clientID);
      params.append("client_secret", clientSecret);
      params.append("code", code);
      params.append("redirect_uri", redirectUri);
      params.append("grant_type", "authorization_code");

      const tokenRes = await axios.post(
        "https://login.microsoftonline.com/common/oauth2/v2.0/token",
        params.toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" } },
      );

      //  Fetch user info from Microsoft Graph
      const userRes = await axios.get("https://graph.microsoft.com/v1.0/me", {
        headers: { Authorization: `Bearer ${tokenRes.data.access_token}` },
      });

      const email = userRes.data.mail || userRes.data.userPrincipalName;
      const name = userRes.data.displayName;

      const stateData = req.query.state ? JSON.parse(req.query.state) : {};
      console.log({ stateData });

      const displayNameFromUI = stateData.displayName;

      const collection = mongoose.connection.collection("authtokens");
      const existing = await collection.findOne({ email, source: "outlook" });

      if (existing) {
        await collection.updateOne(
          { email, source: "outlook" },
          {
            $set: {
              email,
              source: "outlook",
              displayName: name,
              access_token: tokenRes.data.access_token,
              refresh_token:
                tokenRes.data.refresh_token || existing?.refresh_token,
              expiry_date: Date.now() + tokenRes.data.expires_in * 1000,
              isAuthenticated: 1,
              updatedAt: new Date(),
            },
            $setOnInsert: { createdAt: new Date() },
          },
          { upsert: true },
        );
      } else {
        await runCounterTransactionWithRetry(
          "authtokens",
          async ({ count }, session) => {
            await collection.insertOne(
              {
                email,
                source: "outlook",
                displayName: displayNameFromUI || name,
                access_token: tokenRes.data.access_token,
                refresh_token: tokenRes.data.refresh_token,
                expiry_date: tokenRes.data.expiry_date,
                isAuthenticated: 1,
                uiid: count,
                createdAt: new Date(),
                updatedAt: new Date(),
              },
              { session },
            );
          },
        );
      }

      const savedToken = await collection.findOne({
        email,
        source: "outlook",
      });

      return res.send(`
    <script>
    window.opener.postMessage({ 
      type: "OUTLOOK_CONNECTED",
      email: "${email}",
      authId: "${savedToken.uiid}"
    }, "*");
    window.close();
  </script>
  `);
    }

    case "get-mails": {
      const payload = {
        email: req.query.email?.email || req.query.email, //  fix
        uiid: req.query.uiid || "all",
        source: req.query.source,
        timeframe: req.query.timeframe,
        authId: req.query.authId,
        pageToken: req.query.pageToken || undefined, //  Gmail cursor
        skip: Number(req.query.skip) || 0,
      };

      switch (source) {
        case "outlook": {
          const result = await getOutlookMail(payload);
          return res.json(
            ResponseHandler.success(32, 200, {
              field: result.data, //  array only
              hasMore: result.hasMore, //  pagination flag
            }),
          );
        }
        case "gmail": {
          const result = await getGmailMail(payload);
          return res.json(
            ResponseHandler.success(32, 200, {
              field: result.data, //  array only
              nextPageToken: result.nextPageToken, //  cursor for next page
            }),
          );
        }

        default:
          return res.json(ResponseHandler.error(8, 500, "Invalid action"));
      }
    }
    // case "download": {
    //   switch (source) {
    //     case "gmail-attachment": {
    //       const { messageId, attachmentId, authId, filename } = req.body;
    //       const response = await downloadGmailAttachment(
    //     req,res
    //       );
    //       return res.json(response);
    //     }
    //     case "outlook-attachment": {
    //       const { messageId, attachmentId, authId, filename } = req.body;
    //       const response = await downloadOutlookAttachmen (
    //         req,res
    //       );
    //       return res.json(response);
    //     }
    //     default:
    //       return res.json(ResponseHandler.error(21, 400, "Invalid source"));
    //   }
    // }
    case "download": {
      switch (source) {
        case "gmail-attachment": {
          //  pass req/res directly, let the function handle the response
          return await downloadGmailAttachment(req, res);
        }
        case "outlook-attachment": {
          return await downloadOutlookAttachment(req, res);
        }
        default:
          return res.json(ResponseHandler.error(21, 400, "Invalid source"));
      }
    }

    default:
      ResponseHandler.error(8, 500);
  }
});

export const handleFlexPost = AsyncWrapper(async (req, res) => {
  const {
    path,
    params: { source, entity, action },
    body,
  } = req;
  const basePath = path.split("/")?.[1];
  let qbResp = {};

  switch (basePath) {
    case "server-tasks": {
      const { task, input } = body;
      if (!source || !task)
        ResponseHandler.error(21, 404, `Missing parameters!`);
      const result = await taskServices[source]?.[task]?.(input);
      if (!result)
        ResponseHandler.error(
          23,
          404,
          `No task found for ${source}!`,
          `${source}-${task}`,
        );
      return res.status(200).json(ResponseHandler.success(1, result));
    }
    case "callback": {
      const callbackCollection = mongoose.connection.collection("callback");

      const result = await callbackCollection.insertOne({
        source,
        data: body,
        addedOn: new Date(),
      });
      if (!result)
        ResponseHandler.error(
          10,
          404,
          "callback collection data insertion error!!!",
        );
      const document = await callbackCollection.findOne({
        _id: result.insertedId,
      });
      return res.status(200).json(ResponseHandler.success(1, document));
    }

    case "dropdown": {
      const flexCollection = mongoose.connection.collection("dropdowns");
      if (body === null || typeof body !== "object" || Array.isArray(body))
        ResponseHandler.error(24, 404, `Invalid payload format!!!`, "Payload");
      const { syncToQb = false, ...payload } = body;
      if (syncToQb) qbResp = await syncEntityToQB("terms", payload);
      const result = await flexCollection.insertOne({
        source,
        ...payload,
        ...qbResp,
        addedOn: new Date(),
      });
      if (!result)
        ResponseHandler.error(
          10,
          404,
          `${source} collection data insertion error!!!`,
        );
      const document = await flexCollection.findOne({ _id: result.insertedId });
      return res
        .status(200)
        .json(ResponseHandler.success(1, { ...document, ...qbResp }));
    }

    case "apollo": {
      const { payload, accessId } = body;
      const integration = await getIntegration(basePath, accessId);
      switch (entity) {
        case Object.keys(apolloConfig).find((list) => list === entity): {
          const response = await integration.processReq({
            entity,
            method: "POST",
            payload,
            accessId,
          });
          return res
            .status(200)
            .json(ResponseHandler.success(32, response, entity));
        }

        default:
          console.error(
            "APOLLO ERROR: Unknown entity or default case hit:",
            entity,
            req.body,
          );
          ResponseHandler.error(8, 500);
      }
    }
    case "userrefs": {
      switch (action) {
        case "add": {
          const flexCollection = mongoose.connection.collection("userrefs");
          const result = await flexCollection.insertOne({
            ...body,
            addedOn: new Date(),
          });
          if (!result)
            ResponseHandler.error(
              10,
              404,
              `${basePath} collection data insertion error!!!`,
            );
          const document = await flexCollection.findOne({
            _id: result.insertedId,
          });
          return res
            .status(200)
            .json(ResponseHandler.success(1, { ...document }));
        }
      }
    }

    case "integrations": {
      const collectionInstance = new CollectionService(basePath);
      const result = await collectionInstance.create(
        await FlexCollectionConfig[basePath]({ source, body }),
        null,
        null,
        null,
        basePath,
      );
      const document = await collectionInstance.findOne({
        _id: result.insertedId,
      });
      return res.status(200).json(ResponseHandler.success(1, document));
    }

    case "gmail": {
      const { payload, template, to } = body;
      if (!payload || !template)
        ResponseHandler.error(
          21,
          404,
          "Missing template payload (or) template!",
        );
      const integration = await getIntegration(basePath);
      const response = await integration.sendMail({
        query: payload,
        template,
        to,
      });
      return res
        .status(200)
        .json(ResponseHandler.success(32, response, basePath));
    }

    case "outlook": {
      const { payload, template } = body;

      const integration = await getIntegration(basePath);
      const response = await integration.sendMail({
        query: payload,
        template,
      });

      return res
        .status(200)
        .json(ResponseHandler.success(32, response, basePath));
    }

    case "gsuite": {
      const { payload, template } = body;

      const integration = await getIntegration(basePath);
      const response = await integration.sendMail({
        query: payload,
        template,
      });

      return res
        .status(200)
        .json(ResponseHandler.success(32, response, basePath));
    }

    case "algorithm": {
      const { payload, candidateId, jobId, accessId } = req.body;
      if (!candidateId || !jobId)
        ResponseHandler.error(21, 404, "Missing candidateId (or) jobId!");
      const OptimisedResumeCollection = new CollectionService(
        "optimisedresumes",
        7 * 24 * 3600,
      );
      const cachedResume = await OptimisedResumeCollection.findOne(
        { candidateId, jobId },
        {},
        null,
        null,
        null,
        "Optimised resume",
        true,
      );
      let data = { response: cachedResume };
      if (!cachedResume) {
        const result = await processAIPrompt({
          input: payload,
          source: "openai",
          accessId,
        });
        const doc = {
          candidateId,
          jobId,
          summaryAddition: result?.summary_additions,
          experienceAddition: result?.experience_additions,
          addedOn: new Date(),
        };
        const record = await OptimisedResumeCollection.create(
          doc,
          {},
          null,
          10,
          "Optimised resume",
        );
        data = { response: doc, record };
      }
      return res.status(200).json(ResponseHandler.success(32, data));
    }
    // prettier-ignore
    case "content":{
        const {payload, candidateId, jobId, accessId}= req.body
         if (!candidateId || !jobId) ResponseHandler.error(21, 404, "Missing candidateId (or) jobId!");
         const result = await processAIDraft({ input: payload, source: "openai", accessId})
       const doc = {candidateId,jobId,subject: result?.subject,body: result?.body, addedOn: new Date(), };  
        const  data = { response: doc};
       return res.status(200).json(ResponseHandler.success(32, data));
    }

    case "click2call": {
      const { candidateNumber, uiid } = req.body;
      const integration = await getIntegration("voicecall", uiid);
      const response = await integration.initiateCall({ candidateNumber });
      return res.status(200).json(ResponseHandler.success(1, response));
    }

    case "reply": {
      switch (source) {
        case "outlook": {
          console.log("here is req.files", req.files);
          console.log("here is req body", req.body);
          const { authId, messageId, comment } = req.body;

          const files = req.files || [];
          const replyResponse = await ReplyOutlook(
            authId,
            messageId,
            comment,
            files,
          );
          console.log("here re required details", replyResponse);

          return res.json(replyResponse);
        }

        case "gmail": {
          const { authId, messageId, comment } = req.body;

          const files = req.files || [];
          const replyResponse = await ReplyGmail(
            authId,
            messageId,
            comment,
            files,
          );
          return res.json(replyResponse);
        }

        default:
          return res.json(ResponseHandler.error(21, 400, "Invalid source"));
      }
    }

    // prettier-ignore
    case "assign-access": {
      const { authTokenId, recruiterId } = req.body;
      if (!authTokenId)
        return res.status(400).json({ success: false, message: "authTokenId is required" });
      if (!recruiterId) return res.status(400).json({ success: false, message: "recruiterId is required" });

      const EmailAccount = mongoose.model("EmailAccount");

      //  Step 1 — Check if recruiterId already exists in accessIds
      const existingDoc = await EmailAccount.findOne({
        authTokenId: new mongoose.Types.ObjectId(authTokenId),
        "accessIds.uiid": Number(recruiterId), // ✅ check by uiid field
      });

      if (existingDoc) {
        return res.status(409).json({
          success: false,
          message: "Recruiter already has access",
        });
      }

      //  Step 2 — Push new object { uiid, isActive: 1 } instead of plain number
      const result = await EmailAccount.updateOne(
        { authTokenId: new mongoose.Types.ObjectId(authTokenId) },
        {
          $push: {
            accessIds: {
              uiid: Number(recruiterId), // ✅ new schema format
              isActive: 1, //  default active
            },
          },
        },
      );

      console.log(result);

      return res.status(200).json({
        success: true,
        message: "Access assigned successfully",
      });
    }

    case "bulk-save-jobs": {
      const { jobs = [] } = req.body;

      if (!Array.isArray(jobs) || jobs.length === 0) {
        return res
          .status(400)
          .json(ResponseHandler.error(21, 400, null, "Invalid jobs payload"));
      }

      const JobService = services["Job"];
      if (!JobService) {
        return ResponseHandler.error(27, 406, null, "Job service missing");
      }

      const result = await runTransactions(async (session) => {
        const insertedJobs = await JobService.service.bulkCreate(
          jobs,
          { session },
          null,
          31,
          "Job",
        );

        return { insertedCount: insertedJobs.length };
      });

      return res
        .status(201)
        .json(ResponseHandler.success(32, result, "Jobs saved successfully"));
      //    }

      //  );

      break;
    }

    case "bulk-save-companies": {
      const { companies = [] } = req.body;
      console.log(companies);

      if (!Array.isArray(companies) || companies.length === 0) {
        return res
          .status(400)
          .json(
            ResponseHandler.error(21, 400, null, "Invalid companies payload"),
          );
      }

      const CompanyService = services["Company"];
      if (!CompanyService) {
        return res
          .status(406)
          .json(
            ResponseHandler.error(27, 406, null, "Company service missing"),
          );
      }

      const result = await runTransactions(async (session) => {
        const bulkOps = companies.map((company) => ({
          updateOne: {
            filter: { companyName: company.companyName.trim().toLowerCase() }, // UNIQUE FIELD
            update: {
              $set: {
                ...company,
                addedOn: new Date(),
              },
            },
            upsert: true,
          },
        }));
        const bulkResult = await CompanyService.service.bulkWrite(
          null, // userData parameter
          bulkOps, // operations
          { session }, // options with session
          null, // successCode
          32, // message code
          "Company", // collection name
        );

        return {
          insertedCount: bulkResult.upsertedCount || 0,
          updatedCount: bulkResult.modifiedCount || 0,
        };
      });

      return res
        .status(201)
        .json(
          ResponseHandler.success(
            32,
            result,
            "Companies saved / updated successfully",
          ),
        );

      break;
    }

    case "new-job": {
      try {
        const { payload } = req.body;
        console.log(payload);
        if (
          !payload ||
          !payload.jobTitle ||
          !payload.companyName ||
          !payload.jobPageUrl ||
          !payload.companyProfileUrl ||
          !payload.candidateUiid
        ) {
          return ResponseHandler.error(8, 400, null, "Payload");
        }

        const CompanyService = services["Company"];
        const JobService = services["Job"];

        if (!CompanyService || !JobService) {
          return ResponseHandler.error(27, 406, null, "Services");
        }

        let company = await CompanyService.service.findOne(
          {
            companyName: {
              $regex: new RegExp(
                `^${payload.companyName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                "i",
              ),
            },
          },
          null,
          {},
          false,
          null,
          6,
          "Company",
          true,
        );

        let companyId;
        if (!company) {
          companyId = crypto.randomUUID();
          company = await runCounterTransactionWithRetry(
            "companys",
            async ({ count }, session) => {
              const created = await CompanyService.service.create(
                [
                  {
                    companyId,
                    companyName: payload.companyName.trim(),
                    companyProfileDiceUrl: payload.companyProfileUrl,
                    companyWebsiteUrl: payload.companyWebsiteUrl || "",
                    addedOn: new Date(),
                    uiid: count,
                  },
                ],
                { session },
              );
              return created[0];
            },
          );
        } else {
          companyId = company.companyId;
        }

        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const existingJob = await JobService.service.findOne(
          {
            jobTitle: {
              $regex: new RegExp(
                `^${payload.jobTitle.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                "i",
              ),
            },
            companyId,
            addedOn: { $gte: twentyFourHoursAgo },
          },
          null,
          {},
          false,
          null,
          6,
          "Job",
          true,
        );

        if (existingJob) {
          return res.status(200).json(
            ResponseHandler.success(1, {
              message: "Duplicate job found within 24 hours. Discarded.",
              jobId: existingJob.jobId,
            }),
          );
        }

        const newJob = await runCounterTransactionWithRetry(
          "jobs",
          async ({ count }, session) => {
            const created = await JobService.service.create(
              [
                {
                  jobId: crypto.randomUUID(),
                  companyId,
                  jobTitle: payload?.jobTitle?.trim() || "",
                  jobDescription: payload?.jobDescription || "",
                  jobSummaryBrief: payload?.jobSummary || "",
                  jobPageUrl: payload?.jobPageUrl || "",
                  jobLocation: payload?.jobLocation || "Remote",
                  source: payload?.source || "",
                  postedOn: payload?.postedOn || "Today",
                  dateTime: payload?.dateTime || new Date().toISOString(),
                  skills: payload?.skills || [],
                  addedOn: new Date(),
                  status: "Call",
                  uiid: count,
                  candidateUiid: payload?.candidateUiid,
                  industry: payload?.industry,
                },
              ],
              { session },
            );
            return created[0];
          },
        );
        const { jobId, uiid: id, companyId: company_id } = newJob;
        return res
          .status(201)
          .json(ResponseHandler.success(1, { jobId, id, company_id }));
      } catch (error) {
        console.error("Error in new-job handler:", error);
        return ResponseHandler.error(8, 500, error, "Payload");
      }
    }

    //prettier-ignore

    default:
      ResponseHandler.error(8, 500);
  }
});

export const handleFlexDelete = AsyncWrapper(async (req, res) => {
  const {
    path,
    params: { entity },
    query: { id: Id, token: SyncToken },
  } = req;
  const basePath = path.split("/")?.[1];

  switch (basePath) {
    default:
      ResponseHandler.error(8, 500);
  }
});
export const handleFlexPatch = AsyncWrapper(async (req, res) => {
  const {
    path,
    params: { action },
  } = req;

  const { id, fil: filter = null } = req.query;
  const { payload } = req.body;

  const basePath = path.split("/")?.[1];
  switch (basePath) {
    case "userrefs": {
      switch (action) {
        case "update": {
          // const rawKey = Object.keys(req.query)[0];
          // let parsed = {};
          // try {
          //   parsed = JSON.parse(rawKey);
          // } catch (error) {
          //   console.error("Invalid JSON in query:", rawKey);
          // }
          // let { coll, uiid } = parsed;

          const uiid = Number(req.query.uiid);
          const flexCollection = mongoose.connection.collection("userrefs");
          const updates = Array.isArray(payload) ? payload : [payload];
          let updatedDoc = null;
          for (const op of updates) {
            if (op.type === "SESSION_UPSERT") {
              const session = op.value;
              await addUserSession(session);
              const result = await flexCollection.updateOne(
                { uiid, "sessions.deviceType": session.deviceType },
                {
                  $set: {
                    "sessions.$": {
                      ...session,
                      lastActive: session.lastActive || new Date(),
                    },
                  },
                },
              );
              if (result.matchedCount === 0) {
                await flexCollection.updateOne(
                  { uiid },
                  {
                    $push: {
                      sessions: {
                        ...session,
                        lastActive: session.lastActive || new Date(),
                      },
                    },
                  },
                );
              }
              continue;
            }

            let updateData = {};

            switch (op.type) {
              case "SET":
                updateData = { $set: op.value };
                break;
              case "UNSET":
                updateData = { $unset: op.value };
                break;
              case "INC":
                updateData = { $inc: op.value };
                break;
              default:
                throw new Error(`Unknown update operation type: ${op.type}`);
            }

            updatedDoc = await flexCollection.findOneAndUpdate(
              { uiid },
              {
                ...updateData,
                $set: {
                  ...(updateData.$set || {}),
                  modifiedOn: new Date(),
                },
              },
              { returnDocument: "after" },
            );
          }

          if (!updatedDoc) {
            return ResponseHandler.error(30, 404, null, "Record");
          }

          return res.status(200).json(ResponseHandler.success(200, updatedDoc));
        }
      }
    }

    default:
      ResponseHandler.error(8, 500);
  }
});
