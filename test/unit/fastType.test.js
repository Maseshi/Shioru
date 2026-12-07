const assert = require("node:assert/strict");
const { test } = require("node:test");
const { FastType } = require("discord-gamecord");
const { sentance: sentences } = require("../../source/configs/data");
const games = require("../../source/commands/fun/games");

test("fast type starts with a local sentence without an external request", async () => {
  const originalStart = FastType.prototype.startGame;
  const originalFetch = global.fetch;
  let options;
  FastType.prototype.startGame = function captureOptions() {
    options = this.options;
  };
  global.fetch = () => {
    throw new Error("Unexpected external request");
  };
  try {
    await games.execute({
      options: {
        getSubcommand: () => "fast-type",
        getUser: () => null,
        getString: () => null,
      },
      client: {
        configs: { sentance: ["A custom configured sentence."] },
        i18n: { t: (key) => key },
      },
    });
    assert.equal(options.sentence, "A custom configured sentence.");
    assert.equal(options.timeoutTime, 60000);
    assert.ok(
      sentences.every(
        (sentence) =>
          typeof sentence === "string" &&
          sentence.length > 0 &&
          !sentence.includes("`"),
      ),
    );
  } finally {
    FastType.prototype.startGame = originalStart;
    global.fetch = originalFetch;
  }
});
