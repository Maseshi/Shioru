/**
 * Configuration
 * This is the entire bot configuration file.
 * Some items need to be configured to work properly.
 * It is recommended to look at the .env or .env.example files
 * to understand these values.
 */
const constants = require("./constants.json");
const emulators = require("./emulators.json");
const filters = require("./filters.json");
const logger = require("./logger.json");
const notification = require("./notification");
const sentance = require("./sentance.json");
const translation = require("./translation");

module.exports = {
  // Check bot updates from Github.
  check_update: {
    enable: true,
    releases_url: "https://api.github.com/repos/Maseshi/Shioru/releases/latest",
  },

  // The default for processing responses in chat.
  constants: constants,

  // Sentences used by the Fast Type game.
  sentance: sentance,

  // Music director.
  djs: {
    enable: false,
    only: false,
    roles: [],
    users: [],
  },

  // Firebase emulator suite
  // / This configuration should match the file. firebase.json in the emulators section
  // / if you don't have it yet. firebase.json, use "npm install -g firebase-tools",
  // / run "firebase init", then set up emulators.
  // / https://firebase.google.com/docs/emulator-suite
  emulators: emulators,

  // Filters for music.
  filters: filters,

  // Setup webhook logger
  logger: logger,

  // For checking performance.
  monitoring: {
    apiKey: process.env.MONITOR_API_KEY ?? "",
    metricId: process.env.MONITOR_METRIC_ID ?? "",
    pageId: process.env.MONITOR_PAGE_ID ?? "",
  },

  // Support notification alert
  notification: notification,

  // Setup OpenAI
  openai: {
    enabled: !["false", "0", "off", "no"].includes(
      (process.env.AI_ENABLED ?? "true").trim().toLowerCase(),
    ),
    apiKey: process.env.OPENAI_API_KEY ?? "",
    baseURL: process.env.OPENAI_BASE_URL ?? "https://api.openai.com",
    organization: process.env.OPENAI_ORGANIZATION ?? "",
    project: process.env.OPENAI_PROJECT ?? "",
  },

  // Setup Open Weather
  open_weather_token: process.env.OPEN_WEATHER_TOKEN ?? "",

  // We use Firebase to deploy databases to the system.
  server: {
    apiKey: process.env.API_KEY ?? "",
    authDomain: process.env.AUTH_DOMAIN ?? "",
    databaseURL: process.env.DATABASE_URL ?? "",
    projectId: process.env.PROJECT_ID ?? "",
    storageBucket: process.env.STORAGE_BUCKET ?? "",
    messagingSenderId: process.env.MESSAGING_SENDER_ID ?? "",
    appId: process.env.APP_ID ?? "",
    measurementId: process.env.MEASUREMENT_ID ?? "",
  },

  // Firebase Authentication account used by the bot in production.
  auth: {
    email: process.env.AUTH_EMAIL ?? "",
    password: process.env.AUTH_PASSWORD ?? "",
  },

  // Local Firebase traffic instrumentation. No metrics are written to Firebase.
  metrics: {
    enabled: process.env.METRICS_ENABLED !== "false",
    label: process.env.METRICS_LABEL ?? "default",
    intervalMs: Math.max(
      Number(process.env.METRICS_INTERVAL_MS) || 300000,
      10000,
    ),
  },

  // Discord ID of the team.
  team: {
    // For executing risky commands but does not have the same rights as the owner
    developer: [
      // '123456789101112131'
      // '131121110987654321'
    ],

    // For use in processing suspicious requests.
    owner: "618836889239158785",
  },

  // For setting application commands in test mode.
  test_guild: "1041689622897508372",

  // The bot token, which can be found on the Discord Developer page.
  token: process.env.TOKEN ?? "",

  // Setup Top.gg
  top_gg_token: process.env.TOP_GG_TOKEN ?? "",

  // Translation support locales
  translation: {
    baseURL: process.env.TRANSLATION_BASE_URL ?? "",
    locales: translation,
  },

  // YouTube account cookies, for age-restricted songs. See .env.example.
  youtube: {
    cookie: process.env.YOUTUBE_COOKIE ?? "",
    cookiePath: process.env.YOUTUBE_COOKIE_PATH ?? "",
  },
};
