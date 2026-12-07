const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  Colors,
  InteractionContextType,
  ApplicationIntegrationType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} = require("discord.js");
const {
  deleteUserData,
  deleteGuildData,
} = require("../../repositories/privacy");

module.exports = {
  cooldown: 60,
  permissions: [PermissionFlagsBits.SendMessages],
  data: new SlashCommandBuilder()
    .setName("forget")
    .setDescription("Manage your personal data stored by Shioru.")
    .setDescriptionLocalizations({
      th: "จัดการข้อมูลส่วนตัวของคุณที่ Shioru จัดเก็บไว้",
    })
    .setDefaultMemberPermissions()
    .setContexts([
      InteractionContextType.BotDM,
      InteractionContextType.Guild,
      InteractionContextType.PrivateChannel,
    ])
    .setIntegrationTypes([
      ApplicationIntegrationType.GuildInstall,
      ApplicationIntegrationType.UserInstall,
    ])
    .addSubcommand((subcommand) =>
      subcommand
        .setName("me")
        .setDescription("Delete your profile and leaderboard data.")
        .setDescriptionLocalizations({
          th: "ลบโปรไฟล์และข้อมูลกระดานอันดับของคุณ",
        }),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("guild")
        .setDescription(
          "Delete saved server and leaderboard data and remove the bot.",
        )
        .setDescriptionLocalizations({
          th: "ลบข้อมูลกิลด์และกระดานอันดับ พร้อมนำบอทออก",
        }),
    ),
  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const userId = interaction.user.id;

    switch (subcommand) {
      case "me": {
        const confirmRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("confirm-delete-me")
            .setLabel(interaction.client.i18n.t("commands.forget.confirm"))
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId("cancel-delete")
            .setLabel(interaction.client.i18n.t("commands.forget.cancel"))
            .setStyle(ButtonStyle.Secondary),
        );

        const confirmEmbed = new EmbedBuilder()
          .setColor(Colors.Red)
          .setTitle(interaction.client.i18n.t("commands.forget.title"))
          .setDescription(
            interaction.client.i18n.t("commands.forget.description"),
          )
          .setTimestamp();

        const response = await interaction.reply({
          embeds: [confirmEmbed],
          components: [confirmRow],
          ephemeral: true,
        });

        try {
          const btn = await response.awaitMessageComponent({
            filter: (i) => i.user.id === userId,
            componentType: ComponentType.Button,
            time: 30_000,
          });

          if (btn.customId === "confirm-delete-me") {
            await btn.deferUpdate();
            await deleteUserData(userId);

            const successEmbed = new EmbedBuilder()
              .setColor(Colors.Green)
              .setTitle(
                interaction.client.i18n.t("commands.forget.success_title"),
              )
              .setDescription(
                interaction.client.i18n.t("commands.forget.success"),
              )
              .setTimestamp();

            await interaction.editReply({
              embeds: [successEmbed],
              components: [],
            });
          } else {
            await btn.update({
              content: interaction.client.i18n.t("commands.forget.cancelled"),
              embeds: [],
              components: [],
            });
          }
        } catch (error) {
          console.error("Failed to delete user data:", error);
          await interaction.editReply({
            content: interaction.client.i18n.t("commands.forget.error"),
            embeds: [],
            components: [],
          });
        }
        break;
      }
      case "guild": {
        if (!interaction.guild) {
          return await interaction.reply({
            content: interaction.client.i18n.t("commands.forget.guild_only"),
            ephemeral: true,
          });
        }

        if (
          !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)
        ) {
          return await interaction.reply({
            content: interaction.client.i18n.t("commands.forget.no_permission"),
            ephemeral: true,
          });
        }

        const confirmRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("confirm-delete-guild")
            .setLabel(
              interaction.client.i18n.t("commands.forget.guild_confirm"),
            )
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId("cancel-delete")
            .setLabel(interaction.client.i18n.t("commands.forget.cancel"))
            .setStyle(ButtonStyle.Secondary),
        );

        const confirmEmbed = new EmbedBuilder()
          .setColor(Colors.Red)
          .setTitle(interaction.client.i18n.t("commands.forget.guild_title"))
          .setDescription(
            interaction.client.i18n.t("commands.forget.guild_description"),
          )
          .setTimestamp();

        const response = await interaction.reply({
          embeds: [confirmEmbed],
          components: [confirmRow],
          ephemeral: true,
        });

        try {
          const btn = await response.awaitMessageComponent({
            filter: (i) => i.user.id === userId,
            componentType: ComponentType.Button,
            time: 30_000,
          });

          if (btn.customId === "confirm-delete-guild") {
            await btn.deferUpdate();
            await deleteGuildData(interaction.guild.id);

            await interaction.editReply({
              content: interaction.client.i18n.t(
                "commands.forget.guild_success",
              ),
              embeds: [],
              components: [],
            });

            await interaction.guild.leave();
          } else {
            await btn.update({
              content: interaction.client.i18n.t("commands.forget.cancelled"),
              embeds: [],
              components: [],
            });
          }
        } catch (error) {
          console.error("Failed to delete guild data:", error);
          await interaction.editReply({
            content: interaction.client.i18n.t("commands.forget.error"),
            embeds: [],
            components: [],
          });
        }
        break;
      }
    }
  },
};
