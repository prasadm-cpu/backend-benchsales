export const buildAssignedByMatch = (filters = {}) => {
  const matchStage = {};

  if (filters?.assignedBy) {
    if (filters.assignedBy.type === "NONE") {
      matchStage.assignedBy = filters.assignedBy.value;
    }

    if (filters.assignedBy.type === "IN") {
        console.log("here inside")
      matchStage.assignedBy = { $in: filters.assignedBy.value };
    }
  }

  return matchStage;
};  

// export const buildAssignedByMatch = async (filters = {}) => {
//   const matchStage = {};

//   if (!filters?.assignedBy) return matchStage;
//   console.log({filters});
 
//   //  If role is MANAGER
// //   if (filters.assignedBy.value === 3) {
//     const managerUUID = filters.assignedBy.value;

//     // 1️ Find recruiters under manager
//     const recruiters = await UserRef.find(
//       { reportTo: managerUUID },
//       { _id: 1 }
//     );

//     const recruiterIds = recruiters.map(r => r._id);

//     // 2️ Include manager himself (optional)
//     recruiterIds.push(managerUUID);

//     // 3️ Match candidates assigned to them
//     matchStage.assignedBy = { $in: recruiterIds };
// //   }

//   // Existing logic (keep this if needed elsewhere)
//   if (filters.assignedBy.type === "IN") {
//     matchStage.assignedBy = { $in: filters.assignedBy.value };
//   }

//   if (filters.assignedBy.type === "NONE") {
//     matchStage.assignedBy = filters.assignedBy.value;
//   }

//   return matchStage;
// };



export const convertDateFilters = (pipeline = [], dateFields = []) => {
  if (!Array.isArray(pipeline)) return pipeline;

  return pipeline.map((stage) => {
    if (!stage?.$match) return stage;

    dateFields.forEach((field) => {
      const filter = stage.$match[field];

      if (!filter) return;

      if (filter.$gte && typeof filter.$gte === "string") {
        filter.$gte = new Date(filter.$gte);
      }

      if (filter.$lte && typeof filter.$lte === "string") {
        filter.$lte = new Date(filter.$lte);
      }

      if (filter.$gt && typeof filter.$gt === "string") {
        filter.$gt = new Date(filter.$gt);
      }

      if (filter.$lt && typeof filter.$lt === "string") {
        filter.$lt = new Date(filter.$lt);
      }
    });

    return stage;
  });
};