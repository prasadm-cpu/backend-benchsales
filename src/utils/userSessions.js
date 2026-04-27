import mongoose from "mongoose";
let userSessions = [];

function normalize(v) {
  return String(v || "").trim().toLowerCase();
}

async function addUserSession(session) {
  if (!session?.userId || !session?.deviceType) {
    return;
  }
  const index = userSessions.findIndex(s =>
    normalize(s.userId) === normalize(session.userId) &&
    normalize(s.deviceType) === normalize(session.deviceType)
  );
  if (index === -1) {
    userSessions.push({
      ...session,
      lastActive: new Date()
    });
  } else {
    userSessions[index] = {
      ...userSessions[index],
      ...session,
      lastActive: new Date()
    };
  }
}

async function updateUserSession() {
  const flexCollection = mongoose.connection.collection("userrefs");
  const selectSessions = await flexCollection.find({}).toArray();
  for (let i = 0; i < selectSessions.length; i++) {
    if (selectSessions[i]?.sessions?.length) {
      userSessions.push(...selectSessions[i].sessions);
    }
  }
  return userSessions;
}

async function chekUserSession({ userId, deviceType, sessionToken }) {
  try {
  const safeToken = sessionToken?.trim();
  if (!userId || !deviceType || !safeToken) {
      return { status: "SKIP" };
    }
    const session =userSessions.find(s =>
    normalize(s.userId) === normalize(userId) &&
    normalize(s.deviceType) === normalize(deviceType) &&
    String(s.sessionToken)?.trim() === String(safeToken)
  );
  if (!session) {
      return { status: "INVALID" };
    }
    return { status: "VALID", session };
  } catch (error) {
    return { status: "INVALID" }; // Fail safe
  }
}

export { addUserSession, updateUserSession, chekUserSession };