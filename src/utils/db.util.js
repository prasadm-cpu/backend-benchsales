import { Types } from "mongoose";
import { populateConfig, searchConfig } from "../configs/populates.config.js";
import { ResponseHandler } from "./wrappers/responseWrapper.util.js";
import { parseDate } from "./common.js";
import { extractUserId } from "../helpers/qb.helper.js";
import { buildAssignedByMatch } from "../helpers/collections/candidate.helper.js";
import mongoose from "mongoose";

const INDUSTRY_MAP = {
  "1": "Agriculture and Allied Industries",
  "2": "Auto Components",
  "3": "Auto Mobile",
  "4": "Aviation",
  "5": "Banking",
  "6": "Bio Technology",
  "7": "Cement chemicals",
  "8": "Consumer Durables",
  "9": "Defence Manufactoring",
  "10": "Educational and Training",
  "11": "Electrical System Design and manufacturing",
  "12": "Engineering and Capital Goods",
  "13": "FMCG",
  "14": "Financial Services",
  "15": "Gems and jewelry",
  "16": "Health Care",
  "17": "IT & BPM",
  "18": "Infrastructure",
  "19": "MSME",
  "20": "Manufacturing",
  "21": "Media and entertainment",
  "22": "Medical Devices",
  "23": "Metals and Mining",
  "24": "Oils and gas",
  "25": "Pharmaceuticals",
  "26": "Ports",
  "27": "Renewable Energy",
  "28": "Retail",
  "29": "Roads",
  "30": "Science and Technology",
  "31": "Services",
  "32": "Steel",
  "33": "Telecommunication",
  "34": "Textiles",
  "35": "Tourism and Hospitality"
};

function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildIndustryRegexes(ids) {
  const normalize = (str) =>
    str?.toLowerCase().replace(/[^a-z0-9]/g, " ").replace(/\s+/g, " ").trim();

  return (Array.isArray(ids) ? ids : [ids])
    .map((id) => INDUSTRY_MAP[id])
    .filter(Boolean)
    .map((label) => {
      const words = normalize(label).split(" ").filter((w) => w.length > 3);
      return new RegExp(words.join("|"), "i");
    });
}
function flattenObject(obj, prefix = "", rootObj = null) {
  const value = {};

  if (!rootObj) rootObj = obj;
  const skipPaths = rootObj._skipFlatten || [];

  Object.keys(obj).forEach((key) => {
    if (key === "_skipFlatten") return;
    const propName = prefix ? `${prefix}.${key}` : key;

    if (Array.isArray(obj[key]) && !skipPaths.includes(propName)) {
      obj[key].forEach((item, index) => {
        if (
          typeof item === "object" &&
          item !== null &&
          !(item instanceof Date)
        ) {
          Object.assign(
            value,
            flattenObject(item, `${propName}.${index}`, rootObj),
          );
        } else {
          value[`${propName}.${index}`] = item;
        }
      });
    } else if (
      typeof obj[key] === "object" &&
      obj[key] !== null &&
      !skipPaths.includes(propName)
    ) {
      if (obj[key] instanceof Date) {
        value[propName] = obj[key];
      } else {
        Object.assign(value, flattenObject(obj[key], propName, rootObj));
      }
    } else {
      value[propName] = obj[key];
    }
  });

  return value;
}

function wrapIdWithObjectId(obj) {
  if (Array.isArray(obj)) {
    return obj.map(wrapIdWithObjectId);
  } else if (obj && typeof obj === "object") {
    const newObj = {};
    for (const key in obj) {
      if (key === "_id" && typeof obj[key] === "string") {
        newObj[key] = new Types.ObjectId(obj[key]);
      } else {
        newObj[key] = wrapIdWithObjectId(obj[key]);
      }
    }
    return newObj;
  } else {
    return obj;
  }
}

/* 
    Note : filter formet to follow 
    Syntax:  fieldName: {
                type(operator_type): // can be default to 'NONE',
                value: // fieldname value
            }
*/

function buildPipeline(
  flowOfOrder,
  {
    fields,
    project,
    unwind,
    lookup,
    group,
    addFields,
    sort,
    skip,
    limit,
    facet,
  },
  value,
) {
  if (!flowOfOrder)
    return ResponseHandler.error(10, 500, `Flow of order is missing!`);
  const stageMap = {
    group: group,
    project: project,
    sort: sort,
    addFields: addFields,
    skip: skip,
    limit: limit,
    count: "TotalCount",
    facet: facet,
  };

  return flowOfOrder.flatMap((stage) => {
    switch (stage) {
      case "unwind":
        return unwind.map((keyword) =>
          Array.isArray(keyword)
            ? {
                $unwind: {
                  path: `$${keyword[0]}`,
                  preserveNullAndEmptyArrays: keyword[1],
                },
              }
            : {
                $unwind: {
                  path: `$${keyword}`,
                  preserveNullAndEmptyArrays: true,
                },
              },
        );
      case "lookup":
        return lookup.map(
          ({ from, localField, foreignField = "uiid", as, pipeline }) => ({
            $lookup: {
              from,
              localField,
              foreignField,
              as,
              ...(pipeline
                ? {
                    pipeline: pipeline.map(
                      ({
                        from,
                        localField,
                        foreignField = "uiid",
                        as,
                        pipeline,
                        ...rest
                      }) => ({
                        ...(from &&
                          localField &&
                          as && {
                            $lookup: {
                              from,
                              localField,
                              foreignField,
                              as,
                              pipeline,
                            },
                          }),
                        ...rest,
                      }),
                    ),
                  }
                : {}),
            },
          }),
        );
      case "match":
        return [
          {
            $match: fields.reduce((acc, field, idx) => {
              switch (field.operator) {
                case "none":
                  break;
                case "raw":
                  return { ...acc, ...field.pattern };
                case "$regex":
                  acc[field.pattern] = {
                    [field.operator]: new RegExp("^" + value[idx], "i"),
                  };
                  break;
                case "$in":
                  acc[field.pattern] = {
                    [field.operator]: field.value ?? value[idx],
                  };
                  break;
                case "$lte":
                case "$gte":
                  acc[field.pattern] = {
                    [field.operator]:
                      field.type === "parseDate"
                        ? parseDate(value[idx], "-", "YYMMDD")
                        : new Date(value[idx]),
                  };
                  break;
                case "$expr":
                  acc[field.operator] = {
                    // keeping raw-static code, func scalability can be improved later
                    $and: [
                      {
                        $eq: [
                          { $year: `$${field.pattern}` },
                          {
                            $year:
                              field.type === "date"
                                ? new Date(value[idx])
                                : value[idx],
                          },
                        ],
                      },
                      {
                        $eq: [
                          { $month: `$${field.pattern}` },
                          {
                            $month:
                              field.type === "date"
                                ? new Date(value[idx])
                                : value[idx],
                          },
                        ],
                      },
                    ],
                  };
                  break;
                default:
                  acc[field.pattern] = value[idx];
                  break;
              }
              return acc;
            }, {}),
          },
        ];
      default:
        return stageMap[stage] ? [{ [`$${stage}`]: stageMap[stage] }] : [];
    }
  });
}

