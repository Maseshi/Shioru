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
    .setName("remove")
    .setDescription("Remove song from the queue")
    .setDescriptionLocalizations({ th: "ลบเพลงออกจากคิว" })
    .setDefaultMemberPermissions()
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall])
    .addIntegerOption((option) =>
      option
        .setName("number")
        .setDescription("The number of songs to be deleted.")
        .setDescriptionLocalizations({ th: "หมายเลขของเพลงที่ต้องการจะลบ" })
        .setRequired(true)
        .setMinValue(1),
    ),
  async execute(interaction) {
    const inputAmount = interaction.options.getInteger("number");

    const queue = useQueue(interaction.guildId);

    if (!queue)
      return await interaction.reply(
        interaction.client.i18n.t("commands.remove.no_queue"),
      );
    const djDenial = getDjDenial(interaction, queue, {
      notOwner: "commands.remove.not_owner",
      notDj: "commands.remove.not_a_dj",
    });

    if (djDenial)
      return await interaction.reply(interaction.client.i18n.t(djDenial));
    if (inputAmount > queue.tracks.size)
      return await interaction.reply(
        interaction.client.i18n.t("commands.remove.too_much"),
      );

    const track = queue.node.remove(inputAmount - 1);
    await interaction.reply(
      interaction.client.i18n.t("commands.remove.removed", {
        songName: track.title,
      }),
    );
  },
};
