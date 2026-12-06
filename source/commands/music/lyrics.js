const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  Colors,
  InteractionContextType,
  ApplicationIntegrationType,
} = require("discord.js");
const { useMainPlayer, useQueue } = require("discord-player");

// An embed description holds 4096 characters; leave room for the code fence.
const MAX_LYRICS_LENGTH = 4000;

module.exports = {
  permissions: [PermissionFlagsBits.SendMessages],
  data: new SlashCommandBuilder()
    .setName("lyrics")
    .setDescription("Get lyrics for the currently playing song")
    .setDescriptionLocalizations({
      th: "รับเนื้อเพลงสำหรับเพลงที่กำลังเล่นอยู่",
    })
    .setDefaultMemberPermissions()
    .setContexts([
      InteractionContextType.Guild,
      InteractionContextType.PrivateChannel,
    ])
    .setIntegrationTypes([
      ApplicationIntegrationType.GuildInstall,
      ApplicationIntegrationType.UserInstall,
    ])
    .addStringOption((option) =>
      option
        .setName("name")
        .setDescription("Search for lyrics by desired song name.")
        .setDescriptionLocalizations({
          th: "ค้นหาเนื้อเพลงด้วยชื่อเพลงที่ต้องการ",
        }),
    ),
  async execute(interaction) {
    const inputName = interaction.options.getString("name") ?? "";

    // Queues belong to guilds; there is none in a DM.
    const currentTrack = interaction.guildId
      ? useQueue(interaction.guildId)?.currentTrack
      : null;

    if (!currentTrack && !inputName)
      return await interaction.reply(
        interaction.client.i18n.t("commands.lyrics.no_queue"),
      );

    await interaction.deferReply();

    const songName = inputName || currentTrack.title;
    // Title alone often matches a cover by another artist, so add the artist.
    const query =
      inputName || `${currentTrack.cleanTitle} ${currentTrack.author}`;
    const authorUsername = interaction.user.username;
    const authorAvatar = interaction.user.displayAvatarURL();
    const lyricsEmbed = new EmbedBuilder()
      .setTitle(interaction.client.i18n.t("commands.lyrics.playing_lyrics"))
      .setColor(Colors.Blue)
      .setTimestamp()
      .setFooter({ text: authorUsername, iconURL: authorAvatar });

    const notFound = interaction.client.i18n.t(
      "commands.lyrics.can_not_find_lyrics",
      { songName },
    );

    try {
      const [result] = await useMainPlayer().lyrics.search({ q: query });
      const lyrics = result?.plainLyrics?.trim();

      if (lyrics) {
        lyricsEmbed
          .setTitle(`${result.trackName} - ${result.artistName}`)
          .setDescription(
            `\`\`\`${
              lyrics.length > MAX_LYRICS_LENGTH
                ? `${lyrics.slice(0, MAX_LYRICS_LENGTH)}...`
                : lyrics
            }\`\`\``,
          );
      } else {
        lyricsEmbed.setDescription(`\`\`\`${notFound}\`\`\``);
      }
    } catch {
      lyricsEmbed.setDescription(`\`\`\`${notFound}\`\`\``);
    }

    await interaction.editReply({ embeds: [lyricsEmbed] });
  },
};