export function buildFilters({
  clientFilter,
  collection,
  limit = 25,
  skip = 0,
  retrieve: select = null,
  sort,
}) {
  let filter = {};


  for (let key in clientFilter) {
    let { type, value, count = null } = clientFilter[key];

    switch (type) {
      case "NONE": {
        filter[key] = value;
        break;
      }
      case "EXISTS": {
  
        filter[key] = value ? { $exists: true, $ne: null } : { $exists: false };
        break;
      }

      case "NOT_EMPTY": {
        filter[key] = { $exists: true, $ne: null, $not: { $size: 0 } };
        break;
      }

      // case "IN":
      //       case "IN": {
      //   // assignedBy contains ANY of these recruiters
      //   filter[key] = { $in: value.map(Number) };
      //   break;
      // }

      case "IN": {
        const arr = Array.isArray(value) ? value : [value];
        filter[key] = { $in: arr.map(Number) };
        break;
      }

      case "EXISTS":
      case "SIZE":
      case "GTE":
      case "LTE":
      case "GT":

      case "SEARCH": {
        const searchFields = searchConfig[collection] || [];

        const searchOr = searchFields
          .filter(
            (obj) =>
              obj.type === "text" || (obj.type === "integer" && !isNaN(value)),
          )
          .map((obj) => ({
            [obj.key]: obj.type === "text" ? new RegExp(value, "i") : value,
          }));

        //  CRITICAL GUARD
        if (searchOr.length === 0) {
          break; //  DO NOTHING
        }

        if (filter.$or && filter.$or.length > 0) {
          filter.$and = filter.$and || [];
          filter.$and.push({ $or: searchOr });
        } else {
          filter.$or = searchOr;
        }

        break;
      }

      case "REGEX_SEARCH": {
        try {
          filter[key] = { $regex: new RegExp(value, "i") };
        } catch (err) {
          // Optionally escape regex special chars, or fallback to string match
          const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          filter[key] = { $regex: new RegExp(escaped, "i") };
        }
        break;
      }

      case "BS_OR": {
        // Do nothing here, handled by BS_COUNT or BS_COUNT_JOBS
        break;
      }

      case "BS_DASHBOARD_CANDIDATE_COUNTS": {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const nextMonth = new Date();
        nextMonth.setMonth(nextMonth.getMonth() + 1);

        const matchStage = buildAssignedByMatch(clientFilter);
  

        return {
          type: "AGGREGATE",
          pipeline: [
            // APPLY ROLE FILTER HERE
            ...(Object.keys(matchStage).length ? [{ $match: matchStage }] : []),

            {
              $facet: {
                totalCandidates: [{ $count: "count" }],

                onProject: [
                  {
                    $match: {
                      "preferences.onProject": true,
                      "preferences.onBench": false,
                    },
                  },
                  { $count: "count" },
                ],

                onBench: [
                  {
                    $match: {
                      "preferences.onBench": true,
                      "preferences.onProject": false,
                    },
                  },
                  { $count: "count" },
                ],

                onProjectAndBench: [
                  {
                    $match: {
                      "preferences.onProject": true,
                      "preferences.onBench": true,
                    },
                  },
                  { $count: "count" },
                ],

                projectEndingInOneMonth: [
                  {
                    $match: {
                      "preferences.onProject": true,
                      "preferences.onProjectDate": {
                        $gte: today,
                        $lte: nextMonth,
                      },
                    },
                  },
                  { $count: "count" },
                ],
              },
            },
            {
              $project: {
                totalCandidates: {
                  $ifNull: [{ $arrayElemAt: ["$totalCandidates.count", 0] }, 0],
                },
                onProject: {
                  $ifNull: [{ $arrayElemAt: ["$onProject.count", 0] }, 0],
                },
                onBench: {
                  $ifNull: [{ $arrayElemAt: ["$onBench.count", 0] }, 0],
                },
                onProjectAndBench: {
                  $ifNull: [
                    { $arrayElemAt: ["$onProjectAndBench.count", 0] },
                    0,
                  ],
                },
                projectEndingInOneMonth: {
                  $ifNull: [
                    { $arrayElemAt: ["$projectEndingInOneMonth.count", 0] },
                    0,
                  ],
                },
              },
            },
          ],
        };
      }
      case "BS_DASHBOARD_UPCOMING_BENCH": {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const nextMonth = new Date();
        nextMonth.setMonth(nextMonth.getMonth() + 1);
        const matchStage = buildAssignedByMatch(clientFilter);
        return {
          type: "AGGREGATE",
          pipeline: [
            ...(Object.keys(matchStage).length ? [{ $match: matchStage }] : []),

            {
              $lookup: {
                from: "candidateversions",
                let: { candidateUiid: "$uiid" },
                pipeline: [
                  {
                    $match: {
                      $expr: {
                        $and: [
                          { $eq: ["$candidateId", "$$candidateUiid"] },
                          { $eq: ["$isLatest", true] },
                        ],
                      },
                    },
                  },
                ],
                as: "candidateVersion",
              },
            },
            {
              $unwind: {
                path: "$candidateVersion",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $addFields: {
                "preferences.onProjectDate": {
                  $toDate: "$preferences.onProjectDate",
                },
              },
            },

            {
              $match: {
                "preferences.onProject": true,
                "preferences.onProjectDate": {
                  $gte: today,
                  $lte: nextMonth,
                },
              },
            },

            {
              $project: {
                firstName: 1,
                lastName: 1,
                country: 1,
                city: 1,
                email: 1,
                "preferences.onProjectDate": 1,
                mobileNumber: 1,
                candidateVersion: 1,
              },
            },

            { $skip: skip },
            { $limit: limit },
          ],
        };
      }

      case "BS_MY_RECRUITERS": {
        const userId = Number(clientFilter?.usage?.value?.value);

        return {
          type: "AGGREGATE",
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    { $eq: ["$uiid", userId] },
                    { $eq: ["$reportTo", userId] },
                  ],
                },
              },
            },

            //  SUBMISSIONS COUNT
            {
              $lookup: {
                from: "submissions",
                localField: "uiid",
                foreignField: "addedBy",
                as: "submissions",
              },
            },

            //  INTERVIEWS COUNT
            {
              $lookup: {
                from: "interviews",
                localField: "uiid",
                foreignField: "addedBy",
                as: "interviews",
              },
            },

            // 💼 PLACEMENTS COUNT
            {
              $lookup: {
                from: "placements",
                localField: "uiid",
                foreignField: "addedBy",
                as: "placements",
              },
            },

            {
              $addFields: {
                submissionsCount: { $size: "$submissions" },
                interviewsCount: { $size: "$interviews" },
                placementsCount: { $size: "$placements" },
              },
            },

            {
              $project: {
                submissions: 0,
                interviews: 0,
                placements: 0,
              },
            },

            { $sort: { addedOn: -1 } },
            { $skip: skip },
            { $limit: limit },
          ],
        };
      }

      case "BS_CANDIDATE_VERSION": {
        return {
          type: "AGGREGATE",
          pipeline: [
            {
              $match: {
                ...(clientFilter?.candidateId?.value && {
                  candidateId: clientFilter.candidateId.value,
                }),
                // latest only by default
                isLatest: true,
              },
            },
            {
              $project: {
                _id: 0,
                candidateId: 1,
                summary: 1,
                experiences: 1,
                templateNo: 1,
                isLatest: 1,
                createdAt: 1,
              },
            },
          ],
        };
      }

      case "BS_JOBS_SERVER_FILTER": {
        const match = {};

        // 🔹 Job Title (contains)
        if (clientFilter?.jobTitle?.value) {
          match.jobTitle = {
            $regex: clientFilter.jobTitle.value,
            $options: "i",
          };
        }

        // Job Location
        if (clientFilter?.jobLocation?.value) {
          match.jobLocation = clientFilter.jobLocation.value;
        }

        // Company Name (needs lookup)
        const companyMatch = clientFilter?.companyName?.value
          ? {
              "companyId.companyName": {
                $regex: clientFilter.companyName.value,
                $options: "i",
              },
            }
          : null;

        // 🔹 Date range (ExtractedOn / addedOn)
        if (clientFilter?.ExtractedOn?.value) {
          match.addedOn = {
            $gte: new Date(clientFilter.ExtractedOn.value.from),
            $lte: new Date(clientFilter.ExtractedOn.value.to),
          };
        }

        filter = [
          { $match: match },

          // 🔹 Join company
          {
            $lookup: {
              from: "companies",
              localField: "companyId",
              foreignField: "companyId",
              as: "companyId",
            },
          },
          {
            $unwind: {
              path: "$companyId",
              preserveNullAndEmptyArrays: true,
            },
          },

          ...(companyMatch ? [{ $match: companyMatch }] : []),

          // 🔹 Sort
          { $sort: { addedOn: -1 } },

          // 🔹 Pagination
          { $skip: skip },
          { $limit: limit },
        ];

        break;
      }

      case "BS_JOBS_SERVER_FILTER_COUNT": {
        const match = {};

        if (clientFilter?.jobTitle?.value) {
          match.jobTitle = {
            $regex: clientFilter.jobTitle.value,
            $options: "i",
          };
        }

        if (clientFilter?.jobLocation?.value) {
          match.jobLocation = clientFilter.jobLocation.value;
        }

        if (clientFilter?.ExtractedOn?.value) {
          match.addedOn = {
            $gte: new Date(clientFilter.ExtractedOn.value.from),
            $lte: new Date(clientFilter.ExtractedOn.value.to),
          };
        }

        filter = [
          { $match: match },
          {
            $lookup: {
              from: "companies",
              localField: "companyId",
              foreignField: "companyId",
              as: "companyId",
            },
          },
          { $unwind: "$companyId" },

          ...(clientFilter?.companyName?.value
            ? [
                {
                  $match: {
                    "companyId.companyName": {
                      $regex: clientFilter.companyName.value,
                      $options: "i",
                    },
                  },
                },
              ]
            : []),

          { $count: "total" },
        ];

        break;
      }

      case "AG_JOBBOARD_USERS_BS": {
        filter = {
          status: 1,
          $and: [
            {
              $or: [
                { "role.type": { $in: [1, 3, 4] } },
                { "role.module": { $in: [1] } },
              ],
            },
            {
              $or: [
                { firstName: { $regex: value, $options: "i" } },
                { lastName: { $regex: value, $options: "i" } },
              ],
            },
          ],
        };
        break;
      }

      case "BS_RECRUITER_DROPDOWN": {
        const andConditions = [];

        // 🔹 UIID filter (ADDED)
        // if (clientFilter.uiid?.value !== undefined) {
        //   andConditions.push({
        //     uiid: Number(clientFilter.uiid.value),
        //   });
        // }

        // 🔹 UIID filter
        if (clientFilter.uiid?.value !== undefined) {
          const val = clientFilter.uiid.value;

          if (Array.isArray(val)) {
            andConditions.push({
              uiid: { $in: val.map(Number) },
            });
          } else {
            andConditions.push({
              uiid: Number(val),
            });
          }
        }

        // 🔹 Role filter
        if (clientFilter.role?.value !== undefined) {
          // Handle both single value and array
          const roleValue = clientFilter.role.value;
          if (Array.isArray(roleValue)) {
            andConditions.push({
              "role.type": { $in: roleValue.map(Number) },
            });
          } else {
            andConditions.push({
              "role.type": Number(roleValue),
            });
          }
        }

        // 🔹 Usage OR filter
        if (clientFilter.usage?.type === "OR") {
          const orConditions = clientFilter.usage.value
            .map((u) => {
              if (u.uiid) return { uiid: Number(u.uiid) };
              if (u.reportTo) return { reportTo: Number(u.reportTo) };
              return null;
            })
            .filter(Boolean);

          if (orConditions.length) {
            andConditions.push({ $or: orConditions });
          }
        }

        // 🔹 Search filter
        // if (clientFilter.all?.value?.trim()) {
        //   const val = clientFilter.all.value.trim();

        //   andConditions.push({
        //     $or: [
        //       { firstName: { $regex: val, $options: "i" } },
        //       { lastName: { $regex: val, $options: "i" } },
        //       { "email.primary": { $regex: val, $options: "i" } },
        //     ],
        //   });
        // }
        if (clientFilter.all?.value?.trim()) {
          const val = clientFilter.all.value.trim();
          const words = val.split(/\s+/);

          if (words.length === 3) {
            const [first, middle, last] = words;

            andConditions.push({
              $and: [
                { firstName: { $regex: first, $options: "i" } },
                { middleName: { $regex: middle, $options: "i" } },
                { lastName: { $regex: last, $options: "i" } },
              ],
            });
          } else if (words.length === 2) {
            const [first, second] = words;

            andConditions.push({
              $or: [
                {
                  $and: [
                    { firstName: { $regex: first, $options: "i" } },
                    { lastName: { $regex: second, $options: "i" } },
                  ],
                },
                {
                  $and: [
                    { firstName: { $regex: first, $options: "i" } },
                    { middleName: { $regex: second, $options: "i" } },
                  ],
                },
                {
                  $and: [
                    { middleName: { $regex: first, $options: "i" } },
                    { lastName: { $regex: second, $options: "i" } },
                  ],
                },
                { "email.primary": { $regex: val, $options: "i" } },
              ],
            });
          } else {
            andConditions.push({
              $or: [
                { firstName: { $regex: val, $options: "i" } },
                { middleName: { $regex: val, $options: "i" } },
                { lastName: { $regex: val, $options: "i" } },
                { "email.primary": { $regex: val, $options: "i" } },
              ],
            });
          }
        }

        // 🔹 Final $match
        const matchFilter =
          andConditions.length > 0 ? { $and: andConditions } : {};

        const pipeline = [
          { $match: matchFilter },
          {
            $project: {
              _id: 0,
              value: "$uiid",
              uiid: "$uiid",
              label: { $concat: ["$firstName", " ", "$lastName"] },
              email: "$email.primary",
              mobile: "$mobile.primary.number",
              roleType: "$role.type",
            },
          },
          {
            $group: {
              _id: "$value",
              value: { $first: "$value" },
              uiid: { $first: "$uiid" },
              label: { $first: "$label" },
              email: { $first: "$email" },
              mobile: { $first: "$mobile" },
              roleType: { $first: "$roleType" },
            },
          },
          { $replaceRoot: { newRoot: "$$ROOT" } },
          // 🔹 CRITICAL FIX: Sort alphabetically by label for consistent ordering
          { $sort: { label: 1 } },
          { $skip: skip || 0 },
          { $limit: limit || 10 },
        ];

        return {
          type: "AGGREGATE",
          pipeline: pipeline,
        };
      }

      case "BS_SUBMISSION_DROPDOWN": {
        filter = [
          /* --------------------------------
       🔹 Restrict by addedBy (optional)
    --------------------------------- */
          ...(clientFilter?.addedBy
            ? [
                {
                  $match:
                    clientFilter.addedBy.type === "IN"
                      ? {
                          addedBy: {
                            $in: clientFilter.addedBy.value.map(Number),
                          },
                        }
                      : {
                          addedBy: Number(clientFilter.addedBy.value),
                        },
                },
              ]
            : []),

          /* --------------------------------
       🔹 Join candidates collection
    --------------------------------- */
          {
            $lookup: {
              from: "candidates",
              localField: "candidateId",
              foreignField: "uiid",
              as: "candidate",
            },
          },
          {
            $unwind: "$candidate",
          },

          /* --------------------------------
       🔹 Search (candidate name)
    --------------------------------- */
          // ...(clientFilter?.all?.value
          //   ? [
          //       {
          //         $match: {
          //           $or: [
          //             {
          //               "candidate.firstName": {
          //                 $regex: clientFilter.all.value,
          //                 $options: "i",
          //               },
          //             },
          //             {
          //               "candidate.lastName": {
          //                 $regex: clientFilter.all.value,
          //                 $options: "i",
          //               },
          //             },
          //           ],
          //         },
          //       },
          //     ]
          //   : []),
          ...(clientFilter?.all?.value
            ? (() => {
                const val = clientFilter.all.value.trim();
                const words = val.split(/\s+/);
                if (words.length === 3) {
                  const [first, middle, last] = words;

                  return [
                    {
                      $match: {
                        $and: [
                          {
                            "candidate.firstName": {
                              $regex: first,
                              $options: "i",
                            },
                          },
                          {
                            "candidate.middleName": {
                              $regex: middle,
                              $options: "i",
                            },
                          },
                          {
                            "candidate.lastName": {
                              $regex: last,
                              $options: "i",
                            },
                          },
                        ],
                      },
                    },
                  ];
                }
                if (words.length === 2) {
                  const [first, second] = words;

                  return [
                    {
                      $match: {
                        $or: [
                          {
                            $and: [
                              {
                                "candidate.firstName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.lastName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                          {
                            $and: [
                              {
                                "candidate.firstName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.lastName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                          {
                            $and: [
                              {
                                "candidate.firstName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.middleName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                          {
                            $and: [
                              {
                                "candidate.middleName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.lastName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                        ],
                      },
                    },
                  ];
                }

                // ✅ SINGLE WORD SEARCH
                return [
                  {
                    $match: {
                      $or: [
                        {
                          "candidate.firstName": { $regex: val, $options: "i" },
                        },
                        {
                          "candidate.middleName": {
                            $regex: val,
                            $options: "i",
                          },
                        },
                        {
                          "candidate.lastName": { $regex: val, $options: "i" },
                        },
                      ],
                    },
                  },
                ];
              })()
            : []),

          /* --------------------------------
       🔹 Final dropdown shape
    --------------------------------- */
          {
            $project: {
              _id: 0,
              value: "$candidate.uiid",
              uiid: "$candidate.uiid",
              label: {
                $concat: ["$candidate.firstName", " ", "$candidate.lastName"],
              },
            },
          },

          /* --------------------------------
       🔹 Remove duplicates (safety)
    --------------------------------- */
          {
            $group: {
              _id: "$uiid",
              value: { $first: "$value" },
              uiid: { $first: "$uiid" },
              label: { $first: "$label" },
            },
          },
          { $replaceRoot: { newRoot: "$$ROOT" } },

          /* --------------------------------
       🔹 Sort alphabetically
    --------------------------------- */
          { $sort: { label: 1 } },

          /* --------------------------------
       🔹 Pagination
    --------------------------------- */
          { $skip: skip },
          { $limit: limit },
        ];

        break;
      }
      // case "DS_BS_CANDIDATE_DROPDOWN": {
      //   filter = [
      //     { $sort: { firstName: 1, lastName: 1 } },

      //     // Then do the $lookup
      //     {
      //       $lookup: {
      //         from: "candidateversions",
      //         let: { candidateUiid: "$uiid" },
      //         pipeline: [
      //           {
      //             $match: {
      //               $expr: {
      //                 $and: [
      //                   { $eq: ["$candidateId", "$$candidateUiid"] },
      //                   { $eq: ["$isLatest", true] },
      //                 ],
      //               },
      //             },
      //           },
      //           { $sort: { createdAt: -1 } },
      //           { $limit: 1 },
      //           {
      //             $project: {
      //               _id: 0,
      //               experience: { $arrayElemAt: ["$experiences", 0] },
      //             },
      //           },
      //         ],
      //         as: "candidateversions",
      //       },
      //     },
      //     {
      //       $unwind: {
      //         path: "$candidateversions",
      //         preserveNullAndEmptyArrays: true,
      //       },
      //     },
      //     {
      //       $project: {
      //         _id: 1,
      //         firstName: 1,
      //         lastName: 1,
      //         preferences: 1,
      //         jobTitle: "$candidateversions.experience.jobTitle",
      //         location: "$candidateversions.experience.location",
      //       },
      //     },
      //     { $sort: { label: 1 } },
      //     { $skip: skip },
      //     { $limit: limit },
      //   ];
      //   break;
      // }

      // Aggregation for the desktop application
      case "DS_BS_CANDIDATE_DROPDOWN": {
        const assignedVal = clientFilter?.candidateDropdown?.value;

        filter = [
          ...(Array.isArray(assignedVal)
            ? assignedVal.length > 0
              ? [
                  {
                    $match: {
                      assignedBy: { $in: assignedVal.map(Number) },
                    },
                  },
                ]
              : []
            : assignedVal !== undefined && assignedVal !== null
              ? [
                  {
                    $match: {
                      assignedBy: Number(assignedVal),
                    },
                  },
                ]
              : []),

          { $sort: { firstName: 1, lastName: 1 } },

          {
            $lookup: {
              from: "candidateversions",
              let: { candidateUiid: "$uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateUiid"] },
                        { $eq: ["$isLatest", true] },
                      ],
                    },
                  },
                },
                { $sort: { createdAt: -1 } },
                { $limit: 1 },
                {
                  $project: {
                    _id: 0,
                    experience: { $arrayElemAt: ["$experiences", 0] },
                  },
                },
              ],
              as: "candidateversions",
            },
          },

          {
            $unwind: {
              path: "$candidateversions",
              preserveNullAndEmptyArrays: true,
            },
          },

          {
            $project: {
              _id: 1,
              uiid: 1,
              firstName: 1,
              lastName: 1,
              preferences: 1,
              jobTitle: "$candidateversions.experience.jobTitle",
              location: "$candidateversions.experience.location",
            },
          },

          { $skip: skip },
          { $limit: limit },
        ];
        break;
      }

      case "BS_CANDIDATE_DROPDOWN": {
        filter = [
          /* --------------------------------
       🔹 Restrict by assignedBy (optional)
    --------------------------------- */
          ...(clientFilter?.assignedBy
            ? [
                {
                  // $match: {
                  //   assignedBy: Number(clientFilter.assignedBy),
                  // },
                  $match:
                    clientFilter.assignedBy.type === "IN"
                      ? {
                          assignedBy: {
                            $in: clientFilter.assignedBy.value.map(Number),
                          },
                        }
                      : {
                          assignedBy: Number(clientFilter.assignedBy.value),
                        },
                },
              ]
            : []),

          ...(clientFilter?.all?.value
            ? (() => {
                const val = clientFilter.all.value.trim();
                const words = val.split(/\s+/);
                if (words.length === 3) {
                  const [first, middle, last] = words;

                  return [
                    {
                      $match: {
                        $or: [
                          {
                            $and: [
                              { firstName: { $regex: first, $options: "i" } },
                              { middleName: { $regex: middle, $options: "i" } },
                              { lastName: { $regex: last, $options: "i" } },
                            ],
                          },
                          { email: { $regex: val, $options: "i" } },
                        ],
                      },
                    },
                  ];
                }

                if (words.length === 2) {
                  const [first, second] = words;

                  return [
                    {
                      $match: {
                        $or: [
                          {
                            $and: [
                              { firstName: { $regex: first, $options: "i" } },
                              { lastName: { $regex: second, $options: "i" } },
                            ],
                          },
                          {
                            $and: [
                              { firstName: { $regex: second, $options: "i" } },
                              { lastName: { $regex: first, $options: "i" } },
                            ],
                          },
                          {
                            $and: [
                              { firstName: { $regex: first, $options: "i" } },
                              { middleName: { $regex: second, $options: "i" } },
                            ],
                          },
                          {
                            $and: [
                              { middleName: { $regex: first, $options: "i" } },
                              { lastName: { $regex: second, $options: "i" } },
                            ],
                          },
                          { email: { $regex: val, $options: "i" } },
                        ],
                      },
                    },
                  ];
                }

                // ✅ SINGLE WORD SEARCH
                return [
                  {
                    $match: {
                      $or: [
                        { firstName: { $regex: val, $options: "i" } },
                        { middleName: { $regex: val, $options: "i" } },
                        { lastName: { $regex: val, $options: "i" } },
                        { email: { $regex: val, $options: "i" } },
                      ],
                    },
                  },
                ];
              })()
            : []),
          /* --------------------------------
       🔹 Final dropdown shape
    --------------------------------- */
          {
            $project: {
              _id: 0,
              value: "$uiid",
              uiid: "$uiid",
              label: {
                $concat: ["$firstName", " ", "$lastName"],
              },
              data: "$$ROOT",
            },
          },

          /* --------------------------------
       🔹 Remove duplicates (safety)
    --------------------------------- */
          {
            $group: {
              _id: "$uiid",
              value: { $first: "$value" },
              uiid: { $first: "$uiid" },
              label: { $first: "$label" },
              data: { $first: "$data" },
            },
          },
          { $replaceRoot: { newRoot: "$$ROOT" } },

          /* --------------------------------
       🔹 Sort alphabetically
    --------------------------------- */
          { $sort: { label: 1 } },

          /* --------------------------------
       🔹 Pagination
    --------------------------------- */
          { $skip: skip },
          { $limit: limit },
        ];

        break;
      }

      case "ELEM_EXISTS": {
        // any one elem exists or not
        filter[key] = {
          $elemMatch: { [`${value[0]}`]: { $exists: value[1] } },
        };
        break;
      }
      // case "BS_COUNT": {
      //   filter["$or"] = value.map((title) => ({
      //     jobTitle: { $regex: title, $options: "i" },
      //   }));
      //   break;
      // }
      //       case "BS_COUNT_JOBS": {
      //   filter = [
      //     {
      //       $match: {
      //         $or: value.map((title) => ({
      //           jobTitle: { $regex: title, $options: "i" },
      //         })),
      //       },
      //     },
      //     {
      //       $count: "total"
      //     },
      //   ];
      //   break;
      // }
         case "Industry": {
  const regexes = buildIndustryRegexes(value);
  if (regexes.length > 0) {
    filter[key] = { $elemMatch: { $in: regexes } };
  }
  break;
}

      case "BS_COUNT_JOBS": {
        const titles = Array.isArray(value)
          ? value.map((v) => v?.trim()).filter(Boolean)
          : [];

        // Extract extra OR filters like candidateUiid and AND filters like Industry
        const extraOrMatch = [];
        const industryConditions = [];

        for (let k in clientFilter) {
          if (clientFilter[k]?.type === "BS_OR") {
            extraOrMatch.push({ [k]: Number(clientFilter[k].value) });
          }
          //  REPLACE WITH THIS (in both cases)
if (clientFilter[k]?.type === "Industry") {
  const industryIds = Array.isArray(clientFilter[k].value)
    ? clientFilter[k].value
    : [clientFilter[k].value];
  const regexes = buildIndustryRegexes(industryIds);
  if (regexes.length > 0) {
    industryConditions.push({
      industry: { $in: regexes },  // use $in not $elemMatch here (this is a direct filter)
    });
  }
}
        }

        //  If no filter → return zero jobs
        if (
          !titles.length &&
          !extraOrMatch.length &&
          industryConditions.length === 0
        ) {
          filter = [
            {
              $match: { _id: null }, // matches nothing
            },
            {
              $count: "total",
            },
          ];
          break;
        }

        let matchStage = null;
        if (extraOrMatch.length > 0 || titles.length > 0) {
          matchStage = {
            $or: [
              ...extraOrMatch,
              ...titles.map((title) => ({
                jobTitle: { $regex: title, $options: "i" },
              })),
            ],
          };
        }

        let finalMatch = {};
        if (matchStage && industryConditions.length > 0) {
          finalMatch = { $and: [matchStage, ...industryConditions] };
        } else if (matchStage) {
          finalMatch = matchStage;
        } else if (industryConditions.length > 0) {
          finalMatch = { $and: industryConditions };
        }

        filter = [
          {
            $match: finalMatch,
          },
          { $count: "total" },
        ];
        break;
      }

      case "BS_COUNT": {
        const titles = Array.isArray(value)
          ? value.map((v) => v?.trim()).filter(Boolean)
          : [];

        const extraOrMatch = [];
        const industryConditions = [];

        for (let k in clientFilter) {
          if (clientFilter[k]?.type === "BS_OR") {
            extraOrMatch.push({ [k]: Number(clientFilter[k].value) });
          }
//  NEW — same as BS_COUNT_JOBS now
if (clientFilter[k]?.type === "Industry") {
  const industryIds = Array.isArray(clientFilter[k].value)
    ? clientFilter[k].value
    : [clientFilter[k].value];
  const regexes = buildIndustryRegexes(industryIds);
  if (regexes.length > 0) {
    industryConditions.push({
      industry: { $in: regexes },
    });
  }
}
        }

        let matchStage = null;
        if (extraOrMatch.length > 0 || titles.length > 0) {
          matchStage = {
            $or: [
              ...extraOrMatch,
              ...titles.map((title) => ({
                jobTitle: { $regex: title, $options: "i" },
              })),  
            ],
          };
        }

        if (matchStage && industryConditions.length > 0) {
          filter = { $and: [matchStage, ...industryConditions] };
        } else if (matchStage) {
          filter = matchStage;
        } else if (industryConditions.length > 0) {
          filter = { $and: industryConditions };
        }
        break;
      }
      case "BS_RECRUITER_DASHBOARD": {
        const recruiterId = Number(
          clientFilter?.assignedBy?.value ??
            clientFilter?.assignedBy?.$in ??
            clientFilter?.assignedBy,
        );

        if (!recruiterId) {
          return ResponseHandler.error(10, 400, "Recruiter ID is missing");
        }

        const filterStages = [
          {
            $match: {
              assignedBy: recruiterId, // match candidates where recruiter is assigned
            },
          },
          {
            $lookup: {
              from: "submissions",
              let: { candidateId: "$uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateId"] },
                        { $eq: ["$addedBy", recruiterId] },
                      ],
                    },
                  },
                },
                { $count: "count" },
              ],
              as: "submissions",
            },
          },
          {
            $lookup: {
              from: "interviews",
              let: { candidateId: "$uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateId"] },
                        { $eq: ["$addedBy", recruiterId] },
                      ],
                    },
                  },
                },
                { $count: "count" },
              ],
              as: "interviews",
            },
          },
          {
            $lookup: {
              from: "placements",
              let: { candidateId: "$uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateId"] },
                        { $eq: ["$addedBy", recruiterId] },
                      ],
                    },
                  },
                },
                { $count: "count" },
              ],
              as: "placements",
            },
          },

          {
            $project: {
              _id: 0,
              candidateId: "$uiid",
              candidateName: { $concat: ["$firstName", " ", "$lastName"] },
              submissionCount: {
                $ifNull: [{ $arrayElemAt: ["$submissions.count", 0] }, 0],
              },
              interviewCount: {
                $ifNull: [{ $arrayElemAt: ["$interviews.count", 0] }, 0],
              },
              placementCount: {
                $ifNull: [{ $arrayElemAt: ["$placements.count", 0] }, 0],
              },
              onProject: { $ifNull: ["$preferences.onProject", false] },
              onBench: { $ifNull: ["$preferences.onBench", false] },
            },
          },
        ];

        filter = filterStages;
        break;
      }

      // case "BS_DATE_RANGE": {
      //   const { from, to } = value;
      //   if (!from || !to) break;

      //   filter[key] = {
      //     $gte: new Date(from),
      //     $lte: new Date(to),
      //   };

      //   break;
      // }

      case "BS_DATE_RANGE": {
        const { from, to } = value;
        if (!from || !to) break;

        const dateFilter = {
          $gte: new Date(from),
          $lte: new Date(to),
        };

        if (Array.isArray(filter)) {
          // inject into first $match stage of aggregation
          const matchStage = filter.find((stage) => stage.$match);
          if (matchStage) {
            that;
            matchStage.$match.createdAt = dateFilter; // <-- or 'addedOn' if Candidate uses
          } else {
            filter.unshift({ $match: { createdAt: dateFilter } });
          }
        } else {
          filter[key] = dateFilter;
        }

        break;
      }

      case "BS_SUBMISSION": {
        filter = [
          ...(clientFilter?.candidateId
            ? [
                {
                  $match: {
                    candidateId: Number(clientFilter.candidateId.value),
                  },
                },
              ]
            : []),

          ...(clientFilter?.addedBy
            ? [
                {
                  $match:
                    clientFilter.addedBy.type === "IN"
                      ? { addedBy: { $in: clientFilter.addedBy.value } }
                      : { addedBy: clientFilter.addedBy.value },
                },
              ]
            : []),

          {
            $lookup: {
              from: "candidates",
              localField: "candidateId",
              foreignField: "uiid",
              as: "candidateId",
              pipeline: [
                {
                  $project: {
                    uiid: 1,
                    firstName: 1,
                    lastName: 1,
                  },
                },
              ],
            },
          },
          {
            $unwind: {
              path: "$candidateId",
              preserveNullAndEmptyArrays: false,
            },
          },

          {
            $lookup: {
              from: "jobs",
              localField: "jobId",
              foreignField: "jobId",
              as: "jobId",
              pipeline: [
                {
                  $lookup: {
                    from: "companies",
                    localField: "companyId",
                    foreignField: "companyId",
                    as: "companyId",
                  },
                },
                {
                  $unwind: {
                    path: "$companyId",
                    preserveNullAndEmptyArrays: true,
                  },
                },
              ],
            },
          },
          {
            $unwind: {
              path: "$jobId",
              preserveNullAndEmptyArrays: false,
            },
          },

          {
            $lookup: {
              from: "submissions",
              let: {
                jobId: "$jobId.jobId",
                candidateId: "$candidateId.uiid",
              },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$jobId", "$$jobId"] },
                        { $eq: ["$candidateId", "$$candidateId"] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    poc: 1,
                    billRate: 1,
                    payRate: 1,
                    submissionDate: 1,
                    _id: 0,
                  },
                },
              ],
              as: "submissionData",
            },
          },
          {
            $unwind: {
              path: "$submissionData",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $lookup: {
              from: "interviews",
              let: {
                candidateId: "$candidateId.uiid",
                companyId: "$companyId",
              },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateId"] },
                        { $eq: ["$companyId", "$$companyId"] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    firstInterview: { $arrayElemAt: ["$interviewDetails", 0] },
                  },
                },
              ],
              as: "Interview",
            },
          },

          {
            $project: {
              _id: 1,
              jobId: 1, // full job + company object
              candidateId: 1, // full candidate object
              submissionData: 1, // submission info
              interviewDetails: 1,
              interviewRound: "$Interview.firstInterview.interviewRound",
              interviewStatus: "$Interview.firstInterview.interviewStatus",
              interviewDateTime: "$Interview.firstInterview.interviewDateTime",
              interviewType: "$Interview.firstInterview.interviewType",

              addedBy: 1,
              createdAt: 1,
              updatedAt: 1,
            },
          },
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
        ];

        break;
      }

      case "BS_INTERVIEW_ROUND5_PLACEMENT": {
        const isCount = clientFilter?.isCount === true;
        filter = [
          {
            $match: {
              interviewDetails: {
                $elemMatch: {
                  interviewStatus: 2,
                },
              },
            },
          },

          ...(clientFilter?.candidateId
            ? [
                {
                  $match: {
                    candidateId: Number(clientFilter.candidateId.value),
                  },
                },
              ]
            : []),

          ...(clientFilter?.addedBy
            ? [
                {
                  $match:
                    clientFilter.addedBy.type === "IN"
                      ? { addedBy: { $in: clientFilter.addedBy.value } }
                      : { addedBy: clientFilter.addedBy.value },
                },
              ]
            : []),

          {
            $lookup: {
              from: "candidates",
              localField: "candidateId",
              foreignField: "uiid",
              as: "candidateId",
              pipeline: [
                {
                  $project: {
                    uiid: 1,
                    firstName: 1,
                    lastName: 1,
                  },
                },
              ],
            },
          },
          { $unwind: "$candidateId" },

          {
            $lookup: {
              from: "jobs",
              localField: "jobId",
              foreignField: "jobId",
              as: "jobId",
              pipeline: [
                {
                  $lookup: {
                    from: "companies",
                    localField: "companyId",
                    foreignField: "companyId",
                    as: "companyId",
                  },
                },
                {
                  $unwind: {
                    path: "$companyId",
                    preserveNullAndEmptyArrays: true,
                  },
                },
              ],
            },
          },
          { $unwind: "$jobId" },

          {
            $lookup: {
              from: "submissions",
              let: {
                jobId: "$jobId.jobId",
                candidateId: "$candidateId.uiid",
              },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$jobId", "$$jobId"] },
                        { $eq: ["$candidateId", "$$candidateId"] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    billRate: 1,
                    payRate: 1,
                    submissionDate: 1,
                    _id: 0,
                  },
                },
              ],
              as: "submissionData",
            },
          },
          {
            $unwind: {
              path: "$submissionData",
              preserveNullAndEmptyArrays: true,
            },
          },

          {
            $lookup: {
              from: "placements",
              let: {
                jobId: "$jobId.jobId",
                candidateId: "$candidateId.uiid",
              },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$jobId", "$$jobId"] },
                        { $eq: ["$candidateId", "$$candidateId"] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    uiid: 1,
                    joiningDate: 1,
                    employmentType: 1,
                    workLocation: 1,
                    billRate: 1,
                    payRate: 1,
                    isPushedToWorkforce: 1,
                    _id: 0,
                  },
                },
              ],
              as: "placementData",
            },
          },
          {
            $unwind: {
              path: "$placementData",
              preserveNullAndEmptyArrays: true,
            },
          },

          {
            $project: {
              _id: 1,
              jobId: 1,
              candidateId: 1,
              interviewDetails: 1,
              submissionData: 1,
              placementData: 1,
              addedBy: 1,
              createdAt: 1,
              updatedAt: 1,
            },
          },

          //  {$count:'string'},

          // { $skip: skip },
          // { $limit: limit },
        ];
        if (isCount) {
          filter.push({ $count: "total" });
        } else {
          filter.push({ $skip: skip });
          filter.push({ $limit: limit });
        }

        break;
      }

      //case  for get placed student addedby rectuiter
      //       case "BS_PLACED_BY_RECRUITER": {
      //   const isCount = clientFilter?.isCount === true;
      //   let placementMatch = {
      //   $expr: {
      //     $and: [
      //       { $eq: ["$jobId", "$$jobId"] },
      //       { $eq: ["$candidateId", "$$candidateId"] },
      //     ],
      //   },
      // };

      // if (clientFilter?.addedBy) {
      //   if (clientFilter.addedBy.type === "IN") {
      //     placementMatch.addedBy = {
      //       $in: clientFilter.addedBy.value.map(Number),
      //     };
      //   } else {
      //     placementMatch.addedBy = Number(clientFilter.addedBy.value);
      //   }
      // }

      //   filter = [
      //     // 1️⃣ Optional: filter interview owner (if needed)
      //     ...(clientFilter?.addedBy
      //       ? [
      //           {
      //             $match:
      //               clientFilter.addedBy.type === "IN"
      //                 ? { addedBy: { $in: clientFilter.addedBy.value } }
      //                 : { addedBy: Number(clientFilter.addedBy.value) },
      //           },
      //         ]
      //       : []),

      //     // 2️⃣ Lookup candidates
      //     {
      //       $lookup: {
      //         from: "candidates",
      //         localField: "candidateId",
      //         foreignField: "uiid",
      //         as: "candidateId",
      //         pipeline: [
      //             {
      //         $match: placementMatch   // ✅ clean & safe
      //       },
      //           {
      //             $project: {
      //               uiid: 1,
      //               firstName: 1,
      //               lastName: 1,
      //               email: 1,
      //             },
      //           },
      //         ],
      //       },
      //     },
      //     { $unwind: "$candidateId" },

      //     // 3️⃣ Lookup jobs
      //     {
      //       $lookup: {
      //         from: "jobs",
      //         localField: "jobId",
      //         foreignField: "jobId",
      //         as: "jobId",
      //         pipeline: [
      //           {
      //             $lookup: {
      //               from: "companies",
      //               localField: "companyId",
      //               foreignField: "companyId",
      //               as: "companyId",
      //             },
      //           },
      //           {
      //             $unwind: {
      //               path: "$companyId",
      //               preserveNullAndEmptyArrays: false,
      //             },
      //           },
      //         ],
      //       },
      //     },
      //     { $unwind: "$jobId" },

      //     // 4️⃣ 🔥 Lookup placements (MAIN PART)
      //     {
      //       $lookup: {
      //         from: "placements",
      //         let: {
      //           jobId: "$jobId.jobId",
      //           candidateId: "$candidateId.uiid",
      //         },
      //         pipeline: [
      //           {
      //             $match: {
      //               $expr: {
      //                 $and: [
      //                   { $eq: ["$jobId", "$$jobId"] },
      //                   { $eq: ["$candidateId", "$$candidateId"] },
      //                 ],
      //               },
      //             },
      //           },

      //           // ✅ Filter by recruiter (PLACEMENT OWNER)
      //           ...(clientFilter?.addedBy
      //             ? [
      //                 {
      //                   $match:
      //                     clientFilter.addedBy.type === "IN"
      //                       ? {
      //                           addedBy: {
      //                             $in: clientFilter.addedBy.value,
      //                           },
      //                         }
      //                       : {
      //                           addedBy: Number(
      //                             clientFilter.addedBy.value
      //                           ),
      //                         },
      //                 },
      //               ]
      //             : []),

      //           {
      //             $project: {
      //               joiningDate: 1,
      //               employmentType: 1,
      //               workLocation: 1,
      //               addedBy: 1,
      //               _id: 0,
      //             },
      //           },
      //         ],
      //         as: "placementData",
      //       },
      //     },

      //     // 5️⃣ ✅ KEEP ONLY PLACED RECORDS
      //     {
      //       $unwind: {
      //         path: "$placementData",
      //         preserveNullAndEmptyArrays: false, // 🔥 critical
      //       },
      //     },

      //     // 6️⃣ Final projection
      //     {
      //       $project: {
      //         _id: 1,
      //         candidateId: 1,
      //         jobId: 1,
      //         placementData: 1,
      //         interviewDetails: 1,
      //         createdAt: 1,
      //       },
      //     },
      //   ];

      //   // 7️⃣ Pagination / Count
      //   if (isCount) {
      //     filter.push({ $count: "total" });
      //   } else {
      //     filter.push({ $skip: skip });
      //     filter.push({ $limit: limit });
      //   }

      //   break;
      // }
      case "BS_PLACED_BY_RECRUITER": {
        const isCount = clientFilter?.isCount === true;

        // 🔥 Build placement match safely
        let placementMatch = {
          $expr: {
            $and: [
              { $eq: ["$jobId", "$$jobId"] },
              { $eq: ["$candidateId", "$$candidateId"] },
            ],
          },
        };

        // ✅ Filter by placement recruiter
        if (clientFilter?.addedBy) {
          if (clientFilter.addedBy.type === "IN") {
            placementMatch.addedBy = {
              $in: clientFilter.addedBy.value.map(Number),
            };
          } else {
            placementMatch.addedBy = Number(clientFilter.addedBy.value);
          }
        }

        filter = [
          // ✅ Candidate lookup
          {
            $lookup: {
              from: "candidates",
              localField: "candidateId",
              foreignField: "uiid",
              as: "candidate",
            },
          },
          { $unwind: "$candidate" },

          // ✅ Job lookup
          {
            $lookup: {
              from: "jobs",
              localField: "jobId",
              foreignField: "jobId",
              as: "job",
              pipeline: [
                {
                  $lookup: {
                    from: "companies",
                    localField: "companyId",
                    foreignField: "companyId",
                    as: "companyId",
                  },
                },
                {
                  $unwind: {
                    path: "$companyId",
                    preserveNullAndEmptyArrays: true,
                  },
                },
              ],
            },
          },
          { $unwind: "$job" },

          // 🔥 Placement lookup (MAIN LOGIC)
          {
            $lookup: {
              from: "placements",
              let: {
                jobId: "$job.jobId",
                candidateId: "$candidate.uiid",
              },
              pipeline: [
                {
                  $match: placementMatch,
                },
                {
                  $project: {
                    uiid: 1,
                    joiningDate: 1,
                    employmentType: 1,
                    workLocation: 1,
                    addedBy: 1,
                    billRate: 1,
                    payRate: 1,
                    isPushedToWorkforce: 1,
                    _id: 0,
                  },
                },
              ],
              as: "placementData",
            },
          },

          // ✅ ONLY placed records
          {
            $unwind: {
              path: "$placementData",
              preserveNullAndEmptyArrays: false,
            },
          },

          // ✅ Final output
          // {
          //   $project: {
          //     _id: 1,
          //     candidate: {
          //       uiid: "$candidate.uiid",
          //       name: {
          //         $concat: [
          //           "$candidate.firstName",
          //           " ",
          //           "$candidate.lastName",
          //         ],
          //       },
          //       email: "$candidate.email",
          //     },
          //     job: {
          //       jobId: "$job.jobId",
          //       jobTitle: "$job.jobTitle",
          //     },
          //     placementData: 1,
          //     createdAt: 1,
          //   },
          // },
        ];

        // ✅ Count / Pagination
        if (isCount) {
          filter.push({ $count: "total" });
        } else {
          filter.push({ $skip: skip });
          filter.push({ $limit: limit });
        }

        break;
      }

      case "BS_INTERVIEW_DROPDOWN": {
        filter = [
          ...(clientFilter?.addedBy
            ? [
                {
                  $match:
                    clientFilter.addedBy.type === "IN"
                      ? {
                          addedBy: {
                            $in: clientFilter.addedBy.value.map(Number),
                          },
                        }
                      : {
                          addedBy: Number(clientFilter.addedBy.value),
                        },
                },
              ]
            : []),

          {
            $lookup: {
              from: "candidates",
              localField: "candidateId",
              foreignField: "uiid",
              as: "candidate",
              pipeline: [
                {
                  $project: {
                    uiid: 1,
                    firstName: 1,
                    lastName: 1,
                  },
                },
              ],
            },
          },
          { $unwind: "$candidate" },

          /* --------------------------------
     🔹 Search filter (BEFORE grouping for better performance)
  --------------------------------- */
          // ...(clientFilter?.all?.value?.trim()
          //   ? [
          //       {
          //         $match: {
          //           $or: [
          //             {
          //               "candidate.firstName": {
          //                 $regex: clientFilter.all.value.trim(),
          //                 $options: "i",
          //               },
          //             },
          //             {
          //               "candidate.lastName": {
          //                 $regex: clientFilter.all.value.trim(),
          //                 $options: "i",
          //               },
          //             },
          //           ],
          //         },
          //       },
          //     ]
          //   : []),
          ...(clientFilter?.all?.value?.trim()
            ? (() => {
                const val = clientFilter.all.value.trim();
                const words = val.split(/\s+/);

                if (words.length === 3) {
                  const [first, middle, last] = words;

                  return [
                    {
                      $match: {
                        $and: [
                          {
                            "candidate.firstName": {
                              $regex: first,
                              $options: "i",
                            },
                          },
                          {
                            "candidate.middleName": {
                              $regex: middle,
                              $options: "i",
                            },
                          },
                          {
                            "candidate.lastName": {
                              $regex: last,
                              $options: "i",
                            },
                          },
                        ],
                      },
                    },
                  ];
                }

                if (words.length === 2) {
                  const [first, second] = words;

                  return [
                    {
                      $match: {
                        $or: [
                          {
                            $and: [
                              {
                                "candidate.firstName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.lastName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                          {
                            $and: [
                              {
                                "candidate.firstName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.lastName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                          {
                            $and: [
                              {
                                "candidate.firstName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.middleName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                          {
                            $and: [
                              {
                                "candidate.middleName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.lastName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                        ],
                      },
                    },
                  ];
                }

                // ✅ SINGLE WORD SEARCH
                return [
                  {
                    $match: {
                      $or: [
                        {
                          "candidate.firstName": { $regex: val, $options: "i" },
                        },
                        {
                          "candidate.middleName": {
                            $regex: val,
                            $options: "i",
                          },
                        },
                        {
                          "candidate.lastName": { $regex: val, $options: "i" },
                        },
                      ],
                    },
                  },
                ];
              })()
            : []),
          /* --------------------------------
     🔹 Group by candidate to deduplicate
  --------------------------------- */
          {
            $group: {
              _id: "$candidate.uiid",
              uiid: { $first: "$candidate.uiid" },
              firstName: { $first: "$candidate.firstName" },
              lastName: { $first: "$candidate.lastName" },
            },
          },

          /* --------------------------------
     🔹 Project final dropdown shape
  --------------------------------- */
          {
            $project: {
              _id: 0,
              value: "$uiid",
              uiid: "$uiid",
              label: {
                $concat: ["$firstName", " ", "$lastName"],
              },
            },
          },
          { $sort: { label: 1 } },
          { $skip: skip || 0 },
          { $limit: limit || 10 },
        ];

        break;
      }

      case "BS_INTERVIEW_ROUND5_PLACEMENT_DROPDOWN": {
        filter = [
          {
            $match: {
              interviewDetails: {
                $elemMatch: {
                  // interviewRound: 5,
                  interviewStatus: 2,
                },
              },
            },
          },

          ...(clientFilter?.addedBy
            ? [
                {
                  $match:
                    clientFilter.addedBy.type === "IN"
                      ? {
                          addedBy: {
                            $in: clientFilter.addedBy.value.map(Number),
                          },
                        }
                      : {
                          addedBy: Number(clientFilter.addedBy.value),
                        },
                },
              ]
            : []),

          {
            $lookup: {
              from: "candidates",
              localField: "candidateId",
              foreignField: "uiid",
              as: "candidate",
              pipeline: [
                {
                  $project: {
                    uiid: 1,
                    firstName: 1,
                    lastName: 1,
                  },
                },
              ],
            },
          },
          { $unwind: "$candidate" },

          // ...(clientFilter?.all?.value?.trim()
          //   ? [
          //       {
          //         $match: {
          //           $or: [
          //             {
          //               "candidate.firstName": {
          //                 $regex: clientFilter.all.value.trim(),
          //                 $options: "i",
          //               },
          //             },
          //             {
          //               "candidate.lastName": {
          //                 $regex: clientFilter.all.value.trim(),
          //                 $options: "i",
          //               },
          //             },
          //           ],
          //         },
          //       },
          //     ]
          //   : []),
          ...(clientFilter?.all?.value?.trim()
            ? (() => {
                const val = clientFilter.all.value.trim();
                const words = val.split(/\s+/);

                // ✅ FULL NAME (first middle last)
                if (words.length === 3) {
                  const [first, middle, last] = words;

                  return [
                    {
                      $match: {
                        $and: [
                          {
                            "candidate.firstName": {
                              $regex: first,
                              $options: "i",
                            },
                          },
                          {
                            "candidate.middleName": {
                              $regex: middle,
                              $options: "i",
                            },
                          },
                          {
                            "candidate.lastName": {
                              $regex: last,
                              $options: "i",
                            },
                          },
                        ],
                      },
                    },
                  ];
                }

                // ✅ TWO WORD SEARCH
                if (words.length === 2) {
                  const [first, second] = words;

                  return [
                    {
                      $match: {
                        $or: [
                          {
                            $and: [
                              {
                                "candidate.firstName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.lastName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                          {
                            $and: [
                              {
                                "candidate.firstName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.lastName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                          {
                            $and: [
                              {
                                "candidate.firstName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.middleName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                          {
                            $and: [
                              {
                                "candidate.middleName": {
                                  $regex: first,
                                  $options: "i",
                                },
                              },
                              {
                                "candidate.lastName": {
                                  $regex: second,
                                  $options: "i",
                                },
                              },
                            ],
                          },
                        ],
                      },
                    },
                  ];
                }

                // ✅ SINGLE WORD SEARCH
                return [
                  {
                    $match: {
                      $or: [
                        {
                          "candidate.firstName": { $regex: val, $options: "i" },
                        },
                        {
                          "candidate.middleName": {
                            $regex: val,
                            $options: "i",
                          },
                        },
                        {
                          "candidate.lastName": { $regex: val, $options: "i" },
                        },
                      ],
                    },
                  },
                ];
              })()
            : []),

          {
            $group: {
              _id: "$candidate.uiid",
              uiid: { $first: "$candidate.uiid" },
              firstName: { $first: "$candidate.firstName" },
              lastName: { $first: "$candidate.lastName" },
            },
          },
          {
            $project: {
              _id: 0,
              value: "$uiid",
              uiid: "$uiid",
              label: {
                $concat: ["$firstName", " ", "$lastName"],
              },
            },
          },

          { $sort: { label: 1 } },
          { $skip: skip || 0 },
          { $limit: limit || 10 },
        ];

        break;
      }

      case "BS_RECRUITER_CANDIDATE_COUNT": {
        const recruiterIds = Array.isArray(value) ? value : [];
        // console.log("here is recruiter count", recruiterIds);

        if (!recruiterIds.length) {
          return ResponseHandler.error(
            10,
            400,
            "Recruiter IDs are required for candidate count",
          );
        }

        filter = [
          { $unwind: "$assignedBy" },
          {
            $match: {
              assignedBy: { $in: recruiterIds },
            },
          },
          {
            $group: {
              _id: "$assignedBy",
              count: { $sum: 1 },
            },
          },
        ];

        break;
      }

      case "BS_RECRUITER_DASHBOARD_MANAGER": {
        const recruiterId = Number(
          clientFilter?.reportTo?.value ??
            clientFilter?.reportTo?.$in ??
            clientFilter?.reportTo,
        );

        if (!recruiterId) {
          return ResponseHandler.error(10, 400, "Recruiter ID is missing");
        }

        const filterStages = [
          {
            $match: {
              reportTo: recruiterId, // match candidates where recruiter is assigned
            },
          },
          {
            $lookup: {
              from: "submissions",
              let: { candidateId: "$uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateId"] },
                        { $eq: ["$addedBy", recruiterId] },
                      ],
                    },
                  },
                },
                { $count: "count" },
              ],
              as: "submissions",
            },
          },
          {
            $lookup: {
              from: "interviews",
              let: { candidateId: "$uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateId"] },
                        { $eq: ["$addedBy", recruiterId] },
                      ],
                    },
                  },
                },
                { $count: "count" },
              ],
              as: "interviews",
            },
          },
          {
            $lookup: {
              from: "placements",
              let: { candidateId: "$uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateId"] },
                        { $eq: ["$addedBy", recruiterId] },
                      ],
                    },
                  },
                },
                { $count: "count" },
              ],
              as: "placements",
            },
          },
          {
            $project: {
              _id: 0,
              candidateId: "$uiid",
              candidateName: { $concat: ["$firstName", " ", "$lastName"] },
              submissionCount: {
                $ifNull: [{ $arrayElemAt: ["$submissions.count", 0] }, 0],
              },
              interviewCount: {
                $ifNull: [{ $arrayElemAt: ["$interviews.count", 0] }, 0],
              },
              placementCount: {
                $ifNull: [{ $arrayElemAt: ["$placements.count", 0] }, 0],
              },
              onProject: { $ifNull: ["$preferences.onProject", false] },
              onBench: { $ifNull: ["$preferences.onBench", false] },
            },
          },
        ];

        filter = filterStages;
        break;
      }

      case "ELEM_MATCH": {
        filter[key] = { $elemMatch: value };
        break;
      }

      // aggregation pipelines
      // case "AG_BIND": {
      //   let match = {
      //     $match: { [key]: { $regex: `^${value}`, $options: "i" } },
      //   };
      //   let project = (coll) => ({
      //     $project: {
      //       businessName: 1,
      //       uiid: 1,
      //       placements: 1,
      //       coll: { $literal: coll },
      //     },
      //   });
      //   filter = [
      //     match,
      //     project("Client"),
      //     {
      //       $unionWith: {
      //         coll: "vendors",
      //         pipeline: [match, project("Vendor")],
      //       },
      //     },
      //     { $sort: { [key]: 1 } },
      //     { $skip: skip },
      //     { $limit: limit },
      //   ];
      //   break;
      // }

      case "BS_MANAGER_RECRUITER_TREE": {
        filter = [
          {
            $match: {
              "role.type": 3,
              status: 1,
            },
          },

          {
            $lookup: {
              from: "userrefs",
              localField: "uiid",
              foreignField: "reportTo",
              as: "recruiters",
            },
          },

          {
            $addFields: {
              recruiters: {
                $filter: {
                  input: "$recruiters",
                  as: "rec",
                  cond: {
                    $and: [
                      { $eq: ["$$rec.role.type", 9] },
                      { $eq: ["$$rec.status", 1] },
                    ],
                  },
                },
              },
            },
          },

          {
            $project: {
              _id: 0,
              manager: {
                uiid: "$uiid",
                firstName: "$firstName",
                lastName: "$lastName",
                email: "$email",
                role: "$role",
              },
              recruiters: {
                uiid: 1,
                firstName: 1,
                lastName: 1,
                email: 1,
                reportTo: 1,
                role: 1,
              },
            },
          },
        ];
        break;
      }
      case "FIND_INTIGRATION_ACCESS": {
        const { value, category, categoryType, status, serviceType } =
          clientFilter[key];

        filter = [
          {
            $match: { userId: value, status: 1 },
          },
          {
            $lookup: {
              from: "integrationbs",
              localField: "integrationId",
              foreignField: "uiid",
              as: "integrationData",
            },
          },
          {
            $unwind: "$integrationData",
          },
          {
            $match: {
              "integrationData.category": category,
              ...(categoryType && { "integrationData.type": categoryType }),
              "integrationData.status": status,
              "integrationData.serviceType": serviceType,
            },
          },
          {
            $project: {
              _id: 0,
              uiid: 1,
              userId: 1,
              integrationId: 1,
              accessConfig: 1,
              "integrationData.name": 1,
              "integrationData.category": 1,
              "integrationData.type": 1,
              "integrationData.status": 1,
              "integrationData.serviceType": 1,
            },
          },
        ];
        break;
      }

      case "AG_INTERACTIONS_ACCESS_TO_INTEGRATION": {
        const filterdata = Array.isArray(value) ? value : [];
        let { userId } = clientFilter[key];
        const selectedFields =
          typeof select === "string" && select.trim()
            ? select.split(/\s+/).reduce((proj, field) => {
                proj[field] = 1;
                return proj;
              }, {})
            : null;
        const matchStage = {};
        for (const item of filterdata) {
          if (!item || typeof item !== "object") continue;
          const [key, val] = Object.entries(item)[0] || [];
          if (key && val !== undefined) {
            matchStage[`integration.${key}`] = val;
          }
        }
        if (userId) {
          matchStage.userId = userId;
        }
        filter = [
          {
            $match: {
              status: 1,
            },
          },
          {
            $lookup: {
              from: "integrationbs",
              localField: "integrationId",
              foreignField: "uiid",
              as: "integration",
            },
          },
          {
            $unwind: {
              path: "$integration",
              preserveNullAndEmptyArrays: false,
            },
          },
          {
            $match: matchStage,
          },
          ...(selectedFields
            ? [
                {
                  $project: {
                    ...selectedFields,
                    _id: 0, // optional: hide _id for API response consistency
                  },
                },
              ]
            : []),
          {
            $skip: Number.isInteger(skip) && skip >= 0 ? skip : 0,
          },
          {
            $limit: Number.isInteger(limit) && limit > 0 ? limit : 10,
          },
        ];
        break;
      }

      case "AG_INTERACTIONS_ACCESS_TO_INTEGRATION_EMAIL": {
        const { value, userId } = clientFilter[key];
        // value = [{category: 11}, {type: 7}, {status: 1}]

        // Extract each field from its own array item
        const filterArr = Array.isArray(value) ? value : [];
        const matchMap = {};
        for (const item of filterArr) {
          Object.assign(matchMap, item);
        }
        const { category, type, status } = matchMap;
        // Now: category=11, type=7, status=1, userId=327

        filter = [
          {
            $match: {
              category,
              type,
              status,
            },
          },
          {
            $lookup: {
              from: "integrationaccesses",
              let: { integrationUuid: "$uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$integrationId", "$$integrationUuid"] },
                        { $eq: ["$userId", userId] },
                        { $eq: ["$status", status] },
                      ],
                    },
                  },
                },
              ],
              as: "accessData",
            },
          },
          {
            $match: {
              "accessData.0": { $exists: true },
            },
          },
          { $unwind: "$accessData" },
          {
            $project: {
              _id: 0,
              email: 1,
              userId: "$accessData.userId",
              authId: 1
              
            },
          },
        ];

        break; // ← you were also missing this!
      }

      // case "AG_JOBBOARD_USERS_BS": {
      //   filter = {
      //     status: 1,
      //     $and: [
      //       {
      //         $or: [
      //           { "role.type": { $in: [1, 3, 9] } },
      //           { "role.module": { $in: [1] } },
      //         ],
      //       },
      //       {
      //         $or: [
      //           { firstName: { $regex: value, $options: "i" } },
      //           { lastName: { $regex: value, $options: "i" } },
      //         ],
      //       },
      //     ],
      //   };

      //   break;
      // }
      case "AG_JOBBOARD_USERS_BS": {
        const val = value?.trim();
        const words = val?.split(/\s+/);

        let nameCondition;

        if (words?.length === 2) {
          const [first, last] = words;

          nameCondition = {
            $or: [
              {
                $and: [
                  { firstName: { $regex: first, $options: "i" } },
                  { lastName: { $regex: last, $options: "i" } },
                ],
              },
              {
                $and: [
                  { firstName: { $regex: last, $options: "i" } },
                  { lastName: { $regex: first, $options: "i" } },
                ],
              },
            ],
          };
        } else {
          nameCondition = {
            $or: [
              { firstName: { $regex: val, $options: "i" } },
              { lastName: { $regex: val, $options: "i" } },
            ],
          };
        }

        filter = {
          status: 1,
          $and: [
            {
              $or: [
                { "role.type": { $in: [1, 3, 9] } },
                { "role.module": { $in: [1] } },
              ],
            },
            nameCondition,
          ],
        };
        break;
      }
      case "AG_CANDIDATES_AUTH_EMAILS": {
        const { value } = clientFilter[key];
        const { userId, category, type, status } = value?.[0] || {};
        const pipeline = [
          {
            $lookup: {
              from: "candidates",
              localField: "userId",
              foreignField: "uiid",
              as: "candidates",
            },
          },
          {
            $lookup: {
              from: "integrationbs",
              localField: "integrationId",
              foreignField: "uiid",
              as: "integrationId",
            },
          },
          {
            $unwind: {
              path: "$candidates",
              preserveNullAndEmptyArrays: false,
            },
          },
          {
            $unwind: {
              path: "$integrationId",
              preserveNullAndEmptyArrays: false,
            },
          },
        ];

        const match = {
          status: status,
          "integrationId.category": category,
          "integrationId.type": type,
          "integrationId.status": status,
        };

        // Apply assignedBy filter only if userId exists
        if (userId) {
          match["candidates.assignedBy"] = userId;
        }

        pipeline.push({ $match: match });

        pipeline.push({ $skip: skip }, { $limit: limit });

        filter = [pipeline];

        break;
      }
      case "AGR_JOBS_REPORTS": {
        const { value, userId, status = null } = clientFilter[key];
        const selectedFields =
          select && select.trim()
            ? select.split(" ").reduce((proj, field) => {
                proj[field] = 1;
                return proj;
              }, {})
            : null;
        const matchConditions =
          Array.isArray(userId) && userId.length > 0
            ? [{ $in: ["$addedBy", userId] }]
            : [];
        if (status !== null && status !== undefined && status !== "") {
          matchConditions.push({ $eq: ["$status", status] });
        }
        if (
          Array.isArray(value) &&
          value.length === 2 &&
          value[0] &&
          value[1]
        ) {
          const [startDate, endDate] = value;
          matchConditions.push({
            $and: [
              {
                $gte: [
                  { $dateToString: { format: "%Y-%m-%d", date: "$addedOn" } },
                  startDate,
                ],
              },
              {
                $lte: [
                  { $dateToString: { format: "%Y-%m-%d", date: "$addedOn" } },
                  endDate,
                ],
              },
            ],
          });
        }

        filter = [
          {
            $match: {
              $expr: { $and: matchConditions },
            },
          },
          {
            $lookup: {
              from: "companies",
              localField: "companyId",
              foreignField: "uiid",
              as: "company",
            },
          },
          { $unwind: "$company" },
          {
            $match: {
              "company.status": 1,
            },
          },
          ...(selectedFields ? [{ $project: selectedFields }] : []),
          { $skip: skip },
          { $limit: limit },
        ];
        break;
      }

      case "AG_EMAILACCOUNT_RECRUITERS": {
        const { value } = clientFilter[key];
        const email = value?.trim().toLowerCase();

        filter = [
          {
            $match: {
              $expr: {
                $eq: [{ $toLower: "$email" }, email],
              },
            },
          },

          {
            $lookup: {
              from: "userrefs",
              let: {
                accessUiids: {
                  $map: {
                    input: "$accessIds",
                    as: "a",
                    in: "$$a.uiid", // ✅ extract plain uiid numbers
                  },
                },
                accessIds: "$accessIds", // ✅ keep full array for isActive lookup later
              },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $in: ["$uiid", "$$accessUiids"], // ✅ FIXED: use accessUiids not accessIds.uiid
                    },
                  },
                },
                {
                  $project: {
                    uiid: 1,
                    firstName: 1,
                    lastName: 1,
                    email: "$email.primary",
                  },
                },
              ],
              as: "recruiters",
            },
          },

          {
            $unwind: {
              path: "$recruiters",
              preserveNullAndEmptyArrays: true,
            },
          },

          //  Join isActive from accessIds by matching uiid
          {
            $addFields: {
              accessInfo: {
                $arrayElemAt: [
                  {
                    $filter: {
                      input: "$accessIds",
                      as: "a",
                      cond: { $eq: ["$$a.uiid", "$recruiters.uiid"] }, // match by uiid
                    },
                  },
                  0, // take first matched element
                ],
              },
            },
          },

          {
            $project: {
              _id: 0,
              uiid: "$recruiters.uiid",
              name: {
                $concat: ["$recruiters.firstName", " ", "$recruiters.lastName"],
              },
              email: "$recruiters.email",
              status: "$accessInfo.isActive", //  now correctly returns isActive
            },
          },

          { $skip: skip || 0 },
          { $limit: limit || 25 },
        ];

        break;
      }

      case "AG_GET_ACCESSED_MAIL": {
        const loginUserId = clientFilter[key]?.value;

        const testDoc = mongoose.model("EmailAccount").findOne({}).lean();
        

        filter = [
          //  Updated to new schema — match by uiid AND isActive must be 1
          {
            $match: {
              accessIds: {
                $elemMatch: {
                  uiid: loginUserId, // match the user
                  isActive: { $eq: 1 }, // ✅ include only if isActive is 1
                },
              },
            },
          },

          ...(clientFilter[key]?.provider
            ? [
                {
                  $match: {
                    provider: clientFilter[key]?.provider,
                  },
                },
              ]
            : []),

          {
            $lookup: {
              from: "authtokens",
              localField: "email",
              foreignField: "email",
              as: "authTokenData",
            },
          },

          {
            $unwind: "$authTokenData",
          },

          {
            $match: {
              "authTokenData.isAuthenticated": 1,
            },
          },

          {
            $project: {
              uiid: 1,
              email: 1,
              name: 1,
            },
          },
        ];

        break;
      }

      case "AGR_SUBMISSION_REPORTS": {
        const { value, userId } = clientFilter[key];
        const selectedFields =
          select && select.trim()
            ? select.split(" ").reduce((proj, field) => {
                proj[field] = 1;
                return proj;
              }, {})
            : null;
        const matchConditions =
          Array.isArray(userId) && userId.length > 0
            ? [{ $in: ["$addedBy", userId] }]
            : [];
        let start, end;
        if (
          Array.isArray(value) &&
          value.length === 2 &&
          value[0] &&
          value[1]
        ) {
          const [startDate, endDate] = value;
          start = new Date(startDate);
          end = new Date(endDate);
          // start.setUTCHours(0, 0, 0, 0);
          end.setUTCHours(23, 59, 59, 999);
        }

        filter = [
          {
            $match: {
              createdAt: {
                $gte: start,
                $lte: end,
              },
              ...(matchConditions.length && {
                $expr: {
                  $and: matchConditions,
                },
              }),
            },
          },
          //       {
          //   $group: {
          //     _id: "$candidateId",
          //     // submissionCount: { $sum: 1 },
          //   },
          // },
          {
            // Group by candidateId to calculate submissionCount within the date range
            $group: {
              _id: "$candidateId",
              submissionCount: { $sum: 1 },
              // Preserve other fields you need from the submission documents
              addedBy: { $first: "$addedBy" },
              createdAt: { $first: "$createdAt" },
              dates: {
                $push: {
                  $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
                },
              },
            },
          },
          {
            // Convert the flat dates array into [{ date, count }] — aggData
            $addFields: {
              aggData: {
                $reduce: {
                  input: "$dates",
                  initialValue: [],
                  in: {
                    $let: {
                      vars: {
                        idx: { $indexOfArray: ["$$value.date", "$$this"] },
                      },
                      in: {
                        $cond: {
                          // Date not seen yet — append a new entry
                          if: { $eq: ["$$idx", -1] },
                          then: {
                            $concatArrays: [
                              "$$value",
                              [{ date: "$$this", count: 1 }],
                            ],
                          },
                          // Date already exists — increment its count
                          else: {
                            $map: {
                              input: "$$value",
                              as: "item",
                              in: {
                                $cond: {
                                  if: { $eq: ["$$item.date", "$$this"] },
                                  then: {
                                    date: "$$item.date",
                                    count: { $add: ["$$item.count", 1] },
                                  },
                                  else: "$$item",
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },

          {
            $lookup: {
              from: "candidates",
              localField: "_id",
              foreignField: "uiid",
              as: "candidateId",
            },
          },
          { $unwind: "$candidateId" },
          {
            $lookup: {
              from: "candidateversions",
              let: { candidateUiid: "$candidateId.uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateUiid"] },
                        { $eq: ["$isLatest", true] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    experiences: { $ifNull: ["$experiences", []] },
                  },
                },
                {
                  $addFields: {
                    latestExperience: { $arrayElemAt: ["$experiences", -1] },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    jobTitle: "$latestExperience.jobTitle",
                    location: "$latestExperience.location",
                  },
                },
              ],
              as: "candidateVersion",
            },
          },
          {
            $unwind: {
              path: "$candidateVersion",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $lookup: {
              from: "userrefs",
              localField: "addedBy",
              foreignField: "uiid",
              as: "user",
            },
          },
          {
            $unwind: {
              path: "$user",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $addFields: {
              addedBy: {
                $trim: {
                  input: {
                    $concat: [
                      { $ifNull: ["$user.firstName", ""] },
                      " ",
                      { $ifNull: ["$user.lastName", ""] },
                    ],
                  },
                },
              },
            },
          },
          {
            $project: {
              ...(selectedFields || {}),
              submissionCount: 1,
              aggData: 1,
              candidateVersion: 1,
              addedBy: 1,
            },
          },
          { $skip: skip },
          { $limit: limit },
        ];
        break;
      }

      case "AGR_PLACEMENT_REPORTS": {
        const { value, userId } = clientFilter[key];
        const selectedFields =
          select && select.trim()
            ? select.split(" ").reduce((proj, field) => {
                proj[field] = 1;
                return proj;
              }, {})
            : null;
        const matchConditions =
          Array.isArray(userId) && userId.length > 0
            ? [{ $in: ["$addedBy", userId] }]
            : [];
        let start, end;
        if (
          Array.isArray(value) &&
          value.length === 2 &&
          value[0] &&
          value[1]
        ) {
          const [startDate, endDate] = value;
          start = new Date(startDate);
          end = new Date(endDate);
          // start.setUTCHours(0, 0, 0, 0);
          end.setUTCHours(23, 59, 59, 999);
        }

        filter = [
          {
            $match: {
              createdAt: {
                $gte: start,
                $lte: end,
              },
            },
          },
          {
            $lookup: {
              from: "candidates",
              localField: "candidateId",
              foreignField: "uiid",
              as: "candidateId",
            },
          },
          { $unwind: "$candidateId" },
          {
            $lookup: {
              from: "jobs",
              localField: "jobId",
              foreignField: "uiid",
              as: "jobId",
            },
          },
          { $unwind: "$candidateId" },
          {
            $lookup: {
              from: "candidateversions",
              let: { candidateUiid: "$candidateId.uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateUiid"] },
                        { $eq: ["$isLatest", true] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    experiences: { $ifNull: ["$experiences", []] },
                  },
                },
                {
                  $addFields: {
                    latestExperience: { $arrayElemAt: ["$experiences", -1] },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    jobTitle: "$latestExperience.jobTitle",
                    location: "$latestExperience.location",
                  },
                },
              ],
              as: "candidateVersion",
            },
          },
          {
            $unwind: {
              path: "$candidateVersion",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $project: {
              ...(selectedFields || {}),
              candidateVersion: 1,
            },
          },
          { $skip: skip },
          { $limit: limit },
        ];
        break;
      }

      case "AGM_PLACEMENT_REPORTS": {
        const { value, userId } = clientFilter[key];
        const selectedFields =
          select && select.trim()
            ? select.split(" ").reduce((proj, field) => {
                proj[field] = 1;
                return proj;
              }, {})
            : null;
        const matchConditions =
          Array.isArray(userId) && userId.length > 0
            ? [{ $in: ["$addedBy", userId] }]
            : [];
        let start, end;
        if (
          Array.isArray(value) &&
          value.length === 2 &&
          value[0] &&
          value[1]
        ) {
          const [startDate, endDate] = value;
          start = new Date(startDate);
          end = new Date(endDate);
          // start.setUTCHours(0, 0, 0, 0);
          end.setUTCHours(23, 59, 59, 999);
        }

        filter = [
          {
            $match: {
              createdAt: {
                $gte: start,
                $lte: end,
              },
            },
          },
          {
            $lookup: {
              from: "candidates",
              localField: "candidateId",
              foreignField: "uiid",
              as: "candidateId",
            },
          },
          { $unwind: "$candidateId" },
          {
            $lookup: {
              from: "jobs",
              localField: "jobId",
              foreignField: "uiid",
              as: "jobId",
            },
          },
          { $unwind: "$candidateId" },
          {
            $lookup: {
              from: "candidateversions",
              let: { candidateUiid: "$candidateId.uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateUiid"] },
                        { $eq: ["$isLatest", true] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    experiences: { $ifNull: ["$experiences", []] },
                  },
                },
                {
                  $addFields: {
                    latestExperience: { $arrayElemAt: ["$experiences", -1] },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    jobTitle: "$latestExperience.jobTitle",
                    location: "$latestExperience.location",
                  },
                },
              ],
              as: "candidateVersion",
            },
          },
          {
            $unwind: {
              path: "$candidateVersion",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $project: {
              ...(selectedFields || {}),
              candidateVersion: 1,
            },
          },
          { $skip: skip },
          { $limit: limit },
        ];
        break;
      }

      case "AGR_INTERVIEWSCHEDULES_REPORTS":
      case "AGM_INTERVIEWSCHEDULES_REPORTS": {
        const { value, userId } = clientFilter[key];
        const selectedFields =
          select && select.trim()
            ? select.split(" ").reduce((proj, field) => {
                proj[field] = 1;
                return proj;
              }, {})
            : null;
        let start, end;
        if (Array.isArray(value) && value.length === 2) {
          start = new Date(value[0]);
          end = new Date(value[1]);

          start.setUTCHours(0, 0, 0, 0);
          end.setUTCHours(23, 59, 59, 999);
        }

        filter = [{ $unwind: "$interviewDetails" }];
        if (start && end) {
          filter.push({
            $match: {
              "interviewDetails.interviewDateTime": {
                $gte: start,
                $lte: end,
              },
            },
          });
        }
        if (Array.isArray(userId) && userId.length > 0) {
          filter.push({
            $match: {
              addedBy: { $in: userId },
            },
          });
        }
        filter.push({
          $addFields: {
            interviewDate: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$interviewDetails.interviewDateTime",
              },
            },
          },
        });
        filter.push({
          $group: {
            _id: {
              candidateId: "$candidateId",
              date: "$interviewDate",
            },
            count: { $sum: 1 },
          },
        });
        filter.push({
          $group: {
            _id: "$_id.candidateId",
            interviewCount: { $sum: "$count" },
            aggData: {
              $push: {
                date: "$_id.date",
                count: "$count",
              },
            },
          },
        });
        filter.push(
          {
            $lookup: {
              from: "candidates",
              localField: "_id",
              foreignField: "uiid",
              as: "candidateId",
            },
          },
          { $unwind: "$candidateId" },
        );
        filter.push(
          {
            $lookup: {
              from: "candidateversions",
              let: { candidateUiid: "$candidateId.uiid" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$candidateId", "$$candidateUiid"] },
                        { $eq: ["$isLatest", true] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    experiences: { $ifNull: ["$experiences", []] },
                  },
                },
                {
                  $addFields: {
                    latestExperience: { $arrayElemAt: ["$experiences", -1] },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    jobTitle: "$latestExperience.jobTitle",
                    location: "$latestExperience.location",
                  },
                },
              ],
              as: "candidateVersion",
            },
          },
          {
            $unwind: {
              path: "$candidateVersion",
              preserveNullAndEmptyArrays: true,
            },
          },
        );
        filter.push({
          $project: {
            ...(selectedFields || {}),
            interviewCount: 1,
            aggData: 1,
            candidateVersion: 1,
          },
        });

        filter.push({ $skip: skip });
        filter.push({ $limit: limit });

        break;
      }

      // will add more cases based on exact filter need from frontend
      default:
        console.log("Invalid filter operator type!!!", key, type, value);
        break;
    }
  }

  return filter;
}

