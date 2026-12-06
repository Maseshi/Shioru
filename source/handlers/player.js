const { EmbedBuilder, Colors } = require("discord.js");
const { GuildQueueEvent, useMainPlayer } = require("discord-player");
const { webhookSend, changeLanguage } = require("../utils/clientUtils");
const { catchError } = require("../utils/consoleUtils");
const { newLines } = require("../utils/miscUtils");

const describeQueue = (queue) => `Guild: ${queue?.guild?.id ?? "unknown"}`;
const describeTrack = (track) =>
  track ? `${track.title} (${track.url})` : "none";

module.exports = (client) => {
  const player = useMainPlayer();

  const log = (event, color, ...lines) =>
    webhookSend(client.configs.logger.player, {
      embeds: [
        new EmbedBuilder()
          .setTitle("🎹・Player")
          .setColor(color)
          .setDescription(newLines(...lines))
          .setFields([{ name: "Event", value: event, inline: true }])
          .setTimestamp(),
      ],
    });

  // Sends to the text channel the queue was created from.
  const notify = (queue, key, options) => {
    const channel = queue?.metadata?.channel;

    if (!channel) return;

    changeLanguage(client, client.i18n.language);
    void Promise.resolve(channel.send(client.i18n.t(key, options))).catch(
      (error) =>
        client.logger.error({ err: error }, "Failed to send player message."),
    );
  };

  const reportError = (event, queue, error, track) => {
    log(
      event,
      Colors.Red,
      `Error:\`\`\`${error}\`\`\``,
      `Queue:\`\`\`${describeQueue(queue)}\`\`\``,
      `Track:\`\`\`${describeTrack(track)}\`\`\``,
    );
    void catchError(client, null, "music", error, true);
  };

  player.events.on(GuildQueueEvent.AudioTracksAdd, (queue, tracks) => {
    log(
      GuildQueueEvent.AudioTracksAdd,
      Colors.White,
      `Queue:\`\`\`${describeQueue(queue)}\`\`\``,
      `Tracks:\`\`\`${tracks.length}\`\`\``,
    );
    notify(queue, "handlers.player.addList.added_list", {
      playlist_name: tracks[0]?.playlist?.title ?? "",
      amount: tracks.length,
    });
  });
  player.events.on(GuildQueueEvent.AudioTrackAdd, (queue, track) => {
    log(
      GuildQueueEvent.AudioTrackAdd,
      Colors.White,
      `Queue:\`\`\`${describeQueue(queue)}\`\`\``,
      `Track:\`\`\`${describeTrack(track)}\`\`\``,
    );
    notify(queue, "handlers.player.addSong.added_song", {
      song_name: track.title,
      duration: track.duration,
    });
  });
  // discord-player's debug output is per stream step: too much for a webhook.
  player.events.on(GuildQueueEvent.Debug, (queue, message) =>
    client.logger.debug({ guild: queue.guild.id }, message),
  );
  player.events.on(GuildQueueEvent.QueueDelete, (queue) => {
    log(
      GuildQueueEvent.QueueDelete,
      Colors.Red,
      `Queue:\`\`\`${describeQueue(queue)}\`\`\``,
    );
    notify(queue, "handlers.player.deleteQueue.deleted_queue");
  });
  player.events.on(GuildQueueEvent.Disconnect, (queue) => {
    log(
      GuildQueueEvent.Disconnect,
      Colors.Default,
      `Queue:\`\`\`${describeQueue(queue)}\`\`\``,
    );
    notify(queue, "handlers.player.disconnect.disconnected");
  });
  player.events.on(GuildQueueEvent.EmptyChannel, (queue) => {
    log(
      GuildQueueEvent.EmptyChannel,
      Colors.Default,
      `Queue:\`\`\`${describeQueue(queue)}\`\`\``,
    );
    notify(queue, "events.voiceStateUpdate.no_user_in_channel");
  });
  player.events.on(GuildQueueEvent.Error, (queue, error) =>
    reportError(GuildQueueEvent.Error, queue, error),
  );
  player.events.on(GuildQueueEvent.PlayerError, (queue, error, track) =>
    reportError(GuildQueueEvent.PlayerError, queue, error, track),
  );
  player.events.on(GuildQueueEvent.EmptyQueue, (queue) => {
    log(
      GuildQueueEvent.EmptyQueue,
      Colors.Green,
      `Queue:\`\`\`${describeQueue(queue)}\`\`\``,
    );
    notify(queue, "handlers.player.finish.queue_is_empty");
  });
  player.events.on(GuildQueueEvent.PlayerFinish, (queue, track) => {
    log(
      GuildQueueEvent.PlayerFinish,
      Colors.Green,
      `Queue:\`\`\`${describeQueue(queue)}\`\`\``,
      `Track:\`\`\`${describeTrack(track)}\`\`\``,
    );
    notify(queue, "handlers.player.finishSong.finished_song", {
      song_name: track.title,
      duration: track.duration,
    });
  });
  player.events.on(GuildQueueEvent.PlayerStart, (queue, track) => {
    log(
      GuildQueueEvent.PlayerStart,
      Colors.White,
      `Queue:\`\`\`${describeQueue(queue)}\`\`\``,
      `Track:\`\`\`${describeTrack(track)}\`\`\``,
    );
    notify(queue, "handlers.player.playSong.playing_song", {
      song_name: track.title,
      duration: track.duration,
    });
  });
};
