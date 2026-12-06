const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { describe, it } = require("node:test");
const discordPlayer = require("discord-player");
const { requireWithMocks } = require("../helpers/requireWithMocks");

const { QueueRepeatMode } = discordPlayer;

const makeTrack = (title, overrides = {}) => ({
  duration: "2:00",
  durationMS: 120_000,
  requestedBy: { id: "owner" },
  title,
  url: `https://music.example/${title}`,
  ...overrides,
});

// A stand-in for discord-player's GuildQueue that records every call.
const makeQueue = (calls, overrides = {}) => {
  const {
    history = [makeTrack("previous")],
    node = {},
    paused = false,
    upcoming = [makeTrack("second"), makeTrack("third")],
    ...rest
  } = overrides;

  return {
    currentTrack: makeTrack("first"),
    delete: () => calls.push(["delete"]),
    addTrack: (track) => calls.push(["addTrack", track]),
    history: {
      isEmpty: () => history.length === 0,
      previous: async () => calls.push(["previous"]),
      tracks: { toArray: () => history },
    },
    id: "guild-id",
    node: {
      isPaused: () => paused,
      pause: () => calls.push(["pause"]),
      remove: (index) => {
        calls.push(["remove", index]);
        return upcoming[index];
      },
      resume: () => calls.push(["resume"]),
      seek: async (ms) => calls.push(["seek", ms]),
      setVolume: (volume) => calls.push(["setVolume", volume]),
      skip: () => calls.push(["skip"]),
      skipTo: (index) => calls.push(["skipTo", index]),
      volume: 50,
      ...node,
    },
    repeatMode: QueueRepeatMode.OFF,
    setRepeatMode: (mode) => calls.push(["setRepeatMode", mode]),
    tracks: {
      map: (fn) => upcoming.map(fn),
      shuffle: () => calls.push(["shuffle"]),
      size: upcoming.length,
      toArray: () => upcoming,
    },
    ...rest,
  };
};

const makeInteraction = ({
  djs = { enable: false, only: false, roles: [], users: [] },
  meChannel = null,
  options = {},
  userId = "owner",
  voiceChannel = null,
} = {}) => {
  const replies = [];
  const interaction = {
    channel: { id: "text-channel" },
    client: {
      configs: { djs, metrics: { enabled: false, label: "music-test" } },
      guildSettings: new Map(),
      i18n: { t: (key) => key },
      temp: { listeners: new Map() },
      user: { id: "bot" },
    },
    deferReply: async () => undefined,
    editReply: async (payload) => {
      replies.push(payload);
      return payload;
    },
    guild: {
      id: "guild-id",
      members: { me: { voice: { channel: meChannel } } },
    },
    guildId: "guild-id",
    member: {
      roles: { cache: [] },
      voice: { channel: voiceChannel },
    },
    options: {
      getBoolean: (name) => options[name] ?? null,
      getChannel: (name) => options[name] ?? null,
      getInteger: (name) => options[name] ?? null,
      getString: (name) => options[name] ?? null,
    },
    reply: async (payload) => {
      replies.push(payload);
      return payload;
    },
    user: {
      displayAvatarURL: () => "https://avatar.example",
      id: userId,
      username: "tester",
    },
  };
  interaction.client.guildSettings.set(interaction.guildId, { djs });

  return { interaction, replies };
};

/**
 * Loads a music command with discord-player's hooks pointed at test doubles.
 * `queue` is what useQueue returns (pass null for no queue); `overrides`
 * shapes the default queue.
 */
const setup = (
  name,
  { overrides, player = {}, queue, ...interactionOptions } = {},
) => {
  const calls = [];
  const activeQueue = queue === undefined ? makeQueue(calls, overrides) : queue;
  const command = requireWithMocks(
    resolve(__dirname, `../../source/commands/music/${name}`),
    {
      "discord-player": {
        ...discordPlayer,
        useMainPlayer: () => player,
        useQueue: () => activeQueue,
      },
    },
  );

  return {
    calls,
    command,
    queue: activeQueue,
    ...makeInteraction(interactionOptions),
  };
};

