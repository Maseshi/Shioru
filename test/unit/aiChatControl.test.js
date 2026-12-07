const assert = require("node:assert/strict");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { ChannelType } = require("discord.js");
const { canUseAI } = require("../../source/utils/chatUtils");
const messageCreate = require("../../source/events/messageCreate");

test("AI gate honors global and server settings and fails closed when a server is not cached", () => {
  assert.equal(canUseAI(false, true, { chat: { aiEnabled: true } }), false);
  assert.equal(canUseAI(true, true, { chat: { aiEnabled: false } }), false);
  assert.equal(canUseAI(true, true, null), false);
  assert.equal(canUseAI(true, true, {}), true);
  assert.equal(canUseAI(true, false, null), true);
  assert.equal(canUseAI(false, false, null), false);
});

test("AI_ENABLED=false disables the provider in bot configuration", () => {
  const result = spawnSync(
    process.execPath,
    [
      "-e",
      "process.stdout.write(String(require('./source/configs/data').openai.enabled))",
    ],
    {
      cwd: process.cwd(),
      env: { ...process.env, AI_ENABLED: "false" },
      encoding: "utf8",
    },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "false");
});

function messageFor({
  globalEnabled,
  guildId = "123",
  guildData,
  conversations = [],
}) {
  const replies = [];
  let historyFetches = 0;
  const guildSettings = new Map();
  if (guildId && guildData !== undefined) guildSettings.set(guildId, guildData);
  const client = {
    user: { id: "999" },
    guildSettings,
    temp: { listeners: new Map() },
    configs: {
      openai: { enabled: globalEnabled },
      constants: { conversations, alternatives: ["hello"] },
    },
    i18n: { t: (_key, options) => options?.defaultValue ?? "unavailable" },
  };
  return {
    replies,
    get historyFetches() {
      return historyFetches;
    },
    message: {
      author: { bot: false },
      client,
      guild: guildId ? { id: guildId } : null,
      content: "<@999> hello",
      mentions: { everyone: false, has: () => true },
      channel: {
        type: ChannelType.DM,
        sendTyping: async () => undefined,
        messages: {
          fetch: async () => {
            historyFetches++;
            throw new Error("AI history must not be fetched");
          },
        },
      },
      reply: async (value) => {
        replies.push(value);
      },
    },
  };
}

test("disabled AI never fetches channel history", async () => {
  for (const setup of [
    { globalEnabled: false, guildData: { chat: { aiEnabled: true } } },
    { globalEnabled: true, guildData: { chat: { aiEnabled: false } } },
    { globalEnabled: true },
    { globalEnabled: false, guildId: null },
  ]) {
    const fixture = messageFor(setup);
    await messageCreate.execute(fixture.message);
    assert.equal(fixture.historyFetches, 0);
    assert.deepEqual(fixture.replies, [
      "Hmm... I didn't quite understand. Could you try saying that again?",
    ]);
  }
});

test("configured conversations still work while AI is disabled", async () => {
  const fixture = messageFor({
    globalEnabled: false,
    guildData: {},
    conversations: [{ prompts: ["hello"], replies: ["Hi!"] }],
  });
  await messageCreate.execute(fixture.message);
  assert.equal(fixture.historyFetches, 0);
  assert.deepEqual(fixture.replies, ["Hi!"]);
});
const { ChatSchema } = require("../../source/schemas/chat");

test("chat schema keeps a saved AI preference and rejects invalid values", () => {
  assert.equal(ChatSchema.parse({ aiEnabled: false }).aiEnabled, false);
  assert.equal(ChatSchema.parse({}).aiEnabled, undefined);
  assert.equal(ChatSchema.safeParse({ aiEnabled: "false" }).success, false);
});

test("AI fallback still works when enabled and no conversation matches", async () => {
  const fixture = messageFor({
    globalEnabled: true,
    guildData: { chat: { aiEnabled: true } },
  });
  fixture.message.client.configs.openai.apiKey = "test";
  fixture.message.client.configs.openai.baseURL = "https://example.invalid";
  fixture.message.channel.messages.fetch = async () =>
    new Map([
      ["1", { author: { id: "123" }, content: "hello", webhookId: null }],
    ]);
  const originalFetch = global.fetch;
  let calls = 0;
  global.fetch = async () => {
    calls++;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: "AI reply" } }] }),
    };
  };
  try {
    await messageCreate.execute(fixture.message);
    assert.equal(calls, 1);
    assert.deepEqual(fixture.replies, ["AI reply"]);
  } finally {
    global.fetch = originalFetch;
  }
});
