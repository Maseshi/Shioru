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
    .setName("shuffle")
    .setDescription("Shuffle queue")
    .setDescriptionLocalizations({ th: "สับเปลี่ยนในคิว" })
    .setDefaultMemberPermissions()
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall]),
  async execute(interaction) {
    const queue = useQueue(interaction.guildId);

    if (!queue)
      return await interaction.reply(
        interaction.client.i18n.t("commands.shuffle.no_queue"),
      );
    const djDenial = getDjDenial(interaction, queue, {
      notOwner: "commands.shuffle.not_owner",
      notDj: "commands.shuffle.not_a_dj",
    });

    if (djDenial)
      return await interaction.reply(interaction.client.i18n.t(djDenial));

    queue.tracks.shuffle();
    await interaction.reply(
      interaction.client.i18n.t("commands.shuffle.now_shuffle"),
    );
  },
};
