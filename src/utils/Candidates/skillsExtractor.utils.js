// import { MongoClient } from "mongodb";
// // import { mongoUrl } from "./env.config.js";
// // import
// import { mongoUrl } from "../../configs/env.config";

// const uri =
//   "mongodb+srv://benchSales:benchSales%40123@cluster0.rmpakmm.mongodb.net/benchsales_local";

// const client = new MongoClient(mongoUrl);

// let skillSet = new Set();
// let maxWords = 1;
// let loaded = false;

// export const loadSkills = async () => {
//   if (loaded) return;

//   await client.connect();

//   const db = client.db("benchsales_local");
//   const skills = await db
//     .collection("skills")
//     .find({}, { projection: { skill: 1, _id: 0 } })
//     .toArray();

//   skills.forEach((s) => {
//     const skill = String(s.skill || "").toLowerCase().trim();
//     if (!skill) return;

//     skillSet.add(skill);

//     const count = skill.split(" ").length;
//     if (count > maxWords) maxWords = count;
//   });

//   loaded = true;
// };

// const tokenize = (text = "") =>
//   text
//     .toLowerCase()
//     .replace(/[^a-z0-9+#.]/g, " ")
//     .replace(/\s+/g, " ")
//     .trim()
//     .split(" ");

// export const extractSkillsFromText = (text = "") => {
//   const tokens = tokenize(text);
//   const matched = new Set();

//   for (let i = 0; i < tokens.length; i++) {
//     let phrase = "";

//     for (let j = 0; j < maxWords && i + j < tokens.length; j++) {
//       phrase = phrase ? phrase + " " + tokens[i + j] : tokens[i + j];

//       if (skillSet.has(phrase)) matched.add(phrase);
//     }
//   }

//   return [...matched];
// };

import { MongoClient } from "mongodb";
import mongoose from "mongoose";
import { mongoUrl } from "../../configs/env.config.js";

const client = new MongoClient(mongoUrl);

let skillSet = new Set();
let maxWords = 1;
let loaded = false;

export const loadSkills = async () => {

  if (loaded) return;

  await client.connect();

  const db = client.db();

  const skills = await db
    .collection("skills")
    .find({}, { projection: { name: 1, _id: 0 } })
    .toArray();

  // console.log(skills,"dddddddddddddddddddddddddddddddddddddddddddddddddddddddd")

  skills.forEach((s) => {
    const skill = String(s.name || "")
      .toLowerCase()
      .trim();
    if (!skill) return;

    skillSet.add(skill);

    const count = skill.split(" ").length;
    if (count > maxWords) maxWords = count;

    // console.log(skills,"dddddddddddddddddddddddddddddddddddddddddddddddddddddddd")
  });

  loaded = true;

  //   console.log(`Skills loaded: ${skillSet.size}`);
};

const tokenize = (text = "") =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9+#.]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ");

export const extractSkillsFromText = (text = "") => {
  const tokens = tokenize(text);
  const matched = new Set();

  for (let i = 0; i < tokens.length; i++) {
    let phrase = "";

    for (let j = 0; j < maxWords && i + j < tokens.length; j++) {
      phrase = phrase ? phrase + " " + tokens[i + j] : tokens[i + j];

      if (skillSet.has(phrase)) matched.add(phrase);
    }
  }

  
  return [...matched];
};

export const saveMatchedSkills = async (skills = []) => {
  try {
    if (!skills.length) return;

    await client.connect();
    const db = client.db();

    const bulk = skills.map((skill) => ({
      updateOne: {
        filter: { name: skill },
        update: { $set: { name: skill } },
        upsert: true,
      },
    }));

    await db.collection("skills").bulkWrite(bulk);
  } catch (err) {
    console.log("Error saving skills:", err);
  }
};
