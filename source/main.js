/**
 * @license
 * MIT License
 *
 * Copyright (c) 2020 Chaiwat Suwannarat
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

const {
  Client,
  GatewayIntentBits,
  Partials,
  PresenceUpdateStatus,
  ActivityType,
} = require("discord.js");
const { join } = require("node:path");
const { readdirSync, lstatSync } = require("node:fs");
const { Player, AudioFilters } = require("discord-player");
const {
  SoundCloudExtractor,
  SpotifyExtractor,
} = require("@discord-player/extractor");
const { YoutubeMixExtractor } = require("./integrations/youtubeMixExtractor");
const { DeezerExtractor } = require("discord-player-deezer");
const { initializeApp } = require("firebase/app");
const { getAuth, signInWithEmailAndPassword } = require("firebase/auth");
const { getDatabase, connectDatabaseEmulator } = require("firebase/database");
const { startScreen } = require("./utils/consoleUtils");
const { logger } = require("./utils/logUtils");
const { initializeMetrics } = require("./utils/metricsUtils");
const { updateChecker } = require("./integrations/updateChecker");
const i18next = require("i18next");
const Backend = require("i18next-fs-backend");
const configs = require("./configs/data");

// Start detecting working time
const startTime = new Date().getTime();

// Show start screen if in dev mode
if (
  process.env.npm_lifecycle_event &&
  process.env.npm_lifecycle_event === "dev"
)
  startScreen();

// Check configuration variables
logger.info("Checking configuration variables...");

if (configs.check_update.enable && !configs.check_update.releases_url)
  logger.warn(
    "CONF: The check_update.releases_url was not found in the configuration file.",
  );

for (const eventName in configs.logger) {
  const event = configs.logger[eventName];

  if (event.enable && !event.webhookURL)
    logger.warn(
      `CONF: The logger.${eventName}.webhookURL was not found in the configuration file.`,
    );
}

if (
  configs.monitoring.apiKey ||
  configs.monitoring.metricId ||
  configs.monitoring.pageId
) {
  if (!configs.monitoring.apiKey)
    logger.warn(
      "CONF: The monitoring.apiKey was not found in the environment.",
    );
  if (!configs.monitoring.metricId)
    logger.warn(
      "CONF: The monitoring.metricId was not found in the environment.",
    );
  if (!configs.monitoring.pageId)
    logger.warn(
      "CONF: The monitoring.pageId was not found in the environment.",
    );
}
if (configs.openai.enabled && !configs.openai.apiKey)
  logger.warn("CONF: The openai.apiKey was not found in the environment.");
if (!configs.open_weather_token)
  logger.warn("CONF: The open_weather_token was not found in the environment.");
if (!configs.test_guild)
  logger.warn("CONF: The test_guild was not found in the configuration file.");
if (!configs.translation.baseURL)
  logger.warn(
    "CONF: The translation.baseURL was not found in the environment.",
  );

try {
  if (!configs.server.apiKey)
    throw new Error("CONF: API_KEY It needs to be set up in the environment.");
  if (!configs.server.authDomain)
    throw new Error(
      "CONF: AUTH_DOMAIN It needs to be set up in the environment.",
    );
  if (!configs.server.databaseURL)
    throw new Error(
      "CONF: DATABASE_URL It needs to be set up in the environment.",
    );
  if (!configs.server.projectId)
    throw new Error(
      "CONF: PROJECT_ID It needs to be set up in the environment.",
    );
  if (!configs.server.storageBucket)
    throw new Error(
      "CONF: STORAGE_BUCKET It needs to be set up in the environment.",
    );
  if (!configs.server.messagingSenderId)
    throw new Error(
      "CONF: MESSAGING_SENDER_ID It needs to be set up in the environment.",
    );
  if (!configs.server.appId)
    throw new Error("CONF: APP_ID It needs to be set up in the environment.");
  if (!configs.server.measurementId)
    throw new Error(
      "CONF: MEASUREMENT_ID It needs to be set up in the environment.",
    );
  if (!configs.token)
    throw new Error("CONF: TOKEN It needs to be set up in the environment.");
} catch (error) {
  logger.error(
    error,
    "An error was encountered while verifying the configuration.",
  );
}

// Client setup
logger.info("Setting up the main system...");

const client = new Client({
  partials: [
    Partials.Channel,
    Partials.GuildMember,
    Partials.GuildScheduledEvent,
    Partials.Message,
    Partials.Reaction,
    Partials.SoundboardSound,
    Partials.ThreadMember,
    Partials.User,
  ],
  presence: {
    status: PresenceUpdateStatus.Idle,
    afk: true,
    activities: [{ name: "America Ya :D", type: ActivityType.Custom }],
  },
  intents: [
    GatewayIntentBits.DirectMessages,
    // - MESSAGE_CREATE
    // - MESSAGE_UPDATE
    // - MESSAGE_DELETE
    // - CHANNEL_PINS_UPDATE
    GatewayIntentBits.GuildExpressions,
    // - GUILD_EMOJIS_UPDATE
    // - GUILD_STICKERS_UPDATE
    // - GUILD_SOUNDBOARD_SOUND_CREATE
    // - GUILD_SOUNDBOARD_SOUND_UPDATE
    // - GUILD_SOUNDBOARD_SOUND_DELETE
    // - GUILD_SOUNDBOARD_SOUNDS_UPDATE
    GatewayIntentBits.GuildInvites,
    // - INVITE_CREATE
    // - INVITE_DELETE
    GatewayIntentBits.GuildMembers,
    // - GUILD_MEMBER_ADD
    // - GUILD_MEMBER_UPDATE
    // - GUILD_MEMBER_REMOVE
    // - THREAD_MEMBERS_UPDATE *
    GatewayIntentBits.GuildMessages,
    // - MESSAGE_CREATE
    // - MESSAGE_UPDATE
    // - MESSAGE_DELETE
    // - MESSAGE_DELETE_BULK
    GatewayIntentBits.GuildModeration,
    // - GUILD_AUDIT_LOG_ENTRY_CREATE
    // - GUILD_BAN_ADD
    // - GUILD_BAN_REMOVE
    GatewayIntentBits.GuildVoiceStates,
    // - VOICE_CHANNEL_EFFECT_SEND
    // - VOICE_STATE_UPDATE
    GatewayIntentBits.GuildWebhooks,
    // - WEBHOOKS_UPDATE
    GatewayIntentBits.Guilds,
    // - GUILD_CREATE
    // - GUILD_UPDATE
    // - GUILD_DELETE
    // - GUILD_ROLE_CREATE
    // - GUILD_ROLE_UPDATE
    // - GUILD_ROLE_DELETE
    // - CHANNEL_CREATE
    // - CHANNEL_UPDATE
    // - CHANNEL_DELETE
    // - CHANNEL_PINS_UPDATE
    // - THREAD_CREATE
    // - THREAD_UPDATE
    // - THREAD_DELETE
    // - THREAD_LIST_SYNC
    // - THREAD_MEMBER_UPDATE
    // - THREAD_MEMBERS_UPDATE *
    // - STAGE_INSTANCE_CREATE
    // - STAGE_INSTANCE_UPDATE
    // - STAGE_INSTANCE_DELETE
  ],
});

// Initialize i18next
logger.info("Loading language modules...");

try {
  i18next.use(Backend).init({
    debug: false,
    initImmediate: false,
    fallbackLng: "th",
    lng: "en-US",
    preload: readdirSync(join(__dirname, "locales")).filter((fileName) => {
      const joinedPath = join(join(__dirname, "locales"), fileName);
      const isDirectory = lstatSync(joinedPath).isDirectory();
      return isDirectory;
    }),
    backend: {
      loadPath: join(__dirname, "locales", "{{lng}}", "{{ns}}.json"),
    },
    interpolation: { escapeValue: false },
  });
} catch (error) {
  logger.error(error, "Error initializing i18next");
}

// Configure in client
logger.info("Adding data and handlers to the main system...");

client.mode = process.env.npm_lifecycle_event || "start";
client.configs = configs;
client.logger = logger;
client.i18n = i18next;
client.temp = {
  intervals: new Set(),
  listeners: new Map(),
  cache: {
    leaderboardUsers: new Set(),
    userProfiles: new Map(),
  },
  startup: {
    start: startTime,
    end: 0,
  },
};
client.guildSettings = new Map();

// The music player. Commands and handlers reach it through discord-player's
// hooks (useMainPlayer, useQueue) instead of a client property.
// Deezer only resolves metadata here: streaming it needs an account key, so
// its tracks are bridged to YouTube like Spotify's.
const player = new Player(client, {
  blockStreamFrom: [DeezerExtractor.identifier],
});

AudioFilters.defineBulk(
  Object.entries(client.configs.filters).map(([name, value]) => ({
    name,
    value,
  })),
);

initializeMetrics(client);

// Read the content file in the handlers.
client.logger.info("Loading all commands and events...");

const handlersPath = join(__dirname, "handlers");
const handlerFiles = readdirSync(handlersPath);

for (const handler of handlerFiles) {
  require(`${handlersPath}/${handler}`)(client);
}

const bootstrap = async () => {
  // YouTube tries its own streaming first and falls back to yt-dlp (through
  // youtube-dl-exec). Spotify and Deezer tracks bridge to it. Cookies of a
  // signed-in account let both play age-restricted videos.
  const { cookie, cookiePath } = client.configs.youtube;
  await player.extractors.register(YoutubeMixExtractor, {
    cookie: cookie || undefined,
    downloads: { ytdlp: { cookiePath: cookiePath || undefined } },
  });
  await player.extractors.register(SoundCloudExtractor, {});
  await player.extractors.register(SpotifyExtractor, {});
  await player.extractors.register(DeezerExtractor, {});

  // Checking for update from Github if in dev mode
  if (client.mode === "dev") await updateChecker();

  // Start connecting to the server.
  client.logger.info("Connecting to the backend and logging in...");

  const firebaseApp = initializeApp(client.configs.server);

  if (client.mode !== "start") {
    connectDatabaseEmulator(
      getDatabase(),
      client.configs.emulators.database.host,
      client.configs.emulators.database.port,
      {
        mockUserToken: {
          sub: "shioru-development",
          bot: true,
        },
      },
    );
    if (client.mode === "dev") {
      const { host, port } = client.configs.emulators.ui;
      client.logger.info(
        { url: `http://${host}:${port}` },
        "Firebase Emulator UI is available.",
      );
    }
  } else {
    const { email, password } = client.configs.auth;
    if (!email || !password)
      throw new Error(
        "AUTH_EMAIL and AUTH_PASSWORD are required in production.",
      );
    await signInWithEmailAndPassword(getAuth(firebaseApp), email, password);
  }

  // Start logging in and working
  await client.login(client.configs.token);
};

bootstrap().catch((error) => {
  client.logger.fatal(error, "Failed to bootstrap the main client.");
  process.exitCode = 1;
});
