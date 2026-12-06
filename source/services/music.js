const { QueueRepeatMode, useMainPlayer } = require("discord-player");
const { SoundCloudExtractor } = require("@discord-player/extractor");
const { YoutubeExtractor } = require("discord-player-youtubei");
const { getGuildDjs } = require("./guildCache");

/**
 * Options for every guild queue the bot creates. The channel in the metadata
 * receives the player's notifications; discord-player pauses an empty voice
 * channel and leaves it after a minute.
 *
 * @param {import("discord.js").ChatInputCommandInteraction} interaction
 * @returns {import("discord-player").GuildNodeCreateOptions}
 */
const createQueueOptions = (interaction) => ({
  metadata: { channel: interaction.channel, createdTimestamp: new Date() },
  leaveOnEnd: false,
  leaveOnEmpty: true,
  leaveOnEmptyCooldown: 60_000,
  pauseOnEmpty: true,
  connectionTimeout: 30_000,
});

/**
 * Adds tracks to a queue at the commands' `position` option: 1 is up next and 0 or
 * less appends. With `skip`, the playing track is then skipped.
 *
 * @param {import("discord-player").GuildQueue} queue
 * @param {import("discord-player").Track[]} tracks
 * @param {{ position: number, skip: boolean }} options
 */
const insertTracks = (queue, tracks, { position, skip }) => {
  const index = position > 0 ? position - 1 : skip ? 0 : queue.tracks.size;

  tracks.forEach((track, offset) => queue.insertTrack(track, index + offset));
  if (skip) queue.node.skip();
};

/**
 * Whether a play request failed because the voice connection never became
 * ready (discord-voip aborts after the queue's connection timeout).
 *
 * @param {Error} error
 * @returns {boolean}
 */
const isVoiceConnectError = (error) => error?.name === "AbortError";

/**
 * Whether a play request failed because no extractor found the query.
 *
 * @param {Error} error
 * @returns {boolean}
 */
const isNoResultError = (error) => error?.code === "ERR_NO_RESULT";

/**
 * @param {import("discord-player").GuildQueue} queue
 * @returns {boolean}
 */
const isAutoplay = (queue) => queue.repeatMode === QueueRepeatMode.AUTOPLAY;

/**
 * Autocomplete choices for a song query: SoundCloud results first, then
 * YouTube results whose titles SoundCloud did not already return.
 *
 * @param {string} query
 * @returns {Promise<{ name: string, value: string }[]>}
 */
const searchSuggestions = async (query) => {
  const player = useMainPlayer();
  const searchWith = async (extractor) =>
    (
      await player.search(query, {
        searchEngine: `ext:${extractor.identifier}`,
      })
    ).tracks.slice(0, 10);

  const [youtubeResults, soundCloudResults] = await Promise.all([
    searchWith(YoutubeExtractor),
    searchWith(SoundCloudExtractor),
  ]);
  const soundCloudTitles = new Set(
    soundCloudResults.map((track) => track.title.toLowerCase()),
  );

  return [
    ...soundCloudResults,
    ...youtubeResults.filter(
      (track) => !soundCloudTitles.has(track.title.toLowerCase()),
    ),
  ]
    .slice(0, 25)
    .map((track) => {
      const name =
        track.title.length > 100
          ? track.title.slice(0, 97) + "..."
          : track.title;
      const value = track.url.length > 100 ? name : track.url;
      return { name, value };
    });
};

/**
 * Checks whether the interaction's user may control the guild's current queue
 * under the guild's DJ settings.
 *
 * @param {import("discord.js").ChatInputCommandInteraction} interaction
 * @param {import("discord-player").GuildQueue | null | undefined} queue The guild's current queue, if any.
 * @param {{ notOwner: string, notDj: string }} keys i18n keys for each denial.
 * @returns {string | null} The i18n key to reply with, or null when allowed.
 */
const getDjDenial = (interaction, queue, { notOwner, notDj }) => {
  if (!queue) return null;

  const djs = getGuildDjs(interaction.client, interaction.guildId);

  if (!djs.enable) return null;

  const ownerId = queue.currentTrack?.requestedBy?.id;

  if (ownerId && interaction.user.id !== ownerId && !isAutoplay(queue))
    return notOwner;

  const isDj =
    djs.users.includes(interaction.user.id) ||
    interaction.member.roles.cache.some((role) => djs.roles.includes(role.id));

  if (djs.only && !isDj) return notDj;

  return null;
};

module.exports = {
  createQueueOptions,
  getDjDenial,
  insertTracks,
  isAutoplay,
  isNoResultError,
  isVoiceConnectError,
  searchSuggestions,
};
