import dotenv from "dotenv";

dotenv.config({ path: "./.env" });

// const nodeEnv = process.env.NODE_ENV;
const nodeEnv = (process.env.NODE_ENV || "production").toLowerCase();
const tokenSecret = process.env.JWT_SECRET;
const tokenExpiry = process.env.TOKEN_EXPIRY;
const hasDebug = process.env.DEBUG;
const runCron = process.env.RUN_CRON === "true";

// const env = {
//     local: process.env.NODE_ENV === 'local',
//     production: process.env.NODE_ENV === 'production',
//     staging: process.env.NODE_ENV === 'staging',
// };

const env = {
  local: nodeEnv === "local",
  production: nodeEnv === "production",
  staging: nodeEnv === "staging",
};

const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",")
  : [];
const aesKey = process.env.AES_KEY;
const environment = process.env.APOLLO_ENVIRONMENT;
const s2sSecret = process.env.S2S_SECRET;
const defaultPwd = process.env.DEFAULT_PASSWORD;

const port = env.production
  ? process.env.PRODUCTION_PORT
  : env.staging
    ? process.env.STAGING_PORT
    : process.env.LOCAL_PORT;

const mongoUrl = env.production
  ? process.env.PRODUCTION_DB_URI
  : env.staging
    ? process.env.STAGING_DB_URI
    : process.env.LOCAL_DB_URI;

const orgSecret = env.production
  ? String(process.env.PRODUCTION_ORGANIZATION_SECRET)
  : String(process.env.STAGING_ORGANIZATION_SECRET);

const masterEndpoint = env.production
  ? process.env.PRODUCTION_MASTER_ENDPOINT
  : env.staging
    ? process.env.STAGING_MASTER_ENDPOINT
    : process.env.LOCAL_MASTER_ENDPOINT;

// const backendDomain = (env.production || env.staging) ? process.env.BACKEND_DOMAIN : `http://localhost:${port}`;
const backendDomain =
  env.production || env.staging
    ? process.env.BACKEND_DOMAIN
    : `http://localhost:${port}`;

const awsCreds = {
  bucket: env.production
    ? process.env.PRODUCTION_AWS_BUCKET_NAME
    : process.env.STAGING_AWS_BUCKET_NAME,
  region: env.production
    ? process.env.PRODUCTION_AWS_REGION
    : process.env.STAGING_AWS_REGION,
  ssoProfile: process.env.AWS_SSO_PROFILE,
};

const awsWorkforceCreds = {
  bucket: env.production
    ? process.env.PRODUCTION_WORKFORCE_AWS_BUCKET_NAME
    : process.env.STAGING_WORKFORCE_AWS_BUCKET_NAME,
  region: env.production
    ? process.env.PRODUCTION_WORKFORCE_AWS_REGION
    : process.env.STAGING_WORKFORCE_AWS_REGION,
  ssoProfile: process.env.WORKFORCE_SSO_PROFILE,
};

const workforceApiUrl = env.production
  ? process.env.PRODUCTION_WORKFORCE_API_URL
  : env.staging
    ? process.env.STAGING_WORKFORCE_API_URL
    : process.env.LOCAL_WORKFORCE_API_URL;

const qbCreds = {
  id: env.production
    ? process.env.PRODUCTION_QB_CLIENT_ID
    : process.env.STAGING_QB_CLIENT_ID,
  secret: env.production
    ? process.env.PRODUCTION_QB_CLIENT_SECRET
    : process.env.STAGING_QB_CLIENT_SECRET,
  redirect: env.production
    ? process.env.PRODUCTION_QB_REDIRECT_URI
    : process.env.STAGING_QB_REDIRECT_URI,
  callback_redirect: env.production
    ? process.env.PRODUCTION_QB_CALLBACK_REDIRECT
    : process.env.STAGING_QB_CALLBACK_REDIRECT,
  environment: env.production
    ? process.env.PRODUCTION_QB_ENVIRONMENT
    : process.env.STAGING_QB_ENVIRONMENT,
  endpoint: env.production
    ? process.env.PRODUCTION_QB_ENDPOINT
    : process.env.STAGING_QB_ENDPOINT,
  webhook_secret: env.production
    ? process.env.PRODUCTION_QB_WEBHOOK_SECRET
    : process.env.STAGING_QB_WEBHOOK_SECRET,
};

const openAISecret = process.env.OPENAI_SECRET;

const apolloCreds = {
  redirect: (environment) =>
    environment === "production"
      ? process.env.PRODUCTION_APOLLO_REDIRECT_URI
      : process.env.STAGING_APOLLO_REDIRECT_URI,
  callback_redirect: (environment) =>
    environment === "production"
      ? process.env.PRODUCTION_APOLLO_CALLBACK_REDIRECT
      : process.env.STAGING_APOLLO_CALLBACK_REDIRECT,
  endpoint: (environment) =>
    environment === "production"
      ? process.env.PRODUCTION_APOLLO_ENDPOINT
      : process.env.STAGING_APOLLO_ENDPOINT,
  webhook_uri: (environment) =>
    environment === "production"
      ? process.env.PRODUCTION_APOLLO_WEBHOOK_URL
      : process.env.STAGING_APOLLO_WEBHOOK_URL,
};

// outlook integration urls
const outlookScopes = process.env.OUTLOOK_SCOPES_URL || "";
const outlookUserApi = process.env.OUTLOOK_USERS_API_URL || "";
const outlookLoginApi = process.env.OUTLOOK_LOGIN_URL || "";

//g-suite integration urls
const gmailGSuiteScopes = process.env.GSUITE_SCOPES_URL
  ? process.env.GSUITE_SCOPES_URL.replace(/[\[\]'"]/g, "")
      .split(",")
      .map((s) => s.trim())
  : [];

export {
  port,
  nodeEnv,
  env,
  corsOrigin,
  aesKey,
  runCron,
  defaultPwd,
  mongoUrl,
  tokenSecret,
  tokenExpiry,
  hasDebug,
  orgSecret,
  masterEndpoint,
  backendDomain,
  awsCreds,
  qbCreds,
  s2sSecret,
  openAISecret,
  apolloCreds,
  environment,
  outlookScopes,
  outlookUserApi,
  gmailGSuiteScopes,
  awsWorkforceCreds,
  workforceApiUrl,
};
