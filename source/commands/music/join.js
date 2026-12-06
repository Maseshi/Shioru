const {
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits,
  InteractionContextType,
  ApplicationIntegrationType,
} = require("discord.js");
const { useMainPlayer, useQueue } = require("discord-player");
const { createQueueOptions, getDjDenial } = require("../../services/music");

module.exports = {
  permissions: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.Connect],
  data: new SlashCommandBuilder()
    .setName("join")
    .setDescription("Join the audio channel.")
    .setDescriptionLocalizations({ th: "เข้าร่วมช่องสัญญาณเสียง" })
    .setDefaultMemberPermissions(PermissionFlagsBits.Connect)
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall])
    .addChannelOption((option) =>
      option
        .setName("channel")
        .setDescription(
          "The channel you want the bot to participate in advance.",
        )
        .setDescriptionLocalizations({
          th: "ช่องที่คุณต้องการให้บอทเข้าร่วมล่วงหน้า",
        })
        .setRequired(false)
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice),
    ),
  async execute(interaction) {
    const inputChannel = interaction.options.getChannel("channel") ?? "";

    const queue = useQueue(interaction.guildId);

    const djDenial = getDjDenial(interaction, queue, {
      notOwner: "commands.join.another_player_is_playing",
      notDj: "commands.join.not_a_dj",
    });

    if (djDenial)
      return await interaction.reply(interaction.client.i18n.t(djDenial));
    const voiceChannel = interaction.member.voice.channel;
    const meChannel = interaction.guild.members.me.voice.channel;
    const channel = inputChannel || voiceChannel;

    if (!channel)
      return await interaction.reply(
        interaction.client.i18n.t("commands.join.not_in_channel"),
      );
    if (!inputChannel && meChannel?.id === channel.id)
      return await interaction.reply(
        interaction.client.i18n.t("commands.join.already_joined"),
      );

    await interaction.deferReply();

    const guildQueue =
      queue ??
      useMainPlayer().nodes.create(
        interaction.guild,
        createQueueOptions(interaction),
      );

    try {
      await guildQueue.connect(channel);
    } catch (error) {
      if (!queue) guildQueue.delete();
      throw error;
    }

    await interaction.editReply(
      inputChannel
        ? interaction.client.i18n.t("commands.join.channel_joined", {
            channelId: channel.id,
          })
        : interaction.client.i18n.t("commands.join.joined", {
            channelId: channel.id,
          }),
    );
  },
};
