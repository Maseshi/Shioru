const assert = require("node:assert/strict");
const test = require("node:test");
const { YoutubeExtractor } = require("discord-player-youtubei");
const { YTNodes } = require("youtubei.js");
const {
  YoutubeMixExtractor,
  parseMix,
} = require("../../source/integrations/youtubeMixExtractor");

const mixUrl =
  "https://www.youtube.com/watch?v=BgPBgTEvi08&list=RDBgPBgTEvi08&start_radio=1";

const panelVideo = (id, title) => ({
  author: "Artist",
  duration: { seconds: 157 },
  is: (type) => type === YTNodes.PlaylistPanelVideo,
  thumbnail: [{ url: `https://img.example/${id}.jpg` }],
  title: { toString: () => title },
  video_id: id,
});

// An extractor whose YouTube client is a double; no network or player needed.
const makeExtractor = (panel) => {
  const extractor = Object.create(YoutubeMixExtractor.prototype);
  const requests = [];

  extractor.context = { player: {} };
  extractor.innertube = {
    getInfo: async (endpoint) => {
      requests.push(endpoint.payload);
      return { playlist: panel };
    },
  };
  extractor.createResponse = (playlist, tracks) => ({ playlist, tracks });

  return { extractor, requests };
};

test("parseMix reads the Mix and video ids, and ignores other queries", () => {
  assert.deepEqual(parseMix(mixUrl), {
    playlistId: "RDBgPBgTEvi08",
    videoId: "BgPBgTEvi08",
  });
  for (const other of [
    "https://www.youtube.com/watch?v=abc&list=PLxyz",
    "https://www.youtube.com/watch?v=abc",
    "https://www.youtube.com/playlist?list=RDabc",
    "never gonna give you up",
  ])
    assert.equal(parseMix(other), null);
});

test("a Mix link loads every PlaylistPanelVideo as a track of one playlist", async () => {
  const { extractor, requests } = makeExtractor({
    author: { toString: () => "YouTube" },
    contents: [
      panelVideo("aaaaaaaaaaa", "First"),
      { is: () => false },
      panelVideo("bbbbbbbbbbb", "Second"),
    ],
    title: "Mix - First",
  });
  const user = { id: "user" };

  const { playlist, tracks } = await extractor.handle(mixUrl, {
    requestedBy: user,
  });

  assert.deepEqual(requests, [
    { playlistId: "RDBgPBgTEvi08", videoId: "BgPBgTEvi08" },
  ]);
  assert.equal(playlist.title, "Mix - First");
  assert.deepEqual(
    tracks.map((track) => [track.title, track.url, track.duration]),
    [
      ["First", "https://www.youtube.com/watch?v=aaaaaaaaaaa", "02:37"],
      ["Second", "https://www.youtube.com/watch?v=bbbbbbbbbbb", "02:37"],
    ],
  );
  assert.ok(tracks.every((track) => track.requestedBy === user));
  assert.ok(tracks.every((track) => track.playlist === playlist));
});

test("a Mix with no playable items answers with no results", async () => {
  const { extractor } = makeExtractor({ contents: [], title: "Mix" });

  const { playlist, tracks } = await extractor.handle(mixUrl, {});

  assert.equal(playlist, null);
  assert.deepEqual(tracks, []);
});

test("queries that are not a Mix are left to the original extractor", async () => {
  const { extractor } = makeExtractor(null);
  const original = YoutubeExtractor.prototype.handle;
  const calls = [];

  YoutubeExtractor.prototype.handle = async (query) => calls.push(query);
  try {
    await extractor.handle("https://www.youtube.com/watch?v=abc", {});
  } finally {
    YoutubeExtractor.prototype.handle = original;
  }

  assert.deepEqual(calls, ["https://www.youtube.com/watch?v=abc"]);
});
