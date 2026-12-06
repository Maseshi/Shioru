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
    .setName("leave")
    .setDescription("Exits the current audio channel.")
    .setDescriptionLocalizations({ th: "ออกจากช่องสัญญาณเสียงปัจจุบัน" })
    .setDefaultMemberPermissions()
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall]),
  async execute(interaction) {
    const queue = useQueue(interaction.guildId);

    const meChannel = interaction.guild.members.me.voice.channel;

    const djDenial = getDjDenial(interaction, queue, {
      notOwner: "commands.leave.another_player_is_playing",
      notDj: "commands.leave.not_a_dj",
    });

    if (djDenial)
      return await interaction.reply(interaction.client.i18n.t(djDenial));
    if (!meChannel || !queue)
      return await interaction.reply(
        interaction.client.i18n.t("commands.leave.not_in_any_channel"),
      );

    queue.delete();
    await interaction.reply(
      interaction.client.i18n.t("commands.leave.now_leave"),
    );
  },
};
