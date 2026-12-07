const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  userDeletionPaths,
  guildDeletionPaths,
} = require("../../source/repositories/privacy");

test("user deletion includes only that user's leaderboard entries", () => {
  assert.deepEqual(
    userDeletionPaths("123", {
      a: { 123: {}, 456: {} },
      b: { 456: {} },
      c: { 123: {} },
    }),
    {
      "users/123": null,
      "leaderboards/a/123": null,
      "leaderboards/c/123": null,
    },
  );
});

test("guild deletion includes legacy levels without deleting other guilds", () => {
  assert.deepEqual(
    guildDeletionPaths("123", {
      a: { guildLeveling: { 123: {}, 456: {} } },
      b: { guildLeveling: { 456: {} } },
    }),
    {
      "guilds/123": null,
      "leaderboards/123": null,
      "users/a/guildLeveling/123": null,
    },
  );
});
