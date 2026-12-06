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
  isNoResultError,
  isVoiceConnectError,
  searchSuggestions,
} = require("../../services/music");

module.exports = {
  permissions: [
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.Speak,
    PermissionFlagsBits.Connect,
  ],
  data: new SlashCommandBuilder()
    .setName("play")
    .setDescription("You can play-pause the music or sing along to it.")
    .setDescriptionLocalizations({ th: "เล่น-หยุดเพลงก็ได้หรือร้องเพลงให้ฟัง" })
    .setDefaultMemberPermissions(PermissionFlagsBits.Connect)
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall])
    .addStringOption((option) =>
      option
        .setName("song")
        .setDescription("You can search for songs by name, ID or link.")
        .setDescriptionLocalizations({
          th: "คุณสามารถค้นหาเพลงตามชื่อ, ID, หรือลิงค์",
        })
        .setAutocomplete(true),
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
    const respond = async (choices) => {
      if (interaction.responded) return;
      await interaction.respond(choices);
    };

    if (!focusedValue) return respond([]);

    await respond(await searchSuggestions(focusedValue));
  },
  async execute(interaction) {
    const inputSong = interaction.options.getString("song") ?? "";
    const inputSkip = interaction.options.getBoolean("skip") ?? false;
    const inputPosition = interaction.options.getInteger("position") ?? 0;
    const inputChannel = interaction.options.getChannel("channel") ?? "";

    const queue = useQueue(interaction.guildId);
    const voiceChannel = interaction.member.voice.channel;
    const meChannel = interaction.guild.members.me.voice.channel;

    if (!inputSong) {
      if (!queue?.currentTrack)
        return await interaction.reply(
          interaction.client.i18n.t("commands.play.no_queue"),
        );
      if (queue.node.isPaused()) {
        return interaction.client.commands
          .get("resume")
          .function.command.execute(interaction);
      } else {
        return interaction.client.commands
          .get("pause")
          .function.command.execute(interaction);
      }
    }
    if (!queue?.currentTrack && (inputSkip || inputPosition))
      return await interaction.reply(
        interaction.client.i18n.t("commands.play.no_queue"),
      );
    const djDenial = getDjDenial(interaction, queue, {
      notOwner: "commands.play.currently_playing",
      notDj: "commands.play.not_a_dj",
    });

    if (djDenial)
      return await interaction.reply(interaction.client.i18n.t(djDenial));
    if (!inputChannel && !voiceChannel && !meChannel)
      return await interaction.reply(
        interaction.client.i18n.t("commands.play.not_in_channel"),
      );

    await interaction.deferReply();

    const player = useMainPlayer();
    const channel = voiceChannel || inputChannel || meChannel;

    try {
      if (inputSkip || inputPosition) {
        const result = await player.search(inputSong, {
          requestedBy: interaction.user,
        });

        if (!result.hasTracks())
          return await interaction.editReply(
            interaction.client.i18n.t("commands.play.no_result"),
          );

        insertTracks(
          queue,
          result.playlist ? result.tracks : [result.tracks[0]],
          { position: inputPosition, skip: inputSkip },
        );
      } else {
        await player.play(channel, inputSong, {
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
          interaction.client.i18n.t("commands.play.can_not_connect"),
        );
      if (isNoResultError(error))
        return await interaction.editReply(
          interaction.client.i18n.t("commands.play.no_result"),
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
