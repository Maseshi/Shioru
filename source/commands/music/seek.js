const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  InteractionContextType,
  ApplicationIntegrationType,
} = require("discord.js");
const { useQueue } = require("discord-player");
const { getDjDenial } = require("../../services/music");

module.exports = {
  permissions: [PermissionFlagsBits.SendMessages],
  data: new SlashCommandBuilder()
    .setName("seek")
    .setDescription("Change the duration of the currently playing song")
    .setDescriptionLocalizations({
      th: "เปลี่ยนระยะเวลาของเพลงที่กำลังเล่นอยู่",
    })
    .setDefaultMemberPermissions()
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall])
    .addIntegerOption((option) =>
      option
        .setName("second")
        .setDescription("The time in seconds that you want to seek.")
        .setDescriptionLocalizations({
          th: "เวลาเป็นวินาทีที่คุณต้องการเปลี่ยนช่วง",
        })
        .setRequired(true)
        .setMinValue(0),
    ),
  async execute(interaction) {
    const inputSecond = interaction.options.getInteger("second");

    const queue = useQueue(interaction.guildId);

    if (!queue)
      return await interaction.reply(
        interaction.client.i18n.t("commands.seek.no_queue"),
      );

    const track = queue.currentTrack;

    if (!track)
      return await interaction.reply(
        interaction.client.i18n.t("commands.seek.no_queue"),
      );

    const queueDuration = Math.floor(track.durationMS / 1000);
    const queueFormatDuration = track.duration;

    const djDenial = getDjDenial(interaction, queue, {
      notOwner: "commands.seek.not_owner",
      notDj: "commands.seek.not_a_dj",
    });

    if (djDenial)
      return await interaction.reply(interaction.client.i18n.t(djDenial));
    if (inputSecond == null)
      return await interaction.reply(
        interaction.client.i18n.t("commands.seek.seek_guide", {
          currentPosition: queueDuration,
        }),
      );
    if (inputSecond >= queueDuration)
      return await interaction.reply(
        interaction.client.i18n.t("commands.seek.too_much", {
          trackDuration: queueFormatDuration,
        }),
      );

    // Seeking restarts the stream, which can outlast Discord's 3-second reply
    // window.
    await interaction.deferReply();

    try {
      await queue.node.seek(inputSecond * 1000);
      await interaction.editReply(
        interaction.client.i18n.t("commands.seek.sought"),
      );
    } catch {
      await interaction.editReply(
        interaction.client.i18n.t("commands.seek.no_queue"),
      );
    }
  },
};
