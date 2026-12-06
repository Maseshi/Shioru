const { Playlist, QueryType, Track, Util } = require("discord-player");
const {
  YoutubeExtractor,
  buildVideoUrl,
  getPlaylistId,
} = require("discord-player-youtubei");
const { YTNodes } = require("youtubei.js");

/**
 * The video and Mix ids of a YouTube link such as
 * `watch?v=...&list=RD...`, or null for any other query.
 *
 * @param {string} query
 * @returns {{ playlistId: string, videoId: string } | null}
 */
const parseMix = (query) => {
  try {
    const { playlistId, videoId, isMix } = getPlaylistId(query);

    return isMix && videoId ? { playlistId, videoId } : null;
  } catch {
    return null;
  }
};

/**
 * discord-player-youtubei 3.1.4 reads every Mix (`list=RD...`) as an empty
 * playlist: YouTube sends its items as `PlaylistPanelVideo` nodes, which the
 * extractor's `isTrackLikeNode` filters out. This extractor loads a Mix
 * itself and leaves everything else to the original.
 */
class YoutubeMixExtractor extends YoutubeExtractor {
  async handle(query, context) {
    const mix = parseMix(query);

    if (!mix) return super.handle(query, context);

    const playlist = await this.loadMix(mix, context.requestedBy);

    return this.createResponse(playlist, playlist?.tracks ?? []);
  }

  /**
   * @param {{ playlistId: string, videoId: string }} mix
   * @param {import("discord.js").User | null} requestedBy
   * @returns {Promise<import("discord-player").Playlist | null>}
   */
  async loadMix({ playlistId, videoId }, requestedBy) {
    const info = await this.innertube.getInfo(
      new YTNodes.NavigationEndpoint({
        continuationCommand: { videoId, playlistId },
      }),
    );
    const panel = info?.playlist;
    const videos =
      panel?.contents?.filter((node) => node.is(YTNodes.PlaylistPanelVideo)) ??
      [];

    if (!videos.length) return null;

    const player = this.context.player;
    const playlist = new Playlist(player, {
      title: panel.title ?? "Mix",
      thumbnail: videos[0].thumbnail?.at(0)?.url,
      description: "",
      author: { name: panel.author?.toString() ?? "YouTube", url: "" },
      tracks: [],
      id: playlistId,
      url: `https://www.youtube.com/playlist?list=${playlistId}&v=${videoId}`,
      type: "playlist",
      source: "youtube",
    });

    playlist.tracks = videos.map((video) => {
      const track = new Track(player, {
        title: video.title.toString(),
        url: buildVideoUrl(video.video_id),
        duration: Util.buildTimeCode(
          Util.parseMS((video.duration?.seconds ?? 0) * 1000),
        ),
        thumbnail: video.thumbnail?.at(0)?.url,
        author: video.author,
        requestedBy,
        source: "youtube",
        queryType: QueryType.YOUTUBE_PLAYLIST,
      });

      track.playlist = playlist;
      return track;
    });

    return playlist;
  }
}

module.exports = { YoutubeMixExtractor, parseMix };
