const {
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits,
  InteractionContextType,
  ApplicationIntegrationType,
} = require("discord.js");
const { useMainPlayer, useQueue } = require("discord-player");
const { catchError } = require("../../utils/consoleUtils");
const {
  createQueueOptions,
  getDjDenial,
  insertTracks,
  isVoiceConnectError,
  searchSuggestions,
} = require("../../services/music");

module.exports = {
  permissions: [
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.Connect,
    PermissionFlagsBits.Speak,
  ],
  data: new SlashCommandBuilder()
    .setName("playlist")
    .setDescription("Create or add a playlist of songs.")
    .setDescriptionLocalizations({ th: "สร้างหรือเพิ่มเพลย์ลิสต์ของเพลง" })
    .setDefaultMemberPermissions(PermissionFlagsBits.Connect)
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall])
    .addStringOption((option) =>
      option
        .setName("links")
        .setDescription(
          'The playlist links you want, separated by "," for each one.',
        )
        .setDescriptionLocalizations({
          th: 'ลิงค์ของเพลย์ลิสต์ที่คุณต้องการคั่นด้วย "," สำหรับแต่ละรายการ',
        })
        .setAutocomplete(true)
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName("name")
        .setDescription("Set the name of the playlist.")
        .setDescriptionLocalizations({ th: "ตั้งชื่อของเพลย์ลิสต์" }),
    )
    .addBooleanOption((option) =>
      option
        .setName("skip")
        .setDescription(
          "Immediately skip the currently playing song (if it exists) and play the added song.",
        )
        .setDescriptionLocalizations({
          th: "ข้ามเพลงที่เล่นอยู่ทันที (หากมีอยู่) และเล่นเพลงที่เพิ่มมา",
        }),
    )
    .addIntegerOption((option) =>
      option
        .setName("position")
        .setDescription(
          "The position of the playlist to be inserted or added, starting from zero.",
        )
        .setDescriptionLocalizations({
          th: "ตำแหน่งของเพลย์ลิสต์ที่ต้องการแทรกหรือเพิ่มโดยเริ่มต้นนับจากศูนย์",
        }),
    )
    .addChannelOption((option) =>
      option
        .setName("channel")
        .setDescription("The channel that wants her to play music.")
        .setDescriptionLocalizations({ th: "ช่องที่ต้องการให้เธอเล่นเพลง" })
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice),
    ),
  async autocomplete(interaction) {
    const focusedValue = interaction.options.getFocused();

    if (!focusedValue) return interaction.respond([]);

    await interaction.respond(await searchSuggestions(focusedValue));
  },
  async execute(interaction) {
    const inputLinks = interaction.options.getString("links");
    const inputName =
      interaction.options.getString("name") ??
      interaction.client.i18n.t("commands.playlist.playlist_of_user", {
        id: interaction.user.id,
      });
    const inputSkip = interaction.options.getBoolean("skip") ?? false;
    const inputPosition = interaction.options.getInteger("position") ?? 0;
    const inputChannel = interaction.options.getChannel("channel") ?? "";

    const queue = useQueue(interaction.guildId);
    const voiceChannel = interaction.member.voice.channel;
    const meChannel = interaction.guild.members.me.voice.channel;
    const filteredLinks = inputLinks
      .split(",")
      .map((song) => song.trim())
      .filter(Boolean);

    const djDenial = getDjDenial(interaction, queue, {
      notOwner: "commands.playlist.not_owner",
      notDj: "commands.playlist.not_a_dj",
    });

    if (djDenial)
      return await interaction.reply(interaction.client.i18n.t(djDenial));
    if (!queue?.currentTrack && (inputSkip || inputPosition))
      return await interaction.reply(
        interaction.client.i18n.t("commands.playlist.no_queue"),
      );
    if (!inputChannel && !voiceChannel && !meChannel)
      return await interaction.reply(
        interaction.client.i18n.t("commands.playlist.not_in_channel"),
      );
    if (!filteredLinks.length)
      return await interaction.reply(
        interaction.client.i18n.t("commands.playlist.need_for_link"),
      );

    await interaction.deferReply();

    const player = useMainPlayer();

    try {
      const results = await Promise.all(
        filteredLinks.map((link) =>
          player
            .search(link, { requestedBy: interaction.user })
            .catch(() => null),
        ),
      );
      const tracks = results.flatMap((result) =>
        !result?.hasTracks()
          ? []
          : result.playlist
            ? result.tracks
            : [result.tracks[0]],
      );

      if (!tracks.length)
        return await interaction.editReply(
          interaction.client.i18n.t("commands.playlist.no_valid_song"),
        );

      const playlist = player.createPlaylist({
        tracks,
        title: inputName,
        description: "",
        thumbnail: tracks[0].thumbnail,
        type: "playlist",
        source: "arbitrary",
        author: { name: interaction.user.username, url: "" },
        id: interaction.id,
        url: "",
      });

      // Tracks keep their source playlist otherwise; the add event names this one.
      for (const track of tracks) track.playlist = playlist;

      if (inputSkip || inputPosition) {
        insertTracks(queue, tracks, {
          position: inputPosition,
          skip: inputSkip,
        });
      } else {
        await player.play(voiceChannel || inputChannel || meChannel, playlist, {
          requestedBy: interaction.user,
          nodeOptions: createQueueOptions(interaction),
        });
      }
      await interaction.deleteReply();
    } catch (error) {
      // A queue made for this request should not stay connected.
      if (!queue) useQueue(interaction.guildId)?.delete();

      if (isVoiceConnectError(error))
        return await interaction.editReply(
          interaction.client.i18n.t("commands.playlist.can_not_connect"),
        );

      catchError(
        interaction.client,
        interaction,
        module.exports.data.name,
        error,
      );
    }
  },
};
