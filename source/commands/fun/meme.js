const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
  Colors,
  resolveColor,
  ComponentType,
  MessageFlags,
  InteractionContextType,
  ApplicationIntegrationType,
} = require("discord.js");

module.exports = {
  permissions: [PermissionFlagsBits.SendMessages],
  data: new SlashCommandBuilder()
    .setName("meme")
    .setDescription("Randomly select the meme you want.")
    .setDescriptionLocalizations({ th: "สุ่มเลือกมีมที่คุณต้องการ" })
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
    .addStringOption((option) =>
      option
        .setName("category")
        .setDescription("Preferred category of meme")
        .setDescriptionLocalizations({ th: "หมวดหมู่ของมีมที่ต้องการ" }),
    ),
  async execute(interaction) {
    const inputCategory = interaction.options.getString("category") ?? "";

    await interaction.deferReply();

    const randomEmbed = async (choice) => {
      const category = ["meme", "Memes_Of_The_Dank", "memes", "dankmemes"];
      const random = choice
        ? choice
        : category[Math.floor(Math.random() * category.length)];

      try {
        const response = await fetch(
          `https://www.reddit.com/r/${random}/random/.json`,
        );
        const post = await response.json();

        if (!Array.isArray(post) || !post.length) {
          return new EmbedBuilder().setColor(Colors.Red).setDescription(
            interaction.client.i18n.t("commands.meme.meme_not_found", {
              memeType: choice,
            }),
          );
        }

        const permalink = post[0].data.children[0].data.permalink;
        const memeUrl = `https://reddit.com${permalink}`;
        const memeImage = post[0].data.children[0].data.url;
        const memeTitle = post[0].data.children[0].data.title;
        const memeUpvotes = post[0].data.children[0].data.ups;
        const memeNumComments = post[0].data.children[0].data.num_comments;
        const memeCreate = post[0].data.children[0].data.created;

        return new EmbedBuilder()
          .setTitle(memeTitle)
          .setURL(memeUrl)
          .setImage(memeImage)
          .setColor(resolveColor("Random"))
          .setFooter({
            text: `👍 ${memeUpvotes} | 💬 ${memeNumComments}`,
          })
          .setTimestamp(new Date(memeCreate) * 1000);
      } catch (error) {
        return new EmbedBuilder()
          .setColor(Colors.Red)
          .setDescription(
            interaction.client.i18n.t("commands.meme.can_not_fetch"),
          );
      }
    };

    const memeEmbed = await randomEmbed(inputCategory);
    const buttonRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("regenMemeButton")
        .setStyle(ButtonStyle.Secondary)
        .setEmoji("🔁"),
    );

    const message = await interaction.editReply({
      embeds: [memeEmbed],
      components: [buttonRow],
    });

    const collector = message.createMessageComponentCollector({
      componentType: ComponentType.Button,
      filter: (inter) => inter.customId === "regenMemeButton",
      time: 60_000,
    });
    let regenerations = 0;

    collector.on("collect", async (response) => {
      // Acknowledge other users' clicks so Discord doesn't show them a failure.
      if (response.user.id !== interaction.user.id)
        return await response.reply({
          content: interaction.client.i18n.t("commands.meme.not_your_button"),
          flags: MessageFlags.Ephemeral,
        });

      if (++regenerations >= 3) collector.stop();
      await response.deferUpdate();

      const randomMemeEmbed = await randomEmbed(inputCategory);

      await interaction.editReply({
        embeds: [randomMemeEmbed],
        components: [buttonRow],
      });
    });
    collector.on("end", async () => {
      buttonRow.components.forEach((button) => button.setDisabled(true));

      await interaction.editReply({ components: [buttonRow] });
    });
  },
};
