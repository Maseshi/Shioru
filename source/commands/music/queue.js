const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  InteractionContextType,
  ApplicationIntegrationType,
  Colors,
  MessageFlags,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const {
  GuildQueueEvent,
  QueueRepeatMode,
  useMainPlayer,
  useQueue,
} = require("discord-player");
const { newLines } = require("../../utils/miscUtils");
const { catchError } = require("../../utils/consoleUtils");

module.exports = {
  permissions: [PermissionFlagsBits.SendMessages],
  data: new SlashCommandBuilder()
    .setName("queue")
    .setDescription("Check songs in the queue")
    .setDescriptionLocalizations({ th: "ตรวจสอบเพลงในคิว" })
    .setDefaultMemberPermissions()
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall]),
  async execute(interaction) {
    const queue = useQueue(interaction.guildId);

    if (!queue?.currentTrack) {
      return await interaction.reply(
        interaction.client.i18n.t("commands.queue.no_queue"),
      );
    }

    function controller(currentQueue) {
      const currentSong = currentQueue.currentTrack;
      const timestamp = currentQueue.node.getTimestamp();
      const duration = Math.round(currentSong.durationMS / 1000);
      const durationPercentage = timestamp?.progress ?? 0;
      const durationBars = [
        "🔘▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬",
        "▬🔘▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬",
        "▬▬🔘▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬",
        "▬▬▬🔘▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬",
        "▬▬▬▬🔘▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬",
        "▬▬▬▬▬🔘▬▬▬▬▬▬▬▬▬▬▬▬▬▬",
        "▬▬▬▬▬▬🔘▬▬▬▬▬▬▬▬▬▬▬▬▬",
        "▬▬▬▬▬▬▬🔘▬▬▬▬▬▬▬▬▬▬▬▬",
        "▬▬▬▬▬▬▬▬🔘▬▬▬▬▬▬▬▬▬▬▬",
        "▬▬▬▬▬▬▬▬▬🔘▬▬▬▬▬▬▬▬▬▬",
        "▬▬▬▬▬▬▬▬▬▬🔘▬▬▬▬▬▬▬▬▬",
        "▬▬▬▬▬▬▬▬▬▬▬🔘▬▬▬▬▬▬▬▬",
        "▬▬▬▬▬▬▬▬▬▬▬▬🔘▬▬▬▬▬▬▬",
        "▬▬▬▬▬▬▬▬▬▬▬▬▬🔘▬▬▬▬▬▬",
        "▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔘▬▬▬▬▬",
        "▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔘▬▬▬▬",
        "▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔘▬▬▬",
        "▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔘▬▬",
        "▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔘▬",
        "▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔘",
      ];
      const durationBarIndex = Math.min(
        Math.floor(durationPercentage / 5),
        durationBars.length - 1,
      );
      const durationLine = durationBars[durationBarIndex];

      const musicAction = currentQueue.node.isPaused() ? "▶️" : "⏸️";

      const durationFormat = timestamp?.total.label ?? currentSong.duration;
      const durationCurrentFormat = timestamp?.current.label ?? "0:00";
      const musicDuration = `${durationCurrentFormat} / ${durationFormat} \`${duration}\``;

      const volume = currentQueue.node.volume;
      const musicVolume =
        volume === 0
          ? "🔇 ○───"
          : volume <= 30
            ? "🔈 ─○──"
            : volume <= 70
              ? "🔉 ──○─"
              : "🔊 ───○";
      const musicVolumePercent = volume;

      const autoplay = currentQueue.repeatMode === QueueRepeatMode.AUTOPLAY;
      // Autoplay is a repeat mode in discord-player; the repeat button shows it as off.
      const repeatMode = autoplay
        ? QueueRepeatMode.OFF
        : currentQueue.repeatMode;
      const musicRepeat =
        repeatMode === QueueRepeatMode.TRACK
          ? "🔁"
          : repeatMode === QueueRepeatMode.QUEUE
            ? "🔀"
            : "";

      const musicAutoplay = autoplay ? "📻" : "";

      const filterNames = currentQueue.filters.ffmpeg.filters;
      const musicFilter = filterNames.length
        ? newLines(
            interaction.client.i18n.t("commands.queue.filter", {
              filterNames: filterNames.join(", "),
            }),
            `\`\`\`${filterNames.join(", ")}\`\`\``,
          )
        : "";

      const musicDisplay = newLines(
        durationLine,
        `${musicAction} ${musicDuration} ${musicVolume} \`${musicVolumePercent}%\` ${musicRepeat}${musicAutoplay}`,
        musicFilter,
      );

      const upcoming = currentQueue.tracks.toArray();
      const previous = currentQueue.history.tracks.toArray();
      const listTracks = (tracks) =>
        tracks
          .slice(0, 10)
          .map(
            (track, id) => `${id + 1}. ${track.title} - \`${track.duration}\``,
          )
          .join("\n");

      const descriptionParts = [musicDisplay];

      if (upcoming.length > 0) {
        descriptionParts.push(
          "\n" + interaction.client.i18n.t("commands.queue.waiting_in_queue"),
          listTracks(upcoming),
        );
      }
      if (previous.length > 0) {
        descriptionParts.push(
          "\n" + interaction.client.i18n.t("commands.queue.previous_queue"),
          listTracks(previous),
        );
      }

      // Autoplayed tracks have no requester; credit the bot.
      const queueAuthor = currentSong.requestedBy ?? interaction.client.user;

      const queueEmbed = new EmbedBuilder()
        .setTitle(currentSong.title)
        .setURL(currentSong.url)
        .setDescription(descriptionParts.join("\n"))
        .setColor(Colors.Blue)
        .setThumbnail(currentSong.thumbnail)
        .setTimestamp(currentQueue.metadata?.createdTimestamp ?? null)
        .setFooter({
          text: interaction.client.i18n.t("commands.queue.owner_this_queue", {
            username: queueAuthor.username,
          }),
          iconURL: queueAuthor.displayAvatarURL(),
        });

      // Discord allows at most 5 buttons per row: playback controls go in the
      // first, the repeat and autoplay modes in the second.
      const playbackRow = new ActionRowBuilder();
      const modeRow = new ActionRowBuilder();
      const repeatModes = [
        {
          emoji: "➡️",
          style: ButtonStyle.Secondary,
        },
        {
          emoji: "🔁",
          style: ButtonStyle.Primary,
        },
        {
          emoji: "🔀",
          style: ButtonStyle.Primary,
        },
      ];

      if (previous.length > 0) {
        playbackRow.addComponents(
          new ButtonBuilder()
            .setCustomId("music_previous")
            .setStyle(ButtonStyle.Primary)
            .setEmoji("⏮️"),
        );
      }

      playbackRow.addComponents(
        new ButtonBuilder()
          .setCustomId("music_play_pause")
          .setStyle(
            currentQueue.node.isPaused()
              ? ButtonStyle.Secondary
              : ButtonStyle.Primary,
          )
          .setEmoji(currentQueue.node.isPaused() ? "▶️" : "⏸️"),
        new ButtonBuilder()
          .setCustomId("music_stop")
          .setStyle(ButtonStyle.Danger)
          .setEmoji("⏹️"),
        new ButtonBuilder()
          .setCustomId("music_skip")
          .setStyle(ButtonStyle.Primary)
          .setEmoji("⏭️"),
      );
      modeRow.addComponents(
        new ButtonBuilder()
          .setCustomId("music_repeat")
          .setStyle(repeatModes[repeatMode].style)
          .setEmoji(repeatModes[repeatMode].emoji),
        new ButtonBuilder()
          .setCustomId("music_autoplay")
          .setStyle(autoplay ? ButtonStyle.Primary : ButtonStyle.Secondary)
          .setEmoji("📻"),
      );

      return { queueEmbed, queueRows: [playbackRow, modeRow] };
    }

    const { queueEmbed, queueRows } = controller(queue);

    await interaction.reply({ embeds: [queueEmbed], components: queueRows });

    // Keep the controls for as long as the queue should play (60s minimum).
    const controlsLifetime = (currentQueue) =>
      Math.max(currentQueue.estimatedDuration, 60_000);
    const collector = interaction.channel.createMessageComponentCollector({
      filter: (inter) => inter.user.id === interaction.user.id,
      time: controlsLifetime(queue),
    });

    const updateEmbed = async () => {
      const currentQueue = useQueue(interaction.guildId);

      if (!currentQueue?.currentTrack) return;

      const { queueEmbed: updatedEmbed, queueRows: updatedRows } =
        controller(currentQueue);

      collector.resetTimer({ time: controlsLifetime(currentQueue) });

      try {
        await interaction.editReply({
          embeds: [updatedEmbed],
          components: updatedRows,
        });
      } catch {
        // pass
      }
    };

    const events = useMainPlayer().events;
    // Update embed every 5 seconds
    const intervalId = setInterval(updateEmbed, 5000);

    const onQueueChange = async (currentQueue) => {
      if (currentQueue.id === queue.id) await updateEmbed();
    };
    const onQueueDelete = async (currentQueue) => {
      if (currentQueue.id !== queue.id) return;
      try {
        await interaction.editReply({ components: [] });
      } catch {
        // pass
      }
    };
    const listeners = [
      [GuildQueueEvent.PlayerFinish, onQueueChange],
      [GuildQueueEvent.AudioTrackAdd, onQueueChange],
      [GuildQueueEvent.AudioTracksAdd, onQueueChange],
      [GuildQueueEvent.EmptyQueue, onQueueChange],
      [GuildQueueEvent.QueueDelete, onQueueDelete],
    ];

    for (const [event, listener] of listeners) events.on(event, listener);

    collector.on("collect", async (inter) => {
      try {
        const currentQueue = useQueue(interaction.guildId);

        if (!currentQueue) {
          await inter.reply({
            content: interaction.client.i18n.t("commands.queue.no_queue"),
            ephemeral: true,
          });
          return;
        }

        switch (inter.customId) {
          case "music_previous": {
            if (!currentQueue.history.isEmpty()) {
              // Playing the previous track builds a new stream, which can
              // outlast Discord's 3-second reply window.
              await inter.deferUpdate();
              await currentQueue.history.previous();
              await updateEmbed();
            } else {
              await inter.reply({
                content: interaction.client.i18n.t(
                  "commands.queue.no_previous_song",
                ),
                flags: MessageFlags.Ephemeral,
              });
            }
            break;
          }
          case "music_play_pause": {
            currentQueue.node.setPaused(!currentQueue.node.isPaused());
            await inter.deferUpdate();
            await updateEmbed();
            break;
          }
          case "music_stop": {
            currentQueue.delete();
            await inter.deferUpdate();
            collector.stop();
            break;
          }
          case "music_skip": {
            if (currentQueue.tracks.size > 0) {
              currentQueue.node.skip();
              await inter.deferUpdate();
              await updateEmbed();
            } else {
              await inter.reply({
                content: interaction.client.i18n.t(
                  "commands.queue.no_next_song",
                ),
                flags: MessageFlags.Ephemeral,
              });
            }
            break;
          }
          case "music_repeat": {
            // Cycles off -> track -> queue; leaving autoplay counts as off.
            const currentMode =
              currentQueue.repeatMode === QueueRepeatMode.AUTOPLAY
                ? QueueRepeatMode.OFF
                : currentQueue.repeatMode;
            currentQueue.setRepeatMode((currentMode + 1) % 3);
            await inter.deferUpdate();
            await updateEmbed();
            break;
          }
          case "music_autoplay": {
            currentQueue.setRepeatMode(
              currentQueue.repeatMode === QueueRepeatMode.AUTOPLAY
                ? QueueRepeatMode.OFF
                : QueueRepeatMode.AUTOPLAY,
            );
            await inter.deferUpdate();
            await updateEmbed();
            break;
          }
        }
      } catch (error) {
        catchError(
          interaction.client,
          interaction,
          module.exports.data.name,
          error,
          true,
        );
      }
    });
    collector.on("end", async () => {
      try {
        await interaction.editReply({ components: [] });
      } catch {
        // pass
      }

      // Remove listeners to prevent memory leaks
      for (const [event, listener] of listeners) events.off(event, listener);

      // Clear interval to stop updating embeds
      if (intervalId) clearInterval(intervalId);
    });
  },
};
