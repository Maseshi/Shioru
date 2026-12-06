const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const test = require("node:test");
const discordPlayer = require("discord-player");
const { requireWithMocks } = require("../helpers/requireWithMocks");

const { GuildQueueEvent } = discordPlayer;
const target = resolve(__dirname, "../../source/handlers/player.js");
const clientUtilsPath = require.resolve("../../source/utils/clientUtils");
const consoleUtilsPath = require.resolve("../../source/utils/consoleUtils");

const flush = () => new Promise((resolve) => setImmediate(resolve));

const setup = () => {
  const callbacks = new Map();
  const calls = { catchError: [], debug: [], errors: [], webhooks: [] };
  const handler = requireWithMocks(target, {
    "discord-player": {
      ...discordPlayer,
      useMainPlayer: () => ({
        events: { on: (event, callback) => callbacks.set(event, callback) },
      }),
    },
    [clientUtilsPath]: {
      changeLanguage: () => undefined,
      webhookSend: (...arguments_) => calls.webhooks.push(arguments_),
    },
    [consoleUtilsPath]: {
      catchError: async (...arguments_) => calls.catchError.push(arguments_),
    },
  });
  const client = {
    configs: { logger: { player: "webhook" } },
    i18n: { language: "en-US", t: (key, options) => ({ key, options }) },
    logger: {
      debug: (...arguments_) => calls.debug.push(arguments_),
      error: (...arguments_) => calls.errors.push(arguments_),
    },
  };
  handler(client);
  return { callbacks, calls };
};

const makeQueue = (send) => ({
  guild: { id: "guild" },
  metadata: { channel: { send } },
});
const track = { duration: "1:00", title: "Song", url: "https://song" };

test("PlayerStart announces the track in the queue's text channel", async () => {
  const { callbacks, calls } = setup();
  const sent = [];

  callbacks.get(GuildQueueEvent.PlayerStart)(
    makeQueue(async (message) => sent.push(message)),
    track,
  );
  await flush();

  assert.deepEqual(sent, [
    {
      key: "handlers.player.playSong.playing_song",
      options: { song_name: "Song", duration: "1:00" },
    },
  ]);
  assert.equal(calls.webhooks.length, 1);
});

test("AudioTracksAdd names the playlist and counts its tracks", async () => {
  const { callbacks } = setup();
  const sent = [];

  callbacks.get(GuildQueueEvent.AudioTracksAdd)(
    makeQueue(async (message) => sent.push(message)),
    [
      { ...track, playlist: { title: "Mix" } },
      { ...track, playlist: { title: "Mix" } },
    ],
  );
  await flush();

  assert.deepEqual(sent[0].options, { playlist_name: "Mix", amount: 2 });
});

test("notifications skip queues without a channel and log failed sends", async () => {
  const { callbacks, calls } = setup();
  const sendError = new Error("missing access");

  callbacks.get(GuildQueueEvent.PlayerFinish)(
    { guild: { id: "guild" }, metadata: null },
    track,
  );
  callbacks.get(GuildQueueEvent.PlayerFinish)(
    makeQueue(async () => Promise.reject(sendError)),
    track,
  );
  await flush();

  assert.equal(calls.errors.length, 1);
  assert.equal(calls.errors[0][0].err, sendError);
});

test("player errors are reported with the failing track", async () => {
  const { callbacks, calls } = setup();
  const error = new Error("ffmpeg failed");

  callbacks.get(GuildQueueEvent.PlayerError)(makeQueue(), error, track);
  callbacks.get(GuildQueueEvent.Error)(makeQueue(), error);
  await flush();

  assert.equal(calls.catchError.length, 2);
  assert.equal(calls.catchError[0][3], error);
  assert.equal(calls.webhooks.length, 2);
});

test("queue debug output goes to the logger, not the webhook", () => {
  const { callbacks, calls } = setup();

  callbacks.get(GuildQueueEvent.Debug)(makeQueue(), "buffering");

  assert.deepEqual(calls.debug, [[{ guild: "guild" }, "buffering"]]);
  assert.equal(calls.webhooks.length, 0);
});
