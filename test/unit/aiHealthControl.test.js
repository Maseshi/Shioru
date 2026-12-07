const test = require("node:test");
const assert = require("node:assert/strict");
const { checkOpenAI } = require("../../source/integrations/health");
const configs = require("../../source/configs/data");

test("health check does not contact the AI provider when AI is disabled", async () => {
  const previousEnabled = configs.openai.enabled;
  const previousFetch = global.fetch;
  let called = false;
  configs.openai.enabled = false;
  global.fetch = async () => {
    called = true;
    throw new Error("unexpected network request");
  };
  try {
    assert.deepEqual(await checkOpenAI(), {
      name: "Artificial Intelligence",
      status: "skipped",
      message: "AI disabled",
    });
    assert.equal(called, false);
  } finally {
    configs.openai.enabled = previousEnabled;
    global.fetch = previousFetch;
  }
});
