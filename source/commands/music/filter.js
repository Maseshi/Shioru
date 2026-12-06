const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  InteractionContextType,
  ApplicationIntegrationType,
} = require("discord.js");
const { AudioFilters, useQueue } = require("discord-player");
const { getDjDenial } = require("../../services/music");

module.exports = {
  permissions: [PermissionFlagsBits.SendMessages],
  data: new SlashCommandBuilder()
    .setName("filter")
    .setDescription("Add more powerful filters to your music.")
    .setDescriptionLocalizations({
      th: "ใส่ฟิลเตอร์ในเพลงของคุณให้มีพลังมากขึ้น",
    })
    .setDefaultMemberPermissions()
    .setContexts([InteractionContextType.Guild])
    .setIntegrationTypes([ApplicationIntegrationType.GuildInstall])
    .addSubcommand((subcommand) =>
      subcommand
        .setName("add")
        .setDescription("Add a filter to the queue.")
        .setDescriptionLocalizations({ th: "เพิ่มฟิลเตอร์เข้าไปในคิว" })
        .addStringOption((option) =>
          option
            .setName("filter")
            .setDescription("The filters you want to use.")
            .setDescriptionLocalizations({
              th: 'รูปแบบเสียงที่คุณต้องการใช้ คุณสามารถระบุเพิ่มเติมได้โดยใช้ "," สำหรับรุปแบบหลายรายการ',
            })
            .setRequired(true)
            .setAutocomplete(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("remove")
        .setDescription("Remove the filter in the queue.")
        .setDescriptionLocalizations({ th: "ลบฟิลเตอร์ในคิว" })
        .addStringOption((option) =>
          option
            .setName("filter")
            .setDescription("The filters you want to use.")
            .setDescriptionLocalizations({
              th: 'รูปแบบเสียงที่คุณต้องการใช้ คุณสามารถระบุเพิ่มเติมได้โดยใช้ "," สำหรับรุปแบบหลายรายการ',
            })
            .setRequired(true)
            .setAutocomplete(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("set")
        .setDescription("Set all new queue filters.")
        .setDescriptionLocalizations({ th: "ตั้งค่าฟิลเตอร์ในคิวใหม่ทั้งหมด" })
        .addStringOption((option) =>
          option
            .setName("filter")
            .setDescription("The filters you want to use.")
            .setDescriptionLocalizations({
              th: 'รูปแบบเสียงที่คุณต้องการใช้ คุณสามารถระบุเพิ่มเติมได้โดยใช้ "," สำหรับรุปแบบหลายรายการ',
            })
            .setRequired(true)
            .setAutocomplete(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("list")
        .setDescription("See all supported filters.")
        .setDescriptionLocalizations({ th: "ดูฟิลเตอร์ทั้งหมดที่รองรับ" }),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("now")
        .setDescription("View filters that are currently queued.")
        .setDescriptionLocalizations({ th: "ดูฟิลเตอร์ที่อยู่คิวตอนนี้" }),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("clear")
        .setDescription("Remove all filters in the queue.")
        .setDescriptionLocalizations({ th: "ลบฟิลเตอร์ทั้งหมดในคิว" }),
    ),
  async autocomplete(interaction) {
    const subcommand = interaction.options.getSubcommand();
    // The option takes comma-separated names: keep the ones already typed and
    // complete only the last.
    const parts = interaction.options.getFocused().split(",");
    const typed = parts.pop().trim().toLowerCase();
    const chosen = parts.map((part) => part.trim()).filter(Boolean);
    const chosenLower = new Set(chosen.map((name) => name.toLowerCase()));
    const prefix = chosen.length ? `${chosen.join(", ")}, ` : "";
    const enabled = useQueue(interaction.guildId)?.filters.ffmpeg.filters ?? [];
    const candidates =
      subcommand === "remove"
        ? enabled
        : subcommand === "add"
          ? AudioFilters.names.filter((name) => !enabled.includes(name))
          : AudioFilters.names;

    const matches = candidates.filter(
      (name) =>
        !chosenLower.has(name.toLowerCase()) &&
        name.toLowerCase().includes(typed),
    );
    const startsWithTyped = (name) => name.toLowerCase().startsWith(typed);

    await interaction.respond(
      [
        ...matches.filter(startsWithTyped),
        ...matches.filter((name) => !startsWithTyped(name)),
      ]
        .map((name) => `${prefix}${name}`)
        .filter((value) => value.length <= 100)
        .slice(0, 25)
        .map((value) => ({ name: value, value })),
    );
  },
  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const inputFilters = interaction.options.getString("filter") ?? "";

    const queue = useQueue(interaction.guildId);
    const filterList = AudioFilters.names;
    // Built-in names are mixed case (e.g. "8D"); match input case-insensitively.
    const filtersByLowerName = new Map(
      filterList.map((name) => [name.toLowerCase(), name]),
    );
    const filterString = inputFilters
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    const filterEmbed = {
      content: interaction.client.i18n.t("commands.filter.sound_filtering"),
      embeds: [
        new EmbedBuilder()
          .setTitle(
            interaction.client.i18n.t("commands.filter.available_filter"),
          )
          .setDescription(
            interaction.client.i18n.t(
              "commands.filter.available_filter_description",
              {
                filterCount: filterList.length,
                filterNames: filterList.join(", "),
              },
            ),
          )
          .setColor("Blue"),
      ],
    };

    const checkFilters = (filters) => ({
      valid: filters
        .map((filter) => filtersByLowerName.get(filter.toLowerCase()))
        .filter(Boolean),
      invalid: filters.filter(
        (filter) => !filtersByLowerName.has(filter.toLowerCase()),
      ),
    });
    const { valid: validFilters, invalid: invalidFilters } =
      checkFilters(filterString);
    const enabledFilters = queue?.filters.ffmpeg.filters ?? [];

    if (!queue)
      return await interaction.reply(
        interaction.client.i18n.t("commands.filter.no_queue"),
      );
    const djDenial = getDjDenial(interaction, queue, {
      notOwner: "commands.filter.not_queue_owner",
      notDj: "commands.filter.not_a_dj",
    });

    if (djDenial)
      return await interaction.reply(interaction.client.i18n.t(djDenial));

    switch (subcommand) {
      case "add": {
        if (!filterString.length) return await interaction.reply(filterEmbed);
        if (invalidFilters.length > 0)
          return await interaction.reply(
            interaction.client.i18n.t("commands.filter.unknown_filter", {
              unknownFilters: invalidFilters.join(", "),
            }),
          );

        // Applying filters restarts the stream, which can outlast
        // Discord's 3-second reply window.
        await interaction.deferReply();
        await queue.filters.ffmpeg.setFilters([
          ...new Set([...enabledFilters, ...validFilters]),
        ]);
        await interaction.editReply(
          interaction.client.i18n.t("commands.filter.add_filter", {
            filterNames: validFilters.join(", "),
          }),
        );
        break;
      }
      case "remove": {
        if (!filterString.length) return await interaction.reply(filterEmbed);
        if (invalidFilters.length > 0)
          return await interaction.reply(
            interaction.client.i18n.t("commands.filter.unknown_filter", {
              unknownFilters: invalidFilters.join(", "),
            }),
          );

        await interaction.deferReply();
        await queue.filters.ffmpeg.setFilters(
          enabledFilters.filter((name) => !validFilters.includes(name)),
        );
        await interaction.editReply(
          interaction.client.i18n.t("commands.filter.remove_filter", {
            filterNames: validFilters.join(", "),
          }),
        );
        break;
      }
      case "set": {
        if (!filterString.length) return await interaction.reply(filterEmbed);
        if (invalidFilters.length > 0)
          return await interaction.reply(
            interaction.client.i18n.t("commands.filter.unknown_filter", {
              unknownFilters: invalidFilters.join(", "),
            }),
          );

        await interaction.deferReply();
        await queue.filters.ffmpeg.setFilters(validFilters);
        await interaction.editReply(
          interaction.client.i18n.t("commands.filter.set_filter", {
            filterNames: validFilters.join(", "),
          }),
        );
        break;
      }
      case "list": {
        const availableEmbed = new EmbedBuilder()
          .setTitle(
            interaction.client.i18n.t("commands.filter.available_filter"),
          )
          .setDescription(
            interaction.client.i18n.t(
              "commands.filter.available_filter_description",
              {
                filterCount: filterList.length,
                filterNames: filterList.join(", "),
              },
            ),
          )
          .setColor("Green");

        await interaction.reply({
          content: interaction.client.i18n.t("commands.filter.sound_filtering"),
          embeds: [availableEmbed],
        });
        break;
      }
      case "now": {
        const filtersName = enabledFilters.join(", ");
        const filtersSize = enabledFilters.length;
        const listEmbed = new EmbedBuilder()
          .setTitle(
            interaction.client.i18n.t("commands.filter.list_filter_title"),
          )
          .setDescription(
            filtersSize
              ? interaction.client.i18n.t(
                  "commands.filter.list_filter_description",
                  { filterCount: filtersSize, filterNames: filtersName },
                )
              : interaction.client.i18n.t(
                  "commands.filter.list_filter_description_empty",
                ),
          )
          .setColor("Blue");

        await interaction.reply({ embeds: [listEmbed] });
        break;
      }
      case "clear": {
        await interaction.deferReply();
        await queue.filters.ffmpeg.setFilters(false);
        await interaction.editReply(
          interaction.client.i18n.t("commands.filter.clear_filter"),
        );
        break;
      }
      default: {
        return await interaction.reply(
          interaction.client.i18n.t("commands.filter.unknown_input_option"),
        );
      }
    }
  },
};
