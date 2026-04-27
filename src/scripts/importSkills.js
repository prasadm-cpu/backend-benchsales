// const { MongoClient } = require("mongodb");
import { MongoClient } from "mongodb";
// import { mongoUrl } from "./env.config.js"; 
import { mongoUrl } from "../configs/env.config.js";
import XLSX from "xlsx";
// const XLSX = require("xlsx");
// command fo rrun  node scripts/importSkills.js

const client = new MongoClient(mongoUrl);

async function run() {
  try {
    await client.connect();
    const db = client.db("resumeDB");
    const collection = db.collection("skills");

    // Optional: clear old data
    await collection.deleteMany({});

    // Read Excel
    const workbook = XLSX.readFile("./src/Assets/skills.xlsx");
    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    // Convert to JSON using header
    const data = XLSX.utils.sheet_to_json(sheet);

    const skillSet = new Set();

    data.forEach((row) => {
      if (!row.Skills) return;

      const skill = row.Skills.trim().toLowerCase();

      if (skill) {
        skillSet.add(skill);
      }
    });

    const finalSkills = Array.from(skillSet).map((skill) => ({
      skill: skill,
    }));

    if (finalSkills.length > 0) {
      await collection.insertMany(finalSkills);
    }

    // Index for fast lookup
    await collection.createIndex({ skill: 1 });

    console.log(`✅ Inserted ${finalSkills.length} unique skills`);
  } catch (err) {
    console.error(err);
  } finally {
    await client.close();
  }
}

run();