const run = async (name, options) => {
  const state = setup(name, options);
  await state.command.execute(state.interaction);
  return state;
};

describe("music command behavior", () => {
  const queueCommands = [
    "jump",
    "loop",
    "pause",
    "previous",
    "related",
    "remove",
    "resume",
    "seek",
    "shuffle",
    "skip",
    "stop",
    "volume",
  ];

  for (const name of queueCommands) {
    it(`${name} rejects when there is no active queue`, async () => {
      const { replies } = await run(name, { queue: null });

      assert.deepEqual(replies, [`commands.${name}.no_queue`]);
    });
  }

  const simpleSuccesses = [
    ["pause", "pause", "commands.pause.paused"],
    ["previous", "previous", "commands.previous.previous"],
    ["resume", "resume", "commands.resume.resumed", { paused: true }],
    ["shuffle", "shuffle", "commands.shuffle.now_shuffle"],
    ["skip", "skip", "commands.skip.skipped"],
    ["stop", "delete", "commands.stop.stopped"],
  ];

  for (const [name, method, reply, overrides = {}] of simpleSuccesses) {
    it(`${name} invokes the queue and confirms success`, async () => {
      const { calls, replies } = await run(name, { overrides });

      assert.equal(calls[0][0], method);
      assert.equal(replies.at(-1), reply);
    });
  }

  it("loop sets the requested mode, including autoplay", async () => {
    const queueMode = await run("loop", {
      options: { mode: QueueRepeatMode.QUEUE },
    });
    const autoplay = await run("loop", {
      options: { mode: QueueRepeatMode.AUTOPLAY },
    });

    assert.deepEqual(queueMode.calls[0], [
      "setRepeatMode",
      QueueRepeatMode.QUEUE,
    ]);
    assert.equal(queueMode.replies[0], "commands.loop.looped");
    assert.deepEqual(autoplay.calls[0], [
      "setRepeatMode",
      QueueRepeatMode.AUTOPLAY,
    ]);
  });

  it("previous rejects an empty history", async () => {
    const { calls, replies } = await run("previous", {
      overrides: { history: [] },
    });

    assert.equal(calls.length, 0);
    assert.deepEqual(replies, ["commands.previous.no_previous_song_queue"]);
  });

  it("pause and resume reject commands that would not change state", async () => {
    const paused = await run("pause", { overrides: { paused: true } });
    const playing = await run("resume", { overrides: { paused: false } });

    assert.deepEqual(paused.replies, ["commands.pause.not_paused"]);
    assert.deepEqual(playing.replies, ["commands.resume.now_playing"]);
  });

  it("DJ mode protects the queue owner and DJ-only operations", async () => {
    const protectedQueue = await run("skip", {
      djs: { enable: true, only: false, roles: [], users: [] },
      userId: "other-user",
    });
    const djOnly = await run("skip", {
      djs: { enable: true, only: true, roles: [], users: [] },
      overrides: { repeatMode: QueueRepeatMode.AUTOPLAY },
      userId: "other-user",
    });

    assert.deepEqual(protectedQueue.replies, ["commands.skip.not_owner"]);
    assert.deepEqual(djOnly.replies, ["commands.skip.not_a_dj"]);
    assert.equal(protectedQueue.calls.length, 0);
    assert.equal(djOnly.calls.length, 0);
  });

  it("volume reports the current value and applies a requested value", async () => {
    const current = await run("volume");
    const changed = await run("volume", { options: { percent: 75 } });

    assert.equal(current.replies[0], "commands.volume.this_volume");
    assert.deepEqual(changed.calls[0], ["setVolume", 75]);
    assert.equal(changed.replies[0], "commands.volume.adjusted");
  });

  it("seek validates duration, seeks in milliseconds, and handles errors", async () => {
    const tooFar = await run("seek", { options: { second: 120 } });
    const valid = await run("seek", { options: { second: 30 } });
    const failed = await run("seek", {
      options: { second: 30 },
      overrides: {
        node: {
          seek: async () => {
            throw new Error("queue ended");
          },
        },
      },
    });

    assert.equal(tooFar.replies[0], "commands.seek.too_much");
    assert.deepEqual(valid.calls[0], ["seek", 30_000]);
    assert.equal(failed.replies[0], "commands.seek.no_queue");
  });

  it("jump validates the position and skips to the zero-based track", async () => {
    const tooFar = await run("jump", { options: { number: 3 } });
    const valid = await run("jump", { options: { number: 2 } });
    const failed = await run("jump", {
      options: { number: 2 },
      overrides: {
        node: {
          skipTo: () => {
            throw new Error("cannot jump");
          },
        },
      },
    });

    assert.equal(tooFar.replies[0], "commands.jump.too_much");
    assert.deepEqual(valid.calls[0], ["skipTo", 1]);
    assert.equal(failed.replies[0], "commands.jump.can_not_jump");
  });

  it("remove validates the position and removes the selected track", async () => {
    const tooFar = await run("remove", { options: { number: 3 } });
    const valid = await run("remove", { options: { number: 1 } });

    assert.equal(tooFar.replies[0], "commands.remove.too_much");
    assert.deepEqual(valid.calls[0], ["remove", 0]);
    assert.equal(valid.replies[0], "commands.remove.removed");
  });

  it("related adds a related track that is not already queued", async () => {
    const calls = [];
    const queued = makeTrack("second");
    const fresh = makeTrack("fresh");
    const queue = makeQueue(calls, {
      currentTrack: makeTrack("first", {
        extractor: {
          getRelatedTracks: async () => ({ tracks: [queued, fresh] }),
        },
      }),
    });
    const added = setup("related", { queue });
    await added.command.execute(added.interaction);

    const missing = await run("related");

    assert.deepEqual(calls[0], ["addTrack", fresh]);
    assert.deepEqual(fresh.requestedBy, added.interaction.user);
    assert.equal(added.replies[0], "commands.related.added_related_song");
    assert.equal(missing.replies[0], "handlers.player.noRelated.no_related");
  });

  it("join requires a voice channel and connects explicit or member channels", async () => {
    const connected = [];
    const queue = {
      connect: async (channel) => connected.push(channel),
      currentTrack: null,
    };
    const memberChannel = { id: "voice-one" };
    const explicitChannel = { id: "voice-two" };

    const missing = await run("join", { queue: null });
    const fromMember = await run("join", {
      queue,
      voiceChannel: memberChannel,
    });
    const explicit = await run("join", {
      options: { channel: explicitChannel },
      queue,
    });

    assert.equal(missing.replies[0], "commands.join.not_in_channel");
    assert.deepEqual(connected, [memberChannel, explicitChannel]);
    assert.equal(fromMember.replies[0], "commands.join.joined");
    assert.equal(explicit.replies[0], "commands.join.channel_joined");
  });

  it("join creates a queue when none exists and drops it if connecting fails", async () => {
    const created = [];
    let deleted = false;
    const player = {
      nodes: {
        create: (guild, options) => {
          created.push(options);
          return {
            connect: async () => {
              throw new Error("timed out");
            },
            delete: () => {
              deleted = true;
            },
          };
        },
      },
    };
    const state = setup("join", {
      player,
      queue: null,
      voiceChannel: { id: "voice-one" },
    });

    await assert.rejects(
      () => state.command.execute(state.interaction),
      /timed out/,
    );
    assert.equal(created[0].metadata.channel, state.interaction.channel);
    assert.equal(deleted, true);
  });

  it("leave rejects missing queues and deletes an active one", async () => {
    const missing = await run("leave", { queue: null });
    const active = await run("leave", {
      meChannel: { guild: { id: "guild-id" }, id: "voice-one" },
    });

    assert.equal(missing.replies[0], "commands.leave.not_in_any_channel");
    assert.deepEqual(active.calls[0], ["delete"]);
    assert.equal(active.replies[0], "commands.leave.now_leave");
  });

  it("lyrics searches LRCLIB, trims long lyrics, and reports misses", async () => {
    const queries = [];
    const lyricsPlayer = (results) => ({
      lyrics: {
        search: async (params) => {
          queries.push(params);
          return results;
        },
      },
    });

    const found = await run("lyrics", {
      player: lyricsPlayer([
        {
          artistName: "Artist",
          plainLyrics: "x".repeat(5000),
          trackName: "Song",
        },
      ]),
      overrides: {
        currentTrack: makeTrack("first", {
          author: "Band",
          cleanTitle: "first",
        }),
      },
    });
    const missing = await run("lyrics", {
      options: { name: "unknown song" },
      player: lyricsPlayer([]),
      queue: null,
    });
    const noQueue = await run("lyrics", { queue: null });

    const embed = found.replies[0].embeds[0].data;
    assert.deepEqual(queries, [{ q: "first Band" }, { q: "unknown song" }]);
    assert.equal(embed.title, "Song - Artist");
    assert.ok(embed.description.length <= 4096);
    assert.match(
      missing.replies[0].embeds[0].data.description,
      /can_not_find_lyrics/,
    );
    assert.deepEqual(noQueue.replies, ["commands.lyrics.no_queue"]);
  });

  it("filter autocomplete completes the last comma-separated name", async () => {
    const complete = async (subcommand, focused, enabled = ["bassboost"]) => {
      const { command, interaction } = setup("filter", {
        overrides: { filters: { ffmpeg: { filters: enabled } } },
      });
      let choices;
      interaction.options.getSubcommand = () => subcommand;
      interaction.options.getFocused = () => focused;
      interaction.respond = async (value) => (choices = value);
      await command.autocomplete(interaction);
      return choices.map((choice) => choice.value);
    };

    const all = await complete("set", "");
    assert.equal(all.length, 25);
    assert.deepEqual(await complete("set", "nightc"), ["nightcore"]);
    assert.deepEqual(await complete("set", "nightcore, vapor"), [
      "nightcore, vaporwave",
    ]);
    assert.ok(!(await complete("add", "bass")).includes("bassboost"));
    assert.deepEqual(await complete("remove", ""), ["bassboost"]);
    assert.deepEqual(await complete("remove", "bassboost, "), []);
  });

  it("queue keeps every button row within Discord's limit of 5", async () => {
    const handlers = {};
    const { command, interaction, replies } = setup("queue", {
      overrides: {
        currentTrack: makeTrack("first", {
          requestedBy: {
            displayAvatarURL: () => "https://avatar.example",
            id: "owner",
            username: "owner",
          },
        }),
        estimatedDuration: 0,
        filters: { ffmpeg: { filters: [] } },
        metadata: { createdTimestamp: new Date() },
        node: { getTimestamp: () => null },
      },
      player: { events: { off: () => undefined, on: () => undefined } },
    });
    interaction.channel.createMessageComponentCollector = () => ({
      on: (event, handler) => (handlers[event] = handler),
      resetTimer: () => undefined,
    });

    await command.execute(interaction);
    await handlers.end();

    const rows = replies[0].components.map((row) => row.toJSON().components);
    assert.ok(
      rows.flat().some((button) => button.custom_id === "music_previous"),
    );
    assert.equal(rows.flat().length, 6);
    for (const row of rows) assert.ok(row.length <= 5);
  });

  it("play replies that nothing was found instead of reporting an error", async () => {
    const noResult = Object.assign(new Error("No results found"), {
      code: "ERR_NO_RESULT",
    });
    const played = await run("play", {
      options: { song: "zzzz" },
      player: { play: async () => Promise.reject(noResult) },
      queue: null,
      voiceChannel: { id: "voice" },
    });
    const inserted = await run("play", {
      options: { position: 1, song: "zzzz" },
      player: { search: async () => ({ hasTracks: () => false }) },
      voiceChannel: { id: "voice" },
    });

    assert.deepEqual(played.replies, ["commands.play.no_result"]);
    assert.deepEqual(inserted.replies, ["commands.play.no_result"]);
    assert.deepEqual(inserted.calls, []);
  });
});
