import {
  AsyncWrapper,
  ResponseHandler,
} from "../utils/wrappers/responseWrapper.util.js";
import { generateCacheKey } from "../utils/cacheLRU.util.js";
import { authorizeRoles } from "../middlewares/authReq.middleware.js";
import {
  runCounterTransactionWithRetry,
  runTransactions,
} from "../utils/wrappers/transactionWrapper.util.js";
import {
  loadSkills,
  extractSkillsFromText,
} from "../utils/Candidates/skillsExtractor.utils.js";
import {
  createArchive,
  generateExcelFile,
  getNestedArray,
  parseExcelFile,
  verifyEmail,
  fillMissingInterviewDates,
  generateFolderPath,
  generateServerFileName,
} from "../utils/common.js";
import {
  buildBulkOps,
  buildFilters,
  buildUpdateData,
  populateCollection,
} from "../utils/db.util.js";
import { collectionConfig } from "../configs/collections.config.js";
import {
  deletes3File,
  gets3File,
  lists3Files,
  putFileTos3,
} from "../services/s3.service.js";
import { Types } from "mongoose";
import { getQBUpdateData, syncEntityToQB } from "../helpers/qb.helper.js";
import { services } from "../utils/dbRegistry.util.js";
import { triggerActions } from "../helpers/index.js";
import { getDocFromTarget } from "../helpers/db.helper.js";
import { EmployeeModel } from "../models/employee.model.js";
import { CandidateModel } from "../models/index.js";
import userrefUtils from "../utils/userref.utils.js";
import { candidateVersionModel } from "../models/Candidates/CandidateVersions.js";
import {
  convertFileToText,
  convertBufferToHtml,
} from "../services/fileConversion.service.js";
import { uploadToBucket } from "../helpers/collections/bucket.helper.js";
import openAiResumeParseService from "../services/openAiResumeParse.service.js";
import { getIntegration } from "../services/integrations/index.js";
import {
  workforceApiUrl,
  s2sSecret,
  awsWorkforceCreds,
} from "../configs/env.config.js";
import { axiosServices } from "../utils/axiosServices.js";
import { computeSignature } from "../utils/common.js";

