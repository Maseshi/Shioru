const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  InteractionContextType,
  ApplicationIntegrationType,
} = require("discord.js");
const { QueueRepeatMode, useQueue } = require("discord-player");
const { getDjDenial } = require("../../services/music");

// discord-player keeps loop and autoplay in one setting (`queue.repeatMode`),
// so only one of them can be active: choosing a mode replaces the previous one.
const modeKeys = {
  [QueueRepeatMode.OFF]: "commands.loop.off",
  [QueueRepeatMode.TRACK]: "commands.loop.track",
  [QueueRepeatMode.QUEUE]: "commands.loop.queue",
  [QueueRepeatMode.AUTOPLAY]: "commands.loop.autoplay",
};

module.exports = {
  permissions: [PermissionFlagsBits.SendMessages],
  data: new SlashCommandBuilder()
    .setName("loop")
    .setDescription("Set the loop mode of the queue, or turn on autoplay.")
    .setDescriptionLocalizations({
      th: "ตั้งโหมดการเล่นซ้ำของคิว หรือเปิดการเล่นอัตโนมัติ",
    })
    .setDefaultMemberPermissions()
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall])
    .addIntegerOption((option) =>
      option
        .setName("mode")
        .setDescription(
          "Off, repeat the current track, repeat the whole queue, or autoplay related tracks.",
        )
        .setDescriptionLocalizations({
          th: "ปิด, เล่นเพลงปัจจุบันซ้ำ, เล่นทั้งคิวซ้ำ หรือเล่นเพลงที่เกี่ยวข้องต่อโดยอัตโนมัติ",
        })
        .setRequired(true)
        .addChoices(
          {
            name: "Off",
            name_localizations: { th: "ปิด" },
            value: QueueRepeatMode.OFF,
          },
          {
            name: "Track (repeat current song)",
            name_localizations: { th: "เพลง (เล่นเพลงปัจจุบันซ้ำ)" },
            value: QueueRepeatMode.TRACK,
          },
          {
            name: "Queue (repeat whole queue)",
            name_localizations: { th: "คิว (เล่นทั้งคิวซ้ำ)" },
            value: QueueRepeatMode.QUEUE,
          },
          {
            name: "Autoplay (play related songs)",
            name_localizations: { th: "อัตโนมัติ (เล่นเพลงที่เกี่ยวข้องต่อ)" },
            value: QueueRepeatMode.AUTOPLAY,
          },
        ),
    ),
  async execute(interaction) {
    const { t } = interaction.client.i18n;
    const queue = useQueue(interaction.guildId);

    if (!queue) return await interaction.reply(t("commands.loop.no_queue"));

    const djDenial = getDjDenial(interaction, queue, {
      notOwner: "commands.loop.not_owner",
      notDj: "commands.loop.not_a_dj",
    });

    if (djDenial) return await interaction.reply(t(djDenial));

    const mode = interaction.options.getInteger("mode");

    queue.setRepeatMode(mode);
    await interaction.reply(
      t("commands.loop.looped", { mode: t(modeKeys[mode]) }),
    );
  },
};
