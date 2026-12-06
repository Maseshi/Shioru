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
    .setName("previous")
    .setDescription("Return to the previous song.")
    .setDescriptionLocalizations({ th: "กลับไปยังเพลงก่อนหน้านี้" })
    .setDefaultMemberPermissions()
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall]),
  async execute(interaction) {
    const queue = useQueue(interaction.guildId);

    if (!queue)
      return await interaction.reply(
        interaction.client.i18n.t("commands.previous.no_queue"),
      );
    const djDenial = getDjDenial(interaction, queue, {
      notOwner: "commands.previous.not_owner",
      notDj: "commands.previous.not_a_dj",
    });

    if (djDenial)
      return await interaction.reply(interaction.client.i18n.t(djDenial));
    if (queue.history.isEmpty())
      return await interaction.reply(
        interaction.client.i18n.t("commands.previous.no_previous_song_queue"),
      );

    // Playing the previous track builds a new stream, which can outlast
    // Discord's 3-second reply window.
    await interaction.deferReply();
    await queue.history.previous();
    await interaction.editReply(
      interaction.client.i18n.t("commands.previous.previous"),
    );
  },
};