export const handleGet = AsyncWrapper(async (req, res) => {
  const {
    params: { collection: paramsColl },
    path,
  } = req;
  let endpoint = "/" + path.split("/").slice(2).join("/");

  const {
    coll: collection,
    id,
    key,
    lim: limit = 25,
    pg: page = 1,
    sort = null,
    cache = false,

    ret: retrieve = null,
    fil: filter,
    ref: refCollection = null,
    incl: include = null,
    skipException = false,
    queryMode = null,
  } = req.query;

  //   console.log("FINAL PIPELINE:", JSON.stringify(filter, null, 2));
  // console.log("IS ARRAY:", Array.isArray(filter));
  const useAggregate = req.query?.useAggregate
    ? JSON.parse(req.query.useAggregate)
    : false;

  console.log("here is new colllectin", collection);
  console.log("here us params", paramsColl);
  let skip = (parseInt(page) - 1) * parseInt(limit);
  const cacheKey = generateCacheKey(path, req.query);
  if (
    ["es", "integrationaccess"].every((list) => paramsColl !== list) &&
    (!collection ||
      (paramsColl !== `${collection.toLowerCase()}s` &&
        paramsColl !== `${collection.toLowerCase()}es`))
  )
    ResponseHandler.error(21, 404, null, "Service model?");

  const serviceInstance = services[collection];

  console.log({ serviceInstance });
  if (!serviceInstance)
    ResponseHandler.error(27, 406, null, `${collection} service`);

  let cleanedFilter = buildFilters({
    clientFilter: filter ? JSON.parse(filter) : {},
    collection,
    limit: parseInt(limit),
    skip,
    retrieve,
    // sort: sort ? JSON.parse(sort) : { addedOn: -1 },
    sort: sort ? sort : { addedOn: -1 },
  });
  let options = {};
  let populate = populateCollection(collection, refCollection, include);

  let validate = null;

  let service = null;
  let response = null;
  switch (endpoint) {
    case "/getAll": {
      authorizeRoles(
        1,
        2,
        3,
        4,
        5,
        6,
        7,
        8,
        9,
        30,
      )(req, res, async () => {
        switch (queryMode) {
          case "AGR_JOBS_REPORTS": {
            const response = await serviceInstance.service.aggregate(
              cleanedFilter,
              false,
              6,
              "jobs",
              skipException,
            );
            // const [startDate, endDate] = JSON.parse(filter).uiid.value;
            // fillMissingInterviewDates({data: response, startDate, endDate})

            return res.status(200).json(ResponseHandler.success(1, response));
          }

          case "AGR_SUBMISSION_REPORTS": {
            const response = await serviceInstance.service.aggregate(
              cleanedFilter,
              false,
              6,
              "submissions",
              skipException,
            );
            const [startDate, endDate] = JSON.parse(filter).uiid.value;
            fillMissingInterviewDates({ data: response, startDate, endDate });

            return res.status(200).json(ResponseHandler.success(1, response));
          }

          case "AGR_INTERVIEWSCHEDULES_REPORTS": {
            const response = await serviceInstance.service.aggregate(
              cleanedFilter,
              false,
              6,
              "interviews",
              skipException,
            );
            const [startDate, endDate] = JSON.parse(filter).uiid.value;
            fillMissingInterviewDates({ data: response, startDate, endDate });

            return res.status(200).json(ResponseHandler.success(1, response));
          }

          case "AGR_PLACEMENT_REPORTS": {
            const response = await serviceInstance.service.aggregate(
              cleanedFilter,
              false,
              6,
              "placements",
              skipException,
            );

            return res.status(200).json(ResponseHandler.success(1, response));
          }

          case "AGM_PLACEMENT_REPORTS": {
            const response = await serviceInstance.service.aggregate(
              cleanedFilter,
              false,
              6,
              "placements",
              skipException,
            );

            return res.status(200).json(ResponseHandler.success(1, response));
          }

          case "AGM_INTERVIEWSCHEDULES_REPORTS": {
            const response = await serviceInstance.service.aggregate(
              cleanedFilter,
              false,
              6,
              "interviews",
              skipException,
            );
            const [startDate, endDate] = JSON.parse(filter).uiid.value;
            fillMissingInterviewDates({ data: response, startDate, endDate });

            return res.status(200).json(ResponseHandler.success(1, response));
          }
        }

        // Check if it's the jobs collection AND candidateId is provided
        const candidateId = req.query.candidateId || null;

        if (collection === "Job" && candidateId) {
          // Parse raw filter
          const rawFilter = req.query?.fil ? JSON.parse(req.query.fil) : {};

          // 1. Fetch Candidate

          const candidate = await services["Candidate"].service.findOne(
            { _id: candidateId },
            null,
            {},

            null,
            null,
            27,
            "Candidate",
          );

          let candidateSkills = [];
          let candidateTitles = [];
          let candidateWordSet = [];
          let candidateVersion = null;
          let extractedResumeSkills = [];
          let globalMatchedSkills = new Set();

          if (candidate) {
            // USE TITLES FROM FRONTEND (RAW FILTER)
            candidateTitles =
              rawFilter?.jobTitle?.value
                ?.map((t) => t.toLowerCase().trim())
                .filter(Boolean) || [];

            // Extract all skills
            const extractCandidateSkills = (candidate) => {
              const skills = new Set();
              candidate.resume?.skills?.forEach((s) =>
                skills.add(s.toLowerCase()),
              );
              candidate.education?.forEach((edu) =>
                edu.skills?.forEach((s) => skills.add(s.toLowerCase())),
              );
              candidate.projects?.forEach((proj) =>
                proj.skills?.forEach((s) => skills.add(s.toLowerCase())),
              );
              return Array.from(skills);
            };

            // console.log("candidateVersionDetils",candidateVersionDetils)

            const candidateVersionDetails = await services[
              "CandidateVersion"
            ].service.findAll(
              { candidateId: candidate.uiid, isLatest: true },
              { select: "summary experiences skills" },
              false,
              null,
              27,
              "CandidateVersion",
              true,
            );
            //  console.log(candidateVersionDetails)
            candidateVersion = Array.isArray(candidateVersionDetails)
              ? candidateVersionDetails[0]
              : candidateVersionDetails;
            // console.log(candidateVersion)

            const extractCandidateSkillsDetails = (
              candidate,
              candidateVersion,
            ) => {
              const educationSummary =
                candidate.education?.map((e) => e.summary || "").join(" ") ||
                "";

              const projectSummary =
                candidate.projects?.map((p) => p.details || "").join(" ") || "";

              const projectName =
                candidate.projects?.map((p) => p.projectName || "").join(" ") ||
                "";

              const experienceSummary =
                candidateVersion?.experiences
                  ?.map((e) => e.keyResponsibilities || "")
                  .join(" ") || "";
              const jobTitle =
                candidateVersion?.experiences
                  ?.map((e) => e.jobTitle || "")
                  .join(" ") || "";
              const experienceSkills =
                candidateVersion?.experiences?.flatMap((e) => e.skills || []) ||
                [];
              const versionSkills = candidateVersion?.skills || [];

              const summary = candidateVersion?.summary || "";

              return (
                experienceSummary +
                " " +
                educationSummary +
                " " +
                projectSummary +
                " " +
                projectName +
                " " +
                summary +
                " " +
                experienceSkills.join(" ") +
                " " +
                versionSkills.join(" ") +
                " " +
                jobTitle
              ).trim();
            };

            const extractWordsFromText = (text = "") => {
              try {
                if (!text || typeof text !== "string") return [];

                // 1️ Remove HTML tags
                const cleanText = text.replace(/<[^>]*>/g, " ");

                // 2️ Replace commas, dots, special chars with space
                const normalized = cleanText
                  .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, " ")
                  .replace(/\s+/g, " ")
                  .toLowerCase()
                  .trim();

                // 3️ Split into words
                const words = normalized.split(" ").filter(Boolean);

                return [...new Set(words)]; // remove duplicates
              } catch (err) {
                console.log("Error extracting words:", err);
                return [];
              }
            };

            const candidateTextDetails = await extractCandidateSkillsDetails(
              candidate,
              candidateVersion,
            );
            await loadSkills();

            extractedResumeSkills = extractSkillsFromText(candidateTextDetails);

            extractedResumeSkills.forEach((s) =>
              globalMatchedSkills.add(String(s).toLowerCase().trim()),
            );
            // console.log("candidateTextDetails", candidateTextDetails);
            candidateSkills = [
              ...extractCandidateSkills(candidate),
              ...(candidateVersion?.skills || []),
            ]
              .map((s) => String(s).toLowerCase().trim())
              .filter(Boolean);

            candidateWordSet = extractWordsFromText(candidateTextDetails);
          }

          // 2. Build DB filter
          // We must ensure 'matchScore' is removed from the DB-level query because
          // it's a dynamic field calculated in-memory later.
          const dbFilter = { ...cleanedFilter };
          if (dbFilter.matchScore) delete dbFilter.matchScore;

          // Fetch ALL jobs using findAll (includes populate support)
          // We use lean: true since candidateUiid is now in the schema.
          const jobs = await serviceInstance.service.findAll(
            dbFilter,
            {
              limit: 5000,
              skip: 0,
              select: retrieve,
              sort: { addedOn: -1 },
              lean: true,
            },
            validate,
            populate,
            27,
            `${collection}s`,
          );

          // Since we've already filtered by Titles OR candidateUiid in the DB query (via db.util.js),
          // we can use the jobs directly.
          const matchedJobs = jobs;

          let submissionsMap = new Map();
          let urlSubmissionMap = new Map();

          if (candidate?.uiid && matchedJobs.length > 0) {
            try {
              const matchedJobIds = matchedJobs.map((j) => j.jobId);
              const validUrls = matchedJobs
                .map((j) => j.jobPageUrl)
                .filter(
                  (url) => url && typeof url === "string" && url.trim() !== "",
                );

              // 1. Fetch ALL jobIds that share these URLs (to find "Reappeared" jobs)
              let allRelevantJobIds = [...matchedJobIds];
              let urlToJobIdMap = new Map(); // url -> [jobId, jobId]

              if (validUrls.length > 0) {
                const similarJobs = await services["Job"].service.findAll(
                  { jobPageUrl: { $in: validUrls } },
                  { select: "jobId jobPageUrl" },
                  false,
                  null,
                  27,
                  "Job",
                  true,
                );

                if (similarJobs && Array.isArray(similarJobs)) {
                  similarJobs.forEach((j) => {
                    allRelevantJobIds.push(j.jobId);
                    if (j.jobPageUrl) {
                      const existing = urlToJobIdMap.get(j.jobPageUrl) || [];
                      existing.push(String(j.jobId));
                      urlToJobIdMap.set(j.jobPageUrl, existing);
                    }
                  });
                }
              }

              // 2. Fetch submissions for ALL relevant job IDs
              const submissionFilter = {
                candidateId: candidate.uiid,
                jobId: { $in: allRelevantJobIds },
              };

              const submissions = await services["Submission"].service.findAll(
                submissionFilter,
                { limit: 2000 },
                false,
                null,
                27,
                "Submission",
                true,
              );

              if (submissions && Array.isArray(submissions)) {
                // 3. Resolve "addedBy" User Names
                const userUiids = [
                  ...new Set(submissions.map((s) => s.addedBy).filter(Boolean)),
                ];
                let userMap = new Map();
                if (userUiids.length > 0) {
                  try {
                    const users = await services["UserRef"].service.findAll(
                      { uiid: { $in: userUiids } },
                      { select: "uiid firstName lastName" },
                      false,
                      null,
                      27,
                      "UserRef",
                      true,
                    );
                    if (users && Array.isArray(users)) {
                      users.forEach((u) => {
                        userMap.set(u.uiid, `${u.firstName} ${u.lastName}`);
                      });
                    }
                  } catch (uErr) {
                    console.log("Error fetching user names:", uErr);
                  }
                }

                submissions.forEach((sub) => {
                  const subWithUser = {
                    ...(sub.toObject ? sub.toObject() : sub),
                    submittedByName: userMap.get(sub.addedBy) || "Unknown",
                  };

                  if (sub.jobId) {
                    // Direct match for specific job ID
                    submissionsMap.set(String(sub.jobId), subWithUser);
                  }
                });

                const allJobsMap = new Map(); // jobId -> url
                if (validUrls.length > 0) {
                  // reuse similarJobs result
                  const similarJobs = await services["Job"].service.findAll(
                    { jobPageUrl: { $in: validUrls } },
                    { select: "jobId jobPageUrl" },
                    false,
                    null,
                    27,
                    "Job",
                    true,
                  );
                  similarJobs.forEach((j) =>
                    allJobsMap.set(String(j.jobId), j.jobPageUrl),
                  );
                }
                // ensure matchedJobs are also in map (they should be covered by similarJobs query but just in case)
                matchedJobs.forEach((j) =>
                  allJobsMap.set(String(j.jobId), j.jobPageUrl),
                );

                submissions.forEach((sub) => {
                  const url = allJobsMap.get(String(sub.jobId));
                  if (url) {
                    const subWithUser = {
                      ...(sub.toObject ? sub.toObject() : sub),
                      submittedByName: userMap.get(sub.addedBy) || "Unknown",
                    };
                    urlSubmissionMap.set(url, subWithUser);
                  }
                });
              }
            } catch (err) {
              console.log("Error fetching submissions for jobs:", err);
            }
          }

          const scoredJobs = matchedJobs.map((job) => {
            const plain = job.toObject ? job.toObject() : job;

            //updated with skills
            // const scoreJobSkills = (candidateSkills, job) => {
            //   if (
            //     !candidateSkills.length ||
            //     !Array.isArray(job.skills) ||
            //     !job.skills.length
            //   )
            //     return 0;

            //   const jobSkills = job.skills
            //     .map((s) => String(s).toLowerCase().trim())
            //     .filter(Boolean);

            //   const matched = jobSkills.filter((jobSkill) =>
            //     candidateSkills.some(
            //       (cSkill) => cSkill.toLowerCase().trim() === jobSkill,
            //     ),
            //   );

            //   return Math.round((matched.length / jobSkills.length) * 100);
            // };
            // console.log("JOB SKILLS:", job.skills);
            // console.log("candidateSkills:", candidateSkills);
            // console.log("candidateWordSet:", candidateWordSet);

            // console.log("candidateWordSet:", candidateWordSet);
            const scoreJobSkills = (
              candidateSkills = [],
              job = {},
              candidateWordSet = [],
            ) => {
              try {
                if (!Array.isArray(job?.skills) || !job.skills.length) {
                  return { score: 0, matchedSkills: [] };
                }

                // 1️ Normalize candidate.skills
                const normalizedCandidateSkills = Array.isArray(candidateSkills)
                  ? candidateSkills
                      .map((s) =>
                        String(s || "")
                          .toLowerCase()
                          .trim(),
                      )
                      .filter(Boolean)
                  : [];

                // 2️ Normalize candidateWordSet (already words, but ensure safety)
                const normalizedCandidateWords = Array.isArray(candidateWordSet)
                  ? candidateWordSet
                      .map((w) =>
                        String(w || "")
                          .toLowerCase()
                          .trim(),
                      )
                      .filter(Boolean)
                  : [];

                // 3️ Merge both into ONE unique Set (avoid duplicates)
                const candidateSet = new Set([
                  ...normalizedCandidateSkills,
                  ...normalizedCandidateWords,
                ]);

                // if (!candidateSet.size) return 0;
                if (!candidateSet.size) {
                  return { score: 0, matchedSkills: [] };
                }

                // 4️ Normalize job skills
                const jobSkills = job.skills
                  .map((s) =>
                    String(s || "")
                      .toLowerCase()
                      .trim(),
                  )
                  .filter(Boolean);

                if (!jobSkills.length) {
                  return { score: 0, matchedSkills: [] };
                }
                let matchedCount = 0;
                let matchedSkills = [];

                // console.log("Candidate Set:", { jobSkills, candidateSet });
                jobSkills.forEach((jobSkill) => {
                  // A) Exact full match
                  if (candidateSet.has(jobSkill)) {
                    matchedCount++;
                    matchedSkills.push(jobSkill);
                    return;
                  }

                  // B) Multi-word match support
                  const jobSkillWords = jobSkill.split(" ").filter(Boolean);

                  const allWordsMatch = jobSkillWords.every((word) =>
                    candidateSet.has(word),
                  );

                  if (allWordsMatch) {
                    matchedCount++;
                    matchedSkills.push(jobSkill);
                  }
                });
                // console.log(
                //   "score",
                //   Math.round((matchedCount / jobSkills.length) * 100),
                //  { matchedSkills }
                // );
                // return Math.round((matchedCount / jobSkills.length) * 100);
                return {
                  score: Math.round((matchedCount / jobSkills.length) * 100),
                  matchedSkills,
                };
              } catch (err) {
                console.log("Scoring error:", err);
                return 0;
              }
            };

            const result = scoreJobSkills(
              candidateSkills,
              plain,
              candidateWordSet,
            );

            if (result?.matchedSkills?.length) {
              result.matchedSkills.forEach((s) => globalMatchedSkills.add(s));
            }
            // console.log({ result });
            // result.matchedSkills.forEach((s) => globalMatchedSkills.add(s));

            const currentSubmission = submissionsMap.get(String(plain.jobId));
            const hasDuplicateUrlSubmission =
              plain.jobPageUrl && urlSubmissionMap.has(plain.jobPageUrl);

            return {
              ...plain,
              matchScore: result.score,
              candidateId: candidate?._id || null,
              submission: currentSubmission || null,
              isResubmission: !currentSubmission && hasDuplicateUrlSubmission,
              viewed:
                plain.viewedBy?.includes(String(candidate?.uiid)) || false,
            };
          });
          console.log("GLOBAL MATCHED:", Array.from(globalMatchedSkills));
          // console.log();
          if (candidateVersion?._id && globalMatchedSkills.size) {
            await candidateVersionModel.updateOne(
              { _id: candidateVersion._id },
              {
                $addToSet: {
                  skills: { $each: Array.from(globalMatchedSkills) },
                },
              },
            );
          }
          // console.log(candidateVersion._id, "candidateVersion._id");
          console.log(typeof globalMatchedSkills, "typeof globalMatchedSkills");

          // console.log("EXCEL MATCHED:", extractedResumeSkills);
          // Sort jobs: Not viewed/submitted first (by matchScore desc), then viewed/submitted last
          //  APPLY SCORE FILTER (GTE)
          let filteredByScore = scoredJobs;

          if (rawFilter?.matchScore?.value) {
            const minScore = Number(rawFilter.matchScore.value) || 0;

            filteredByScore = scoredJobs.filter(
              (job) => Number(job.matchScore) >= minScore,
            );
          }
          // const sortedJobs = scoredJobs.sort((a, b) => {
          const sortedJobs = filteredByScore.sort((a, b) => {
            // console.log({candidateVersion})

            // SAVE MATCHED SKILLS TO CandidateVersion
            // if (candidateVersion?._id && globalMatchedSkills.size) {
            //   await services["CandidateVersion"].service.updateOne(
            //     { _id: candidateVersion._id },
            //     {
            //       $addToSet: {
            //         skills: { $each: Array.from(globalMatchedSkills) },
            //       },
            //     },
            //     27,
            //     "CandidateVersion"
            //   );
            // }

            const aViewedOrSubmitted = a.viewed || a.submission;
            const bViewedOrSubmitted = b.viewed || b.submission;

            // If one is viewed/submitted and the other is not
            if (aViewedOrSubmitted && !bViewedOrSubmitted) return 1; // b comes first
            if (!aViewedOrSubmitted && bViewedOrSubmitted) return -1; // a comes first

            // If both have the same viewed/submitted status, sort by matchScore (descending)
            return b.matchScore - a.matchScore;
          });

          // Apply pagination AFTER sorting
          const paginatedJobs = sortedJobs.slice(skip, skip + parseInt(limit));

          return res.status(200).json(
            ResponseHandler.success(1, {
              jobs: paginatedJobs,
              totalCount: sortedJobs.length,
            }),
          );
        }

        let service;

        if (useAggregate) {
          // ALWAYS check for type first
          if (cleanedFilter?.type === "AGGREGATE") {
            service = () =>
              serviceInstance.service.aggregate(
                cleanedFilter.pipeline,

                validate,

                27,
                `${collection}s`,
              );
          } else if (Array.isArray(cleanedFilter)) {
            //  Handle array pipelines
            service = () =>
              serviceInstance.service.aggregate(
                cleanedFilter,
                validate,
                27,
                `${collection}s`,
                skipException,
              );
          } else {
            //  Invalid format
            return res
              .status(400)
              .json(
                ResponseHandler.error(
                  21,
                  400,
                  "Invalid aggregation pipeline format",
                ),
              );
          }
        } else {
          service = () =>
            serviceInstance.service.findAll(
              cleanedFilter,
              {
                limit: parseInt(limit),
                skip,
                select: retrieve,
                sort: sort ? JSON.parse(sort) : { addedOn: -1 },
              },
              validate,
              populate,
              27,
              `${collection}s`,
            );
        }
        const response = await service();
        return res.status(200).json(ResponseHandler.success(1, response));
      });
      break;
    }

    case "/get": {
      options = { sort: sort ? JSON.parse(sort) : {} };
      service = () =>
        serviceInstance.service.findOne(
          cleanedFilter,
          retrieve,
          options,
          validate,
          populate,
          27,
          collection,
        );
      response =
        cache === "true" && serviceInstance.cache
          ? await serviceInstance.cache.getCachedData(cacheKey, service)
          : await service();
      return res.status(200).json(ResponseHandler.success(1, response));
    }

    case "/getById": {
      options = { select: retrieve };
      service = () =>
        serviceInstance.service.findById(
          id,
          cleanedFilter,
          options,
          validate,
          populate,
          27,
          collection,
        );
      response =
        cache === "true" && serviceInstance.cache
          ? await serviceInstance.cache.getCachedData(cacheKey, service)
          : await service();
      return res.status(200).json(ResponseHandler.success(1, response));
    }

    case "/getTotalCount": {
      const baseFilter = cleanedFilter || {};
      console.log({ collection });

      if (baseFilter.assignedBy !== undefined) {
        // Case 1: Role 3 ($in array)
        if (baseFilter.assignedBy?.$in) {
          const ids = baseFilter.assignedBy.$in.map(Number);

          if (["Submission", "Interview", "Placement"].includes(collection)) {
            delete baseFilter.assignedBy;
            baseFilter.addedBy = { $in: ids };
          }
        }

        // Case 2: Role 9 (single value)
        else {
          const id = Number(baseFilter.assignedBy);

          if (["Submission", "Interview", "Placement"].includes(collection)) {
            delete baseFilter.assignedBy;
            baseFilter.addedBy = id;
          }
        }
      }

      const total = await serviceInstance.service.count(
        baseFilter,
        27,
        collection,
      );

      const totalSubmissions = collection === "Submission" ? total : 0;
      const totalInterviews = collection === "Interview" ? total : 0;
      const totalPlacements = collection === "Placement" ? total : 0;

      let assignedCandidate = 0;
      let unassignedCandidate = 0;
      let onlyOnProjectCount = 0;
      let onlyOnBenchCount = 0;
      let bothCount = 0;

      if (collection === "Candidate") {
        const assignedFilter = {
          $and: [baseFilter, { assignedBy: { $exists: true, $ne: null } }],
        };

        const unassignedFilter = {
          $and: [
            baseFilter,
            { $or: [{ assignedBy: null }, { assignedBy: { $exists: false } }] },
          ],
        };

        const onlyOnProjectFilter = {
          ...baseFilter,
          "preferences.onProject": true,
          "preferences.onBench": { $ne: true },
        };

        const onlyOnBenchFilter = {
          ...baseFilter,
          "preferences.onBench": true,
          "preferences.onProject": { $ne: true },
        };

        const bothFilter = {
          ...baseFilter,
          "preferences.onProject": true,
          "preferences.onBench": true,
        };

        [
          assignedCandidate,
          unassignedCandidate,
          onlyOnProjectCount,
          onlyOnBenchCount,
          bothCount,
        ] = await Promise.all([
          serviceInstance.service.count(assignedFilter, 27, collection),
          serviceInstance.service.count(unassignedFilter, 27, collection),
          serviceInstance.service.count(onlyOnProjectFilter, 27, collection),
          serviceInstance.service.count(onlyOnBenchFilter, 27, collection),
          serviceInstance.service.count(bothFilter, 27, collection),
        ]);
      }

      return res.status(200).json(
        ResponseHandler.success(1, {
          total,
          totalSubmissions,
          totalInterviews,
          totalPlacements,
          assignedCandidate,
          unassignedCandidate,
          onlyOnProjectCount,
          onlyOnBenchCount,
          bothCount,
        }),
      );
    }

    // case "/getTotalUsersCount": {
    //   let service;

    // const clientFilter = filter ? JSON.parse(filter) : {};

    // // console.log(clientFilter, "client filter in total user count");
    // const cleanedFilter = buildFilters({
    //     clientFilter,
    //     collection,
    //     limit: 0, // Not needed for count
    //     skip: 0, // Not needed for count
    //     retrieve: null,
    //     sort: null,
    //   });
    //   if (useAggregate) {

    //     service = () =>
    //       serviceInstance.service.aggregate(
    //          cleanedFilter,
    //         null,
    //         27,
    //         `${collection}s`,
    //       );

    //   }

    //   else {
    //     service = () =>
    //       serviceInstance.service.count(cleanedFilter, 27, collection);
    //   }

    //   const response = await service();
    //   return res.status(200).json(ResponseHandler.success(1, response));
    // }

    case "/getTotalUsersCount": {
      let service;

      // console.log()
      const clientFilter = filter ? JSON.parse(filter) : {};
      // console.log(clientFilter, "client filter in total user count");
      const cleanedFilter = buildFilters({
        clientFilter,
        collection,
        limit: 0, // Not needed for count
        skip: 0, // Not needed for count
        retrieve: null,
        sort: null,
      });

      if (useAggregate) {
        // ALWAYS check for type first

        if (cleanedFilter?.type === "AGGREGATE") {
          service = () =>
            serviceInstance.service.aggregate(
              cleanedFilter.pipeline,
              validate,
              27,
              `${collection}s`,
            );
        } else if (Array.isArray(cleanedFilter)) {
          //  Handle array pipelines
          service = () =>
            serviceInstance.service.aggregate(
              cleanedFilter,
              validate,
              27,
              `${collection}s`,
            );
        } else {
          //  Invalid format
          return res
            .status(400)
            .json(
              ResponseHandler.error(
                21,
                400,
                "Invalid aggregation pipeline format",
              ),
            );
        }
      } else {
        service = () =>
          serviceInstance.service.count(cleanedFilter, 27, collection);
      }

      const response = await service();
      return res.status(200).json(ResponseHandler.success(1, response));
    }

    case "/getTotalMainCount": {
      if (!useAggregate) {
        // Simple count for non-aggregate queries
        const response = await serviceInstance.service.count(
          cleanedFilter,
          27,
          collection,
        );
        return res.status(200).json(ResponseHandler.success(1, response));
      }

      // Re-build the filter with isCount flag
      const clientFilter = filter ? JSON.parse(filter) : {};
      clientFilter.isCount = true; // This triggers the $count in your BS_INTERVIEW_ROUND5_PLACEMENT case

      const countFilter = buildFilters({
        clientFilter,
        collection,
        limit: 0, // Not needed for count
        skip: 0, // Not needed for count
        retrieve: null,
        sort: null,
      });

      console.log(
        "Count filter type:",
        typeof countFilter,
        Array.isArray(countFilter),
      );
      console.log("Count filter:", JSON.stringify(countFilter, null, 2));

      // If buildFilters returns an array, use it directly
      if (Array.isArray(countFilter)) {
        // Use the aggregate method from your service instead of direct model access
        const result = await serviceInstance.service.aggregate(
          countFilter,
          null,
          27,
          collection,
        );

        // If result is an array with count
        if (
          Array.isArray(result) &&
          result.length > 0 &&
          result[0].total !== undefined
        ) {
          return res
            .status(200)
            .json(ResponseHandler.success(1, result[0].total));
        }

        // Otherwise return the result as is
        return res.status(200).json(ResponseHandler.success(1, result));
      }

      // If it returns an object with a pipeline property
      if (countFilter.pipeline && Array.isArray(countFilter.pipeline)) {
        const result = await serviceInstance.service.aggregate(
          countFilter.pipeline,
          null,
          27,
          collection,
        );

        if (
          Array.isArray(result) &&
          result.length > 0 &&
          result[0].total !== undefined
        ) {
          return res
            .status(200)
            .json(ResponseHandler.success(1, result[0].total));
        }

        return res.status(200).json(ResponseHandler.success(1, result));
      }

      // Fallback to regular count
      const response = await serviceInstance.service.count(
        countFilter,
        27,
        collection,
      );
      return res.status(200).json(ResponseHandler.success(1, response));
    }

    case "/getBucketFiles": {
      const { workforce_upload } = req.query;
      response = await lists3Files(`${key}/`, workforce_upload);
      return res.status(200).json(ResponseHandler.success(1, response));
    }

    case "/getSignUrl": {
      const { workforce_upload } = req.query;
      response = await gets3File(key, workforce_upload);
      return res.status(200).json(ResponseHandler.success(1, response));
    }

    default:
      ResponseHandler.error(8, 500);
  }
});