export function populateCollection(
  collection,
  populate,
  selectedFields = null,
) {
  if (!populate) return null;

  let populateFields = populate.split(" ");
  let parseSelect = null;

  try {
    parseSelect = JSON.parse(selectedFields);
  } catch (error) {
    parseSelect = selectedFields;
  }

  let selection = populateFields
    .map((field, index) => {
      let config = populateConfig[collection]?.[field];

      if (!config) return null;

      // Build mongoose-compatible populate object
      let obj = {
        path: config.path,
        model: config.model,
      };

      // Add select field
      if (Array.isArray(parseSelect)) {
        obj.select = parseSelect[index] ?? config.select;
      } else if (typeof parseSelect === "string") {
        obj.select = parseSelect;
      } else if (config.select) {
        obj.select = config.select;
      }

      // Add optional fields only if they exist
      if (config.localField) obj.localField = config.localField;
      if (config.foreignField) obj.foreignField = config.foreignField;
      if (config.justOne !== undefined) obj.justOne = config.justOne;
      if (config.match) obj.match = config.match;
      if (config.populate) obj.populate = config.populate; // Add nested populate support

      return obj;
    })
    .filter(Boolean);

  if (!selection || selection.length === 0) return null;

  return selection;
}

export function buildUpdateData(clientFilter) {
  let payload = {};

  for (let key in clientFilter) {
    let { type, value } = clientFilter[key];

    switch (type) {
      case "SET": {
        payload["$set"] = flattenObject(value);
        break;
      }
      case "UNSET":
      case "PUSH":
      case "POP": {
        payload[`$${type.toLowerCase()}`] = value;
        break;
      }
      case "PULL": {
        payload["$pull"] = wrapIdWithObjectId(value);
        break;
      }
      // will add more cases based on exact filter need from frontend
      default:
        console.log("Invalid update operator type!!!", key, type, value);
        break;
    }
  }
  return payload;
}

