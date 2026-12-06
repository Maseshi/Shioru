const assert = require("node:assert/strict");
const test = require("node:test");
const { QueueRepeatMode } = require("discord-player");
const {
  getDjDenial,
  insertTracks,
  isAutoplay,
} = require("../../source/services/music");

const keys = { notOwner: "not_owner", notDj: "not_a_dj" };

const makeQueue = ({ autoplay = false, ownerId = "owner" } = {}) => ({
  currentTrack: { requestedBy: { id: ownerId } },
  repeatMode: autoplay ? QueueRepeatMode.AUTOPLAY : QueueRepeatMode.OFF,
});

const makeInteraction = ({ djs, userId = "owner", roleIds = [] }) => ({
  client: {
    configs: { djs: { enable: false, only: false, roles: [], users: [] } },
    guildSettings: new Map([["guild", { djs }]]),
    temp: { listeners: new Map() },
  },
  guildId: "guild",
  member: { roles: { cache: roleIds.map((id) => ({ id })) } },
  user: { id: userId },
});

const djs = (overrides = {}) => ({
  enable: true,
  only: false,
  roles: [],
  users: [],
  ...overrides,
});

test("getDjDenial allows everything without a queue or with DJ disabled", () => {
  const interaction = makeInteraction({
    djs: djs({ enable: false, only: true }),
    userId: "other",
  });

  assert.equal(getDjDenial(interaction, undefined, keys), null);
  assert.equal(getDjDenial(interaction, makeQueue(), keys), null);
});

test("getDjDenial blocks non-owners unless autoplay is on", () => {
  const interaction = makeInteraction({ djs: djs(), userId: "other" });

  assert.equal(getDjDenial(interaction, makeQueue(), keys), "not_owner");
  assert.equal(
    getDjDenial(interaction, makeQueue({ autoplay: true }), keys),
    null,
  );
});

test("getDjDenial enforces DJ-only mode by user or role", () => {
  const settings = djs({ only: true, roles: ["dj-role"], users: ["dj-user"] });

  assert.equal(
    getDjDenial(makeInteraction({ djs: settings }), makeQueue(), keys),
    "not_a_dj",
  );
  assert.equal(
    getDjDenial(
      makeInteraction({ djs: settings, roleIds: ["dj-role"] }),
      makeQueue(),
      keys,
    ),
    null,
  );
  assert.equal(
    getDjDenial(
      makeInteraction({ djs: settings, userId: "dj-user" }),
      makeQueue({ ownerId: "dj-user" }),
      keys,
    ),
    null,
  );
});

test("getDjDenial lets anyone control an idle queue with no owner", () => {
  const interaction = makeInteraction({ djs: djs(), userId: "other" });

  assert.equal(getDjDenial(interaction, { currentTrack: null }, keys), null);
});

test("isAutoplay reads the autoplay repeat mode", () => {
  assert.equal(isAutoplay(makeQueue({ autoplay: true })), true);
  assert.equal(isAutoplay(makeQueue()), false);
});

test("insertTracks places tracks by position and can skip", () => {
  const makeTarget = () => {
    const calls = [];
    return {
      calls,
      node: { skip: () => calls.push(["skip"]) },
      insertTrack: (track, index) => calls.push(["insert", track, index]),
      tracks: { size: 5 },
    };
  };

  const upNext = makeTarget();
  insertTracks(upNext, ["a", "b"], { position: 1, skip: false });
  assert.deepEqual(upNext.calls, [
    ["insert", "a", 0],
    ["insert", "b", 1],
  ]);

  const appended = makeTarget();
  insertTracks(appended, ["a"], { position: 0, skip: false });
  assert.deepEqual(appended.calls, [["insert", "a", 5]]);

  const skipped = makeTarget();
  insertTracks(skipped, ["a"], { position: 0, skip: true });
  assert.deepEqual(skipped.calls, [["insert", "a", 0], ["skip"]]);
});