export const handlePost = AsyncWrapper(async (req, res) => {
  const {
    params: { collection: paramsColl },
    path,
  } = req;

  let endpoint = "/" + path.split("/").slice(2).join("/");

  const {
    coll,
    payload: rawPayload,
    formData,
    postActions,
    preActions = null,
    bulkPost = false,
  } = req.body;

  const normalizeCollection = (name) =>
    name ? name.charAt(0).toUpperCase() + name.slice(1).toLowerCase() : null;

  const collection = normalizeCollection(coll);

  const payload = { ...(formData ?? rawPayload ?? req.body) };
  console.log({ collection });
  console.log({ paramsColl });

  if (!collection || paramsColl !== `${collection.toLowerCase()}s`)
    ResponseHandler.error(21, 404, null, "Service model");
  const serviceInstance = services[collection];

  if (!serviceInstance)
    ResponseHandler.error(27, 406, null, `${collection} service`);

  const collectionData = collectionConfig[collection];

  let newDocument = {};
  let paths = [
    "clients",
    "vendors",
    "contacts",
    "placements",
    "timesheets",
    "lcas",
    "h1bs",
    "visas",
    "jobnadvs",
    "invoices",
    "payments",
    "accountpayables",
    "emptaxforms",
    "emppayconfigs",
    "empadvancepays",
    "empdeductions",
    "empmiscpays",
    "empotherpays",
    "salaryprofiles",
    "payrolls",
    "reconciliations",
    "candidates",
    "job",
    "jobs",
    "companys",
    "contacts",
    "submissions",
    "interviews",
    "placements",
    "userref",
    "candidateVersion",
    "templates",
    "emaillogs",
    "hotlists",
    "candidateplatformcredentials",
    "integrationbss",
    "integrationaccesss",
    "credithistorys",
    "candidateplatformqa",
    "emailaccount",
  ];

  switch (endpoint) {
    case "/add": {
      switch (paramsColl) {
        case "employees": {
          let postActionResult;

          const newEmployee = await runCounterTransactionWithRetry(
            "employees",
            async ({ count }, session) => {
              const employee = await services["Employee"].service.create(
                [{ ...collectionData.fields({ ...payload }), uiid: count }],
                { session },
                collectionData.validate(payload),
                31,
                "Employee",
              );
              if (payload.addToUser || payload.classification === 2) {
                postActionResult = await triggerActions(
                  "Post",
                  { collection, method: "POST" },
                  postActions,
                  { employeeId: employee[0]?.uiid ?? null, ...payload },
                  session,
                );
              }
              return employee[0];
            },
          );
          return res.status(201).json(
            ResponseHandler.success(
              32,
              {
                ...collectionData.response(newEmployee),
                ...(postActionResult && { postActionResult }),
              },
              "Employee",
            ),
          );
        }

        case "jobs": {
          const newJob = await runCounterTransactionWithRetry(
            "jobs",
            async ({ count }, session) => {
              const job = await services["Job"].service.create(
                [{ ...collectionData.fields(payload), uiid: count }],
                { session },
                collectionData.validate(payload),
                31,
                "Job",
              );
              return job[0];
            },
          );
          return res
            .status(201)
            .json(
              ResponseHandler.success(
                32,
                collectionData.response(newJob),
                "Job",
              ),
            );
        }

        case "submissions": {
          // 1️ CHECK IF SUBMISSION ALREADY EXISTS

          const isInvalid = collectionData.validate(payload);
          if (isInvalid) {
            return res
              .status(422)
              .json(ResponseHandler.error(21, 422, "Missing required fields"));
          }

          let existing = [];
          try {
            existing = await services["Submission"].service.findAll(
              { candidateId: payload.candidateId, jobId: payload.jobId },
              {},
              false,
            );
          } catch (err) {
            if (err.statusCode !== 404) throw err;
          }

          if (existing.length > 0) {
            return res
              .status(409)
              .json(
                ResponseHandler.error(
                  20,
                  409,
                  "This candidate is already submitted for this job",
                ),
              );
          }

          // 2️ CREATE NEW SUBMISSION
          const newSubmission = await runCounterTransactionWithRetry(
            "submissions",
            async ({ count }, session) => {
              const submission = await services["Submission"].service.create(
                [
                  {
                    ...collectionData.fields(payload),
                    uiid: count,
                  },
                ],
                { session },
                collectionData.validate(payload),
                31,
                "Submission",
              );

              return submission[0];
            },
          );

          return res
            .status(201)
            .json(
              ResponseHandler.success(
                32,
                collectionData.response(newSubmission),
                "Submission",
              ),
            );
        }
        case "contacts": {
          const { contacts } = payload;

          if (!contacts?.length) {
            return ResponseHandler.error(21, 400, null, "contacts required");
          }

          // Normalize contacts - ensure each has required fields
          const normalizedContacts = contacts.map((c) => ({
            companyId: c.companyId,
            entityType: c.entityType,
            jobId: c.jobId,
            firstName: c.firstName,
            lastName: c.lastName,
            email: Array.isArray(c.email) ? c.email[0] : c.email,
            phone: c.phone,
            designation: c.designation,
            location: c.location,
            peopleId: c.peopleId,
            hasEmail: c.hasEmail || false,
            email_lock: c.email_lock || false,
          }));

          // Use bulk insert to create multiple contact documents
          const newContacts = await runCounterTransactionWithRetry(
            "contacts",
            async (bulkPayload, session) => {
              return await services["Contact"].service.bulkCreate(
                bulkPayload,
                { session },
                null,
                31,
                "Contact",
              );
            },
            normalizedContacts,
            3,
            false,
          );

          return res.status(201).json(
            ResponseHandler.success(
              32,
              newContacts.map((doc) => ({
                contactId: doc._id,
                uiid: doc.uiid,
                companyId: doc.companyId,
                jobId: doc.jobId,
              })),
              "Contacts created successfully",
            ),
          );
        }

        case "candidates": {
          let postActionResult;

          const newCandidate = await runCounterTransactionWithRetry(
            "candidates",
            async ({ count: candidateCount }, session) => {
              const {
                summary = "",
                experiences = [],
                education = [],
                projects = [],

                ...candidatePayload
              } = payload;
              // 1️ Create Candidate
              await loadSkills();

              // await loadSkills();

              const updatedEducation = (education || []).map((edu) => {
                const extracted = extractSkillsFromText(edu.summary || "");

                // console.log("educatoin TEXT:", text);
                // console.log("education EXTRACTED SKILLS:", extracted);

                return {
                  ...edu,
                  skills: [
                    ...new Set([
                      ...(edu.skills || []).map((s) => s.toLowerCase()),
                      ...extracted,
                    ]),
                  ],
                };
              });

              const updatedProjects = (projects || []).map((proj) => {
                const text =
                  (proj.details || "") + " " + (proj.projectName || "");

                const extracted = extractSkillsFromText(text);

                console.log("PROJECT TEXT:", text);
                console.log("PROJECT EXTRACTED SKILLS:", extracted);

                return {
                  ...proj,
                  skills: [
                    ...new Set([
                      ...(proj.skills || []).map((s) => s.toLowerCase()),
                      ...extracted,
                    ]),
                  ],
                };
              });

              console.log("FINAL EDUCATION SAVING:", updatedEducation);
              console.log("FINAL PROJECT SAVING:", updatedProjects);

              const candidate = await services["Candidate"].service.create(
                [
                  {
                    // ...collectionData.fields(candidatePayload),
                    ...collectionData.fields({
                      ...candidatePayload,
                      education: updatedEducation,
                      projects: updatedProjects,
                    }),
                    uiid: candidateCount,
                  },
                ],
                { session },
                // collectionData.validate(candidatePayload),
                collectionData.validate({
                  ...candidatePayload,
                  education: updatedEducation,
                  projects: updatedProjects,
                }),
                31,
                "Candidate",
              );

              // 2️ Create initial version WITH SEPARATE COUNTER
              const updatedExperiences = (experiences || []).map((exp) => {
                const text =
                  (exp.keyResponsibilities || "") + " " + (exp.jobTitle || "");

                const extracted = extractSkillsFromText(text);

                console.log("EXP TEXT:", text);
                console.log("EXP EXTRACTED SKILLS:", extracted);

                return {
                  ...exp,
                  skills: [
                    ...new Set([
                      ...(exp.skills || []).map((s) => s.toLowerCase()),
                      ...extracted,
                    ]),
                  ],
                };
              });
              console.log("FINAL EXPERIENCES SAVING:", updatedExperiences);
              await runCounterTransactionWithRetry(
                "candidateVersions",
                async ({ count: versionCount }) => {
                  await candidateVersionModel.create(
                    [
                      {
                        uiid: versionCount, //  separate counter
                        candidateId: candidateCount,
                        templateNo: 1,
                        addedBy: payload.addedBy,
                        summary,
                        experiences: updatedExperiences,
                        isLatest: true,
                      },
                    ],
                    { session },
                  );
                },
              );

              if (postActions) {
                postActionResult = await triggerActions(
                  "Post",
                  { collection, method: "POST" },
                  postActions,
                  { candidateId: candidateCount, ...candidatePayload },
                  session,
                );
              }

              return candidate[0];
            },
          );

          return res.status(201).json(
            ResponseHandler.success(
              32,
              {
                ...collectionData.response(newCandidate),
                ...(postActionResult && { postActionResult }),
              },
              "Candidate",
            ),
          );
        }

        case "placements": {
          let existing = null;

          try {
            existing = await services["Placement"].service.findOne({
              candidateId: payload.candidateId,
              jobId: payload.jobId,
            });
          } catch (err) {
            const isNotFoundError =
              err == null ||
              err?.statusCode === 404 ||
              err?.sm === 22 ||
              err?.message?.includes("Not Found");

            if (!isNotFoundError) {
              throw err;
            }
          }

          if (existing) {
            return res.status(400).json(
              ResponseHandler.error(
                99,
                400,

                "Joining Data already filled",
              ),
            );
          }

          const newPlacement = await runCounterTransactionWithRetry(
            "placements",
            async ({ count }, session) => {
              const placement = await services["Placement"].service.create(
                [{ ...collectionData.fields(payload), uiid: count }],
                { session },
                collectionData.validate(payload),
                31,
                "Placement",
              );
              return placement[0];
            },
          );

          return res
            .status(201)
            .json(
              ResponseHandler.success(
                32,
                collectionData.response(newPlacement),
                "Placement",
              ),
            );
        }

        case "documents": {
          const {
            refColl: refCollection,
            refId,
            refField,
            isRefFieldArray = true,
            refPatchId = null,
          } = req.body;
          const refServiceInstance = services[refCollection];
          if (!refServiceInstance)
            ResponseHandler.error(27, 406, null, `${refCollection} service`);

          if (!!refPatchId !== refField.includes("$[elem]"))
            ResponseHandler.error(
              21,
              404,
              null,
              "reference patchId required (or) incorrect refField format!",
            );

          newDocument = await runCounterTransactionWithRetry(
            paramsColl,
            async (bulkPayload, session) => {
              const newDocs = await services["Document"].service.bulkCreate(
                bulkPayload,
                { session },
              );
              let mapIdToParentDoc;
              if (newDocs && newDocs.length > 0) {
                let updateData = isRefFieldArray
                  ? { $push: { [refField]: newDocs.map((doc) => doc.uiid) } }
                  : { [refField]: newDocs[0].uiid };
                let parsedOption = {
                  session,
                  ...(refPatchId && {
                    arrayFilters: [
                      { "elem._id": new Types.ObjectId(`${refPatchId}`) },
                    ],
                  }),
                };
                mapIdToParentDoc = await refServiceInstance.service.patch(
                  { uiid: refId },
                  updateData,
                  parsedOption,
                  27,
                  refCollection,
                );
              }
              return {
                docIds: newDocs.map((doc) => doc.uiid),
                mappedDocId: mapIdToParentDoc
                  ? mapIdToParentDoc.uiid
                  : undefined,
              };
            },
            payload.attachments,
          );

          return res
            .status(201)
            .json(
              ResponseHandler.success(
                32,
                collectionData.response(newDocument),
                collection,
              ),
            );
        }

        case "interviews": {
          const { jobId, candidateId, interviewDetails } = payload;
          const newRound = Number(interviewDetails?.[0]?.interviewRound);
          const newDate = new Date(interviewDetails?.[0]?.interviewDateTime);

          let existing = null;

          try {
            existing = await services["Interview"].service.findOne({
              jobId,
              candidateId,
            });
          } catch (err) {
            if (err.statusCode !== 404) throw err;
          }

          // If existing → check duplicate round
          if (existing) {
            const previousRound = existing.interviewDetails.find(
              (d) => Number(d.interviewRound) === newRound - 1,
            );

            if (previousRound) {
              const previousDate = new Date(previousRound.interviewDateTime);

              if (newDate < previousDate) {
                return res
                  .status(400)
                  .json(
                    ResponseHandler.error(
                      37,
                      400,
                      `Round ${newRound} date cannot be before Round ${newRound - 1}.`,
                    ),
                  );
              }
            }

            const newStatus = Number(interviewDetails?.[0]?.interviewStatus);

            // Find same round
            const existingRound = existing.interviewDetails.find(
              (d) => Number(d.interviewRound) === newRound,
            );

            if (existingRound) {
              // Same round + same status → ERROR
              if (Number(existingRound.interviewStatus) === newStatus) {
                return res
                  .status(409)
                  .json(
                    ResponseHandler.error(
                      33,
                      409,
                      `Round ${newRound} already submitted with same status.`,
                    ),
                  );
              }

              // Same round + different status → UPDATE
              const updated = await services["Interview"].service.patch(
                {
                  _id: existing._id,
                  "interviewDetails.interviewRound": newRound,
                },
                {
                  $set: {
                    "interviewDetails.$.interviewStatus": newStatus,
                    updatedAt: new Date(),
                  },
                },
              );

              return res
                .status(200)
                .json(
                  ResponseHandler.success(
                    32,
                    collectionData.response(updated),
                    "Interview Status Updated",
                  ),
                );
            }

            // New round → PUSH
            const updated = await services["Interview"].service.patch(
              { _id: existing._id },
              {
                $push: { interviewDetails: interviewDetails[0] },
                $set: { updatedAt: new Date() },
              },
            );

            return res
              .status(200)
              .json(
                ResponseHandler.success(
                  32,
                  collectionData.response(updated),
                  "Interview Round Added",
                ),
              );

            return res
              .status(200)
              .json(
                ResponseHandler.success(
                  32,
                  collectionData.response(updated),
                  "Interview Updated",
                ),
              );
          }

          // Create new interview
          const newInterview = await runCounterTransactionWithRetry(
            "interviews",
            async ({ count }, session) => {
              const created = await services["Interview"].service.create(
                [{ ...collectionData.fields(payload), uiid: count }],
                { session },
                collectionData.validate(payload),
              );
              return created[0];
            },
          );

          return res
            .status(201)
            .json(
              ResponseHandler.success(
                32,
                collectionData.response(newInterview),
                "Interview Created",
              ),
            );
        }

        case "bulk-save-jobs": {
          authorizeRoles(
            1,
            2,
            3,
            4,
            5,
            6,
            7,
            8,
            9,
          )(req, res, async () => {
            const { jobs = [] } = req.body;

            if (!Array.isArray(jobs) || jobs.length === 0) {
              return res
                .status(400)
                .json(
                  ResponseHandler.error(21, 400, null, "Invalid jobs payload"),
                );
            }

            const JobService = services["Job"];
            if (!JobService) {
              return ResponseHandler.error(
                27,
                406,
                null,
                "Job service missing",
              );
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
              .json(
                ResponseHandler.success(32, result, "Jobs saved successfully"),
              );
          });

          break;
        }

        case paths.find((list) => list === paramsColl): {
          if (Array.isArray(rawPayload) !== bulkPost)
            ResponseHandler.error(
              24,
              404,
              null,
              "bulkPost missing (or) invalid payload format",
            );
          if (bulkPost) {
            let response = await runCounterTransactionWithRetry(
              paramsColl,
              async (bulkPayload, session) => {
                return await serviceInstance.service.bulkCreate(
                  bulkPayload,
                  null,
                  bulkPayload.some((payload) =>
                    collectionData.validate(payload),
                  ),
                  31,
                  collection,
                );
              },
              rawPayload,
              3,
              serviceInstance?.skipUiid,
            );
            newDocument = response.map((doc) => collectionData.response(doc));
          } else {
            let preActionData;
            let postActionResult;
            let response = await runCounterTransactionWithRetry(
              paramsColl,
              async ({ count }, session) => {
                preActionData = await triggerActions(
                  "Pre",
                  { collection, method: "POST" },
                  preActions,
                  { data: payload, uiid: count, collection },
                  session,
                );
                let data = {
                  ...collectionData.fields({
                    ...preActionData.data,
                  }),
                  uiid: count,
                };
                const createdDoc = await serviceInstance.service.create(
                  [data],
                  { session },
                  collectionData.validate(payload),
                  31,
                  collection,
                );
                postActionResult = await triggerActions(
                  "Post",
                  { collection, method: "POST" },
                  postActions,
                  createdDoc[0],
                  session,
                );
                return createdDoc[0];
              },
              [],
              3,
              serviceInstance?.skipUiid,
            );
            newDocument = {
              ...collectionData.response(response),
              ...(postActionResult && { postActionResult }),
            };
          }
          return res
            .status(201)
            .json(ResponseHandler.success(32, newDocument, collection));
        }

        default:
          ResponseHandler.error(8, 500);
      }
    }

    case "/upload": {
      const { orgName } = req.user;
      const { fileIds, candidateId, documentId, versionId } = req.body;
      const { workforce_upload, entity, uiid, category } = req.query;

      if (
        workforce_upload !== undefined &&
        (workforce_upload === "true" || workforce_upload === true)
      ) {
        if (
          !orgName ||
          !entity ||
          (entity === "organizations" && (uiid || category)) ||
          (entity !== "organizations" && (!uiid || !category))
        ) {
          return res
            .status(404)
            .json(
              ResponseHandler.error(
                21,
                404,
                null,
                "mismatched folder structure!",
              ),
            );
        }
        const file = req.query.uploadType === "multiple" ? req.files : req.file;
        const result = await uploadToBucket({
          file,
          params: { orgName, entity, uiid, category },
          fileIds,
          workforce_upload,
        });
        return res
          .status(201)
          .json(ResponseHandler.success(32, result, collection));
      }

      // Default BenchSales upload logic (mirrors ATS simplified logic when not workforce_upload)
      try {
        const files = req.files || [req.file];
        if (!files || files.length === 0) {
          return res
            .status(400)
            .json(ResponseHandler.error(21, 400, null, "No files provided"));
        }

        const folderPath = generateFolderPath(orgName, entity, category);
        const newDocuments = await Promise.all(
          files.map(async (file, index) => {
            const fileName = generateServerFileName(
              candidateId,
              documentId,
              versionId,
              file.originalname,
            );
            const s3Result = await putFileTos3(folderPath, file);
            return {
              fileRefId: Array.isArray(fileIds)
                ? fileIds[index]
                : fileIds || file.originalname,
              ...s3Result,
            };
          }),
        );

        return res
          .status(201)
          .json(ResponseHandler.success(32, newDocuments, collection));
      } catch (error) {
        return res
          .status(500)
          .json(
            ResponseHandler.error(
              21,
              500,
              null,
              error.message || "Failed to upload files",
            ),
          );
      }
    }

    case "/resume-parser": {
      const file = req.file;
      const { accessId } = req.body;

      if (!file || !accessId) {
        return ResponseHandler.error(21, 404, `Required Fields Missing`);
      }

      const text = await convertFileToText(file);

      const parsedData = await openAiResumeParseService.parseResume({
        text,
        accessId,
      });

      return res.status(200).json(ResponseHandler.success(32, parsedData));
    }

    case "/verify": {
      const { uiid, email, source = "internal", accessId = null } = rawPayload;
      let response;
      const internalUpdateData = {
        $set: { isInternallyVerified: true },
      };
      const validEmailUpdateData = {
        $set: { isValidEmailVerified: true },
      };

      switch (source) {
        case "internal": {
          response = await verifyEmail(email);
          if (response?.valid) {
            await serviceInstance.service.patch({ uiid }, internalUpdateData);
          }

          break;
        }

        case "validemail": {
          const integration = await getIntegration(source, accessId);
          response = await integration.verifyEmail({ accessId, email });
          if (response?.isValid) {
            await serviceInstance.service.patch({ uiid }, validEmailUpdateData);
          }

          break;
        }
      }

      return res.status(200).json(ResponseHandler.success(32, response));
    }

    case "/push-to-workforce": {
      const {
        payload: workforcePayload,
        documentsData,
        companyUiid,
        candidateId,
        submissionId,
        placementId: incomingPlacementId,
      } = req.body;

      const placementId = submissionId || incomingPlacementId; // Support both ATS and Bench Sales naming

      try {
        const offerLetterDocUiids = [];
        const companyDocUiids = [];
        const processedDocuments = [];

        // 1. Process documents (already uploaded metadata or new uploads)
        if (Array.isArray(documentsData) && documentsData.length > 0) {
          console.log(
            `[BS→WF] Processing ${documentsData.length} documents...`,
          );

          for (const doc of documentsData) {
            if (!doc.key) continue;

            const isOffer = doc.documentType === "Offer Letter";
            const htmlString = doc.htmlString || ""; // Use existing or generate if needed

            // Create Document record in Bench Sales DB (matching ATS logic)
            const [newDoc] = await runCounterTransactionWithRetry(
              "documents",
              async ({ count }) => {
                return await services["Document"].service.create([
                  {
                    uiid: count,
                    name: doc.name,
                    url: doc.url,
                    key: doc.key,
                    htmlString: htmlString,
                    candidateId,
                    companyId: companyUiid,
                    addedBy: req.user.userId,
                  },
                ]);
              },
            );

            if (newDoc) {
              if (isOffer) {
                offerLetterDocUiids.push(newDoc.uiid);
              } else {
                companyDocUiids.push(newDoc.uiid);
              }
            }

            processedDocuments.push({
              name: doc.name,
              url: doc.url,
              key: doc.key,
              htmlString: htmlString,
            });
          }
        }

        // 2. Update Candidate and Company with new document references
        if (candidateId && offerLetterDocUiids.length > 0) {
          await services["Candidate"].service.update(
            { uiid: candidateId },
            { $addToSet: { documents: { $each: offerLetterDocUiids } } },
          );
        }
        if (companyUiid && companyDocUiids.length > 0) {
          await services["Company"].service.update(
            { uiid: companyUiid },
            { $addToSet: { documents: { $each: companyDocUiids } } },
          );
        }

        // 3. Prepare final workforce payload
        const finalPayload = {
          ...workforcePayload,
          atsSubmissionId: placementId,
          documents: processedDocuments,
          employmentType: workforcePayload.employmentType || 1, // Default to Regular
          module: "Bench",
          organizationId: req.user.orgUiid || req.user.organizationId,
        };

        // 4. Compute S2S Signature
        const targetEndpoint = "/placements/incoming"; // REMOVED '/local' prefix to prevent double '/local/local'
        const correctedUrl = workforceApiUrl
          ? `${workforceApiUrl}${targetEndpoint}`
          : null;
        const timestamp = Date.now().toString();

        const signature = computeSignature({
          body: finalPayload,
          secret: s2sSecret,
          method: "POST",
          endpoint: targetEndpoint,
          timestamp,
        });

        console.log("[BS→WF] Sending S2S request to", correctedUrl);

        // 5. Send to Workforce
        const wfResponse = await axiosServices({
          method: "POST",
          baseURL: correctedUrl,
          body: finalPayload,
          headers: {
            "x-signature": signature,
            "x-timestamp": timestamp,
          },
        });

        if (wfResponse.status === 200 || wfResponse.status === 201) {
          await services["Placement"].service.patch(
            { uiid: placementId },
            { $set: { isPushedToWorkforce: true } },
          );
          return res
            .status(200)
            .json(
              ResponseHandler.success(
                32,
                wfResponse.data.data || wfResponse.data,
                collection,
              ),
            );
        } else {
          return res
            .status(wfResponse.status || 500)
            .json(
              ResponseHandler.error(
                21,
                500,
                null,
                "Workforce response returned false success flag",
              ),
            );
        }
      } catch (error) {
        console.error(
          "[BS→WF] Error during push:",
          error.response?.data || error.message,
        );

        // Final Robust Error Parsing
        const rawError = error.response?.data || error.error || error;
        let relayMessage =
          rawError?.field ||
          rawError?.error ||
          rawError?.message ||
          error.message;

        if (typeof relayMessage === "object") {
          relayMessage = JSON.stringify(relayMessage);
        }

        return res
          .status(500)
          .json(
            ResponseHandler.error(
              21,
              500,
              null,
              relayMessage || "Failed to push data to Workforce",
            ),
          );
      }
    }

    default:
      ResponseHandler.error(8, 500);
  }
});

export const getAllEmployees = AsyncWrapper(async (req, res) => {
  const { limit = 100, skip = 0 } = req.query;

  const employees = await EmployeeModel.find({})
    .limit(Number(limit))
    .skip(Number(skip))
    .lean();

  if (!employees || employees.length === 0) {
    return res
      .status(404)
      .json(ResponseHandler.error(21, 404, null, "No employees found"));
  }

  return res
    .status(200)
    .json(
      ResponseHandler.success(1, employees, "Employees fetched successfully"),
    );
});

export const handleGetEmployeesByIds = async (req, res) => {
  try {
    const { ids } = req.query;
    if (!ids) {
      return res
        .status(400)
        .json(ResponseHandler.error(40, 400, "IDs required"));
    }

    const employeeIds = ids.split(",").map((id) => Number(id));
    const employees = await EmployeeModel.find({ uiid: { $in: employeeIds } });

    if (!employees.length) {
      return res
        .status(404)
        .json(ResponseHandler.error(41, 404, "No employees found"));
    }

    return res
      .status(200)
      .json(ResponseHandler.success(1, employees, "employees"));
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json(ResponseHandler.error(10, 500, "Failed to fetch employees"));
  }
};

export const handlePatch = AsyncWrapper(async (req, res) => {
  const {
    params: { collection: paramsColl },
    path,
    file,
  } = req;

  let endpoint = "/" + path.split("/").slice(2).join("/");
  const {
    coll: collection,
    uiid,
    fil: filter = null,
    patchId = null,
    tPath: targetArrayPath = null,
    syncFromQB,
    qbId = null,
  } = req.query;
  const {
    payload,
    postActions = null,
    preActions = null,
    month,
    year,
    provider,
    addedBy,
  } = req.body;

  if (!collection || paramsColl !== `${collection.toLowerCase()}s`)
    ResponseHandler.error(21, 404, null, "Service model?");
  if ((syncFromQB === "true") !== !!qbId)
    ResponseHandler.error(
      21,
      404,
      null,
      "qbId required (or) invalid QB-sync request!",
    );
  const serviceInstance = await services[collection];
  if (!serviceInstance)
    ResponseHandler.error(27, 406, null, `${collection} service`);

  switch (endpoint) {
    case "/update": {
      const { payload, versionEdited } = req.body;

      if (
        paramsColl === "integrationbss" ||
        paramsColl === "integrationaccesss"
      ) {
        console.log("Comming IUNNN");
        let data = buildUpdateData(payload);
        let hasArrayFilterPath = JSON.stringify(data).includes("$[elem]");
        if (
          !!patchId !== hasArrayFilterPath ||
          (patchId && targetArrayPath && !!patchId === !!targetArrayPath)
        )
          ResponseHandler.error(
            21,
            404,
            null,
            "patchId required (or) incorrect payload format!",
          );
        let parsedFilter = filter ? JSON.parse(filter) : {};
        let parsedOption = patchId
          ? {
              arrayFilters: [{ "elem._id": new Types.ObjectId(`${patchId}`) }],
            }
          : {};
        console.log("parsedFilter, parsedOption: ", parsedOption, parsedFilter);
        console.log("data, hasArrayFilterPath: ", data, hasArrayFilterPath);
        let preActionData;
        let postActionResult;
        let response = await runTransactions(async (_, session) => {
          preActionData = preActions
            ? await triggerActions(
                "Pre",
                { collection, method: "UPDATE" },
                preActions,
                { data, uiid: Number(uiid), collection },
                session,
              )
            : { data };
          const updatedDoc = await serviceInstance.service.patch(
            { uiid, ...parsedFilter },
            preActionData.data,
            { ...parsedOption, session },
            27,
            collection,
          );
          // postActionResult = await triggerActions(
          //   "Post",
          //   { collection, method: "UPDATE" },
          //   postActions,
          //   { ...updatedDoc.toObject(), payload: additionalPayload },
          //   session
          // );
          return updatedDoc;
        });
        const targetArray = getNestedArray(response, targetArrayPath);
        let responseWithTargetPatchId = {
          doc: response,
          ...((targetArrayPath || patchId) && {
            targetPatchId:
              patchId ?? targetArray?.[targetArray.length - 1]?._id,
          }),
          ...(postActionResult && { postActionResult }),
          ...(preActionData && { preActionData: preActionData?.result }),
        };
        return res
          .status(200)
          .json(
            ResponseHandler.success(
              29,
              responseWithTargetPatchId,
              `${collection} ${uiid}`,
            ),
          );
      }

      if (collection !== "Candidate") {
        try {
          const { uiid, id } = req.query;
          let filter = {};
          if (id) filter = { _id: id };
          else if (uiid) filter = { uiid: Number(uiid) };
          else ResponseHandler.error(21, 400, null, "uiid or id required");

          console.log("filter: ", filter, payload);

          const response = await serviceInstance.service.patch(filter, payload);

          console.log("response: ", response);
          return res.status(200).json(ResponseHandler.success(1, response));
        } catch (err) {
          console.error(`${collection} update failed:`, err);
          return res.status(500).json({
            sm: 8,
            statusCode: 500,
            error: err.message,
          });
        }
      }

      try {
        await runCounterTransactionWithRetry(
          "candidateVersions",
          async ({ count }, session) => {
            const serviceInstance = services[collection];
            if (!serviceInstance) throw new Error("Invalid collection service");

            /* ================================
            Recruiter Toggle (NO uiid needed)
        ================================ */
            if (payload?.recruiterId && Array.isArray(payload?.candidates)) {
              for (const { candidateId, status } of payload.candidates) {
                const candidate = await serviceInstance.service.findOne(
                  { uiid: Number(candidateId) },
                  null,
                  { session },
                );
                if (!candidate) continue;

                let assignedBy = [...(candidate.assignedBy || [])];

                if (status) {
                  if (!assignedBy.includes(payload.recruiterId)) {
                    assignedBy.push(payload.recruiterId);
                  }
                } else {
                  assignedBy = assignedBy.filter(
                    (id) => id !== payload.recruiterId,
                  );
                }

                await serviceInstance.service.patch(
                  { uiid: Number(candidateId) },
                  { assignedBy },
                  { session },
                );
              }

              return; //  STOP here, no uiid required
            }

            /* ================================
           2 Candidate Update (uiid REQUIRED)
        ================================ */
            const candidateUiid = Number(req.query.uiid);
            if (!candidateUiid || Number.isNaN(candidateUiid)) {
              throw new Error("Valid candidate uiid required");
            }

            const {
              summary,
              experiences,
              notes,
              skills,
              addedBy,
              ...candidatePayload
            } = payload;

            await serviceInstance.service.patch(
              { uiid: candidateUiid },
              candidatePayload,
              { session },
            );

            const versions = await candidateVersionModel
              .find({ candidateId: candidateUiid })
              .sort({ templateNo: 1 }) // oldest → latest
              .session(session);

            if (!versionEdited) return;

            const lastVersion =
              versions.find((v) => v.isLatest) ||
              versions[versions.length - 1] ||
              null;

            const totalVersions = versions.length;

            // Mark previous latest as not latest
            if (lastVersion) {
              await candidateVersionModel.updateOne(
                { _id: lastVersion._id },
                { $set: { isLatest: false } },
                { session },
              );
            }

            // Always increment templateNo
            const nextTemplateNo = lastVersion ? lastVersion.templateNo + 1 : 1;

            /* ================================
   5 Create new version
================================ */
            await candidateVersionModel.create(
              [
                {
                  uiid: count,
                  candidateId: candidateUiid,
                  templateNo: nextTemplateNo,
                  summary: summary ?? lastVersion?.summary ?? "",
                  skills: skills,
                  experiences: experiences ?? lastVersion?.experiences ?? [],
                  notes:
                    typeof notes === "string"
                      ? notes
                      : typeof lastVersion?.notes === "string"
                        ? lastVersion.notes
                        : "",

                  isLatest: true,
                  addedBy: addedBy,
                },
              ],
              { session },
            );

            if (Array.isArray(skills) && skills.length) {
              const candidate = await CandidateModel.findOne(
                { uiid: uiid },
                null,
                { session },
              );

              if (!candidate) return;

              const newSkillsNormalized = skills.map((s) =>
                s.toLowerCase().trim(),
              );
              let skillsStored = false;

              // ------------------ EDUCATION ------------------

              if (
                Array.isArray(candidate.education) &&
                candidate.education.length
              ) {
                const updatedEducation = candidate.education.map((edu) => {
                  const existingSkills = edu.skills || [];
                  const existingNormalized = existingSkills.map((s) =>
                    s.toLowerCase().trim(),
                  );

                  const skillsToAdd = skills.filter(
                    (s) => !existingNormalized.includes(s.toLowerCase().trim()),
                  );

                  if (skillsToAdd.length) skillsStored = true;

                  return {
                    ...edu.toObject(),
                    skills: [...existingSkills, ...skillsToAdd],
                  };
                });

                candidate.education = updatedEducation;
              }

              // ------------------ PROJECTS (fallback) ------------------
              if (!skillsStored) {
                if (!Array.isArray(candidate.projects)) {
                  candidate.projects = [];
                }

                // If no project exists, create one
                if (candidate.projects.length === 0) {
                  candidate.projects.push({
                    title: "General Skills",
                    skills: skills,
                  });
                } else {
                  // Add skills to first project
                  const existingSkills = candidate.projects[0].skills || [];
                  const existingNormalized = existingSkills.map((s) =>
                    s.toLowerCase().trim(),
                  );

                  const skillsToAdd = skills.filter(
                    (s) => !existingNormalized.includes(s.toLowerCase().trim()),
                  );

                  candidate.projects[0].skills = [
                    ...existingSkills,
                    ...skillsToAdd,
                  ];
                }
              }

              await candidate.save({ session });
            }
          },
        );

        return res
          .status(200)
          .json(ResponseHandler.success(29, null, "Update successful"));
      } catch (err) {
        console.error("Candidate update failed:", err);
        return res.status(500).json({
          sm: 8,
          statusCode: 500,
          error: err.message,
        });
      }
    }

    case "/bulkUpdate": {
      const operations = buildBulkOps(payload);
      let options = {};
      const response = await serviceInstance.service.bulkWrite(
        parseInt(uiid),
        operations,
        options,
        null,
        27,
        collection,
      );

      let responseWithTargetPatchId = { doc: response }; // will append targetPatchId format if required in future
      return res
        .status(200)
        .json(
          ResponseHandler.success(
            29,
            responseWithTargetPatchId,
            `${collection} ${uiid}`,
          ),
        );
      // return res.status(200).json(ResponseHandler.success(29, operations, `${collection}`));
    }

    case "/updateByEmail": {
      const { email } = req.query;
      const { payload } = req.body;
      if (!email) ResponseHandler.error(21, 400, null, "email required");
      const data = buildUpdateData(payload);
      const response = await serviceInstance.service.patch(
        { email },
        data,
        {},
        27,
        collection,
      );
      return res
        .status(200)
        .json(ResponseHandler.success(29, response, `${collection} updated`));
    }
    case "/updateAccessStatus": {
      const { email, uiid } = req.query;
      const { payload } = req.body; //  extract payload, not status directly

      // Validation
      if (!email)
        return ResponseHandler.error(21, 400, null, "email is required");
      if (!uiid)
        return ResponseHandler.error(21, 400, null, "uiid is required");
      if (!payload?.length)
        return ResponseHandler.error(21, 400, null, "payload is required");

      //  Extract status from payload array (same pattern as your buildUpdateData uses)
      const setEntry = payload.find((p) => p.type === "SET");
      const status = setEntry?.value?.status;

      if (status === undefined)
        return ResponseHandler.error(21, 400, null, "status is required");

      const response = await serviceInstance.service.patch(
        {
          email, // find document by email
          "accessIds.uiid": Number(uiid), // match specific uiid inside accessIds array
        },
        {
          $set: {
            "accessIds.$.isActive": Number(status), // $ = positional operator
          },
        },
        {},
        27,
        collection,
      );

      return res
        .status(200)
        .json(
          ResponseHandler.success(
            29,
            response,
            `Access status updated for uiid ${uiid}`,
          ),
        );
    }
    case "/parse-xlsx": {
      const details = await parseExcelFile(file, provider);

      let operations = [];
      let failedCount = 0;
      const lastVersion = await (async () => {
        try {
          let currentVersion = await getDocFromTarget({
            collection: "Reconciliation",
            filter: { month, year, provider },
            retrieve: "version",
            limit: 1,
            sort: { version: -1 },
          });
          console.log("currentVersion", currentVersion);
          return currentVersion + 1;
        } catch (error) {
          console.log("object not found", error.statusCode);
          if (error.statusCode === 404) {
            return 1;
          }
        }
      })();
      for (const data of details) {
        if (data.totalHrs === 0) continue;
        const {
          name: { firstName, lastName },
          timeperiod: { to },
          payDate,
        } = data;
        if (
          payDate.getMonth() !== Number(month) ||
          payDate.getFullYear() !== Number(year)
        ) {
          failedCount++;
          continue;
        }
        let filter = buildFilters({
          clientFilter: {
            payroll: { type: "AG_SEARCH", value: [firstName, lastName, to] },
          },
          collection,
        });
        const payroll = await services["Payroll"].service.aggregate(
          filter,
          null,
          27,
          collection,
          true,
        );
        const { name, ...rest } = data;
        const payload = {
          records: [rest],
          name,
          provider,
          month,
          year,
          version: lastVersion,
          addedBy,
        };
        if (!payroll.length) {
          operations.push(payload);
          failedCount++;
          continue;
        }
        // if 2 or more docs return, handle duplication edge-case 23/07/2025
        const { uiid } = payroll[0];
        const empExists = operations.find(
          ({ name }) =>
            name.firstName === firstName && name.lastName === lastName,
        );
        if (empExists) {
          empExists.records.push(...payload.records);
        } else {
          operations.push({ ...payload, payrollId: uiid });
        }
      }
      const response = operations.length
        ? await serviceInstance.service.bulkCreate(
            operations,
            null,
            null,
            27,
            collection,
          )
        : [];
      return res
        .status(200)
        .json(
          ResponseHandler.success(
            29,
            { month, year, response, failedCount },
            `${collection}`,
          ),
        );
    }

    default:
      ResponseHandler.error(8, 500);
  }
});

export const handleDelete = AsyncWrapper(async (req, res) => {
  const {
    params: { collection: paramsColl },
    path,
  } = req;
  let endpoint = "/" + path.split("/").slice(2).join("/");

  const { coll: collection, uiid, key, fil = null } = req.body;

  if (!collection || paramsColl !== `${collection.toLowerCase()}s`)
    ResponseHandler.error(21, 404, null, "Service model?");
  const serviceInstance = services[collection];
  if (!serviceInstance)
    ResponseHandler.error(27, 406, null, `${collection} service`);

  let filter = fil ? fil : { uiid };

  switch (endpoint) {
    case "/delete": {
      const deletedRecord = await serviceInstance.service.delete(
        filter,
        {},
        27,
        collection,
      );
      serviceInstance.cache && serviceInstance.cache.clearCache();
      return res
        .status(200)
        .json(ResponseHandler.success(28, deletedRecord, collection));
    }
    // case '/delete': {
    //   const deletedRecord = await runTransactions(async (session)=> {
    //     const result = await serviceInstance.service.delete(filter, { session }, 27, collection);
    //     if (paramsColl === 'documents') {
    //       const key = result.filePath.split(baseUrl)[1];

    //       console.log({key});

    //       const bucketResp = await deletes3File(key);
    //       console.log({bucketResp});
    //       if (!bucketResp) ResponseHandler.error(2, bucketResp.$metadata.httpStatusCode, bucketResp.message);
    //     }
    //     serviceInstance.cache && serviceInstance.cache.clearCache();
    //     return result;
    //   })
    //   return res.status(200).json(ResponseHandler.success(28, deletedRecord, collection));
    // }
    case "/deleteBucketFile": {
      const deletedRecord = await deletes3File(key);
      return res
        .status(200)
        .json(ResponseHandler.success(28, deletedRecord, collection));
    }
    default:
      ResponseHandler.error(8, 500);
  }
});