export function buildBulkOps(clientPayload) {
  let payload = [];

  for (const key in clientPayload) {
    let { type, value } = clientPayload[key]; // value format is array of obj
    const { uiid, fil, ...rest } = value;

    switch (type) {
      case "UPDATEONE": {
        // payload = data.map(entry => {
        //   const fields = {};
        //   for (const key3 in entry) {
        //       if (entry[key3] !== undefined && key3 !== '_id') {
        //           fields[`${key2}.$[elem].${key3}`] = entry[key3];
        //       }
        //   };
        //   return {
        //       updateOne: {
        //           filter: { uiid: parseInt(uiid) },
        //           update: { $set: fields },
        //           arrayFilters: [{ 'elem._id': new Types.ObjectId(`${entry._id}`) }]
        //       }
        //   }
        // })
        // console.log({uiid, rest});
        payload.push({
          updateOne: {
            filter: buildFilters({ clientFilter: fil }),
            update: buildUpdateData([rest]),
          },
        });
        break;
      }
      case "UPDATEMANY": {
        payload.push({
          updateMany: {
            filter: buildFilters({ clientFilter: fil }),
            update: buildUpdateData([rest]),
          },
        });
        break;
      }
      default:
        console.log("Invalid bulkwrite operation type!!!", type, value);
        break;
    }
  }

  return payload;
}

export function parseProjection(fields) {
  if (!fields) return "";
  const AllFields = fields.trim().split(/\s+/);
  const projection = {};

  for (const field of AllFields) {
    if (field.startsWith("-")) {
      projection[field.slice(1)] = 0;
    } else {
      projection[field] = 1;
    }
  }

  return projection;
}
