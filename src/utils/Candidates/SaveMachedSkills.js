// export const saveMatchedSkills = async (skills = []) => {
//   try {
//     if (!skills.length) return;

//     await client.connect();
//     const db = client.db();

//     const bulk = skills.map((skill) => ({
//       updateOne: {
//         filter: { name: skill },
//         update: { $set: { name: skill } },
//         upsert: true,
//       },
//     }));

//     await db.collection("skills").bulkWrite(bulk);
//   } catch (err) {
//     console.log("Error saving skills:", err);
//   }
// };