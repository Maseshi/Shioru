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
    .setName("related")
    .setDescription("Songs related to the currently playing song")
    .setDescriptionLocalizations({ th: "เพลงที่เกี่ยวข้องกับเพลงที่เล่นอยู่" })
    .setDefaultMemberPermissions()
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall])
    .addSubcommand((option) =>
      option
        .setName("add")
        .setDescription("Add related songs to the queue.")
        .setDescriptionLocalizations({ th: "เพิ่มเพลงที่เกี่ยวข้องลงในคิว." }),
    ),
  async execute(interaction) {
    const queue = useQueue(interaction.guildId);

    if (!queue)
      return await interaction.reply(
        interaction.client.i18n.t("commands.related.no_queue"),
      );
    const djDenial = getDjDenial(interaction, queue, {
      notOwner: "commands.related.not_queue_owner",
      notDj: "commands.related.not_a_dj",
    });

    if (djDenial)
      return await interaction.reply(interaction.client.i18n.t(djDenial));

    await interaction.deferReply();

    const track = queue.currentTrack;
    const related = track?.extractor
      ? await track.extractor.getRelatedTracks(track, queue.history)
      : null;
    const queuedUrls = new Set(queue.tracks.map((queued) => queued.url));
    const relatedTrack = related?.tracks.find(
      (candidate) =>
        candidate.url !== track.url && !queuedUrls.has(candidate.url),
    );

    if (!relatedTrack)
      return await interaction.editReply(
        interaction.client.i18n.t("handlers.player.noRelated.no_related"),
      );

    relatedTrack.requestedBy = interaction.user;
    queue.addTrack(relatedTrack);
    await interaction.editReply(
      interaction.client.i18n.t("commands.related.added_related_song", {
        name: relatedTrack.title,
        duration: relatedTrack.duration,
      }),
    );
  },
};
