import { google } from "googleapis";
import fs from "fs";



const clientID = process.env.GMAIL_CLIENT_ID || ""
const clientSecret = process.env.GMAIL_CLIENT_SECRET || ""
const redirectUri = process.env.GMAIL_REDIRECT_URI || ""


console.log("googleAuth.js loaded with:", {
  clientID,
  hasSecret: !!clientSecret,
  redirectUri,
});

export const googleClient = new google.auth.OAuth2(
  clientID,
  clientSecret,
  redirectUri
);