const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  PermissionsBitField,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  ApplicationCommandType,
  ApplicationCommandOptionType,
  ActionRowBuilder,
  ComponentType,
  Colors,
  Collection,
  InteractionContextType,
  ApplicationIntegrationType,
} = require("discord.js");
const { newLines } = require("../../utils/miscUtils");

/**
 * Whether a command can run in the context the interaction came from.
 * Commands without declared contexts are treated as available everywhere.
 */
const isAvailableIn = (command, context) => {
  const contexts = command?.data.contexts;
  return context == null || !contexts?.length || contexts.includes(context);
};

module.exports = {
  ephemeral: true,
  permissions: [PermissionFlagsBits.SendMessages],
  data: new SlashCommandBuilder()
    .setName("help")
    .setDescription("Get help using it.")
    .setDescriptionLocalizations({
      th: "รับความช่วยเหลือเกี่ยวกับการใช้งาน",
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
    .addStringOption((option) =>
      option
        .setName("command")
        .setDescription("The command you want to ask for help, eg play.")
        .setDescriptionLocalizations({
          th: "คำสั่งที่คุณต้องการขอความช่วยเหลือเช่น play",
        })
        .setAutocomplete(true),
    )
    .addStringOption((option) =>
      option
        .setName("context")
        .setDescription("The context you want to ask for help, eg translate.")
        .setDescriptionLocalizations({
          th: "บริบทที่คุณต้องการขอความช่วยเหลือเช่น translate",
        })
        .setAutocomplete(true),
    ),
  async autocomplete(interaction) {
    const focusedOption = interaction.options.getFocused(true);
    const inputCommand = interaction.options.getString("command") ?? "";
    const inputContext = interaction.options.getString("context") ?? "";

    let choices = [];

    if (focusedOption.name === "command") {
      const availableCommands = interaction.client.commands.filter((command) =>
        isAvailableIn(command, interaction.context),
      );

      if (inputCommand) {
        choices = availableCommands
          .map((value) =>
            value.data.name.includes(inputCommand.toLowerCase())
              ? value.data.name
              : null,
          )
          .filter(Boolean)
          .slice(0, 25);
      } else {
        choices = availableCommands
          .sort(() => Math.random() - 0.5)
          .map((value) => value.data.name)
          .slice(0, 25);
      }
    }
    if (focusedOption.name === "context") {
      if (inputContext) {
        choices = interaction.client.contexts
          .map((value) =>
            value.data.name.includes(inputContext.toLowerCase())
              ? value.data.name
              : null,
          )
          .filter(Boolean)
          .slice(0, 25);
      } else {
        choices = interaction.client.contexts
          .sort(() => Math.random() - 0.5)
          .map((value) => value.data.name)
          .slice(0, 25);
      }
    }

    const filtered = choices.filter((choice) =>
      choice.startsWith(focusedOption.value),
    );

    await interaction.respond(
      filtered.map((choice) => ({ name: choice, value: choice })),
    );
  },
  async execute(interaction) {
    let inputCommand = interaction.options.getString("command") ?? "";
    let inputContext = interaction.options.getString("context") ?? "";

    if (inputCommand && inputContext)
      return await interaction.reply(
        interaction.client.i18n.t("commands.help.choose_one", {
          link: "https://discord.com/shioru",
        }),
      );

    // Only list commands that can run where /help was used.
    const clientCommands = interaction.client.temp.commands
      .mapValues((category) =>
        Object.fromEntries(
          Object.entries(category).filter(([name]) =>
            isAvailableIn(
              interaction.client.commands.get(name),
              interaction.context,
            ),
          ),
        ),
      )
      .filter((category) => Object.keys(category).length > 0);
    const commandCategory = {
      developer: {
        emoji: "💻",
        description: interaction.client.i18n.t(
          "commands.help.developer_category",
        ),
      },
      fun: {
        emoji: "🎃",
        description: interaction.client.i18n.t("commands.help.fun_category"),
      },
      information: {
        emoji: "📖",
        description: interaction.client.i18n.t(
          "commands.help.information_category",
        ),
      },
      manager: {
        emoji: "🔪",
        description: interaction.client.i18n.t(
          "commands.help.manager_category",
        ),
      },
      me: {
        emoji: "🦊",
        description: interaction.client.i18n.t("commands.help.me_category"),
      },
      messages: {
        emoji: "💬",
        description: interaction.client.i18n.t(
          "commands.help.messages_category",
        ),
      },
      music: {
        emoji: "🎵",
        description: interaction.client.i18n.t("commands.help.music_category"),
      },
      settings: {
        emoji: "⚙️",
        description: interaction.client.i18n.t(
          "commands.help.settings_category",
        ),
      },
      utility: {
        emoji: "🧰",
        description: interaction.client.i18n.t(
          "commands.help.utility_category",
        ),
      },
    };
    const clientContexts = interaction.client.temp.contexts;

    // Unknown or unavailable inputs fall back to the home page.
    if (!clientCommands.some((category) => category[inputCommand]))
      inputCommand = "";
    if (!clientContexts.some((context) => context.name === inputContext))
      inputContext = "";

    // Production registers commands globally; development registers them in the
    // test guild. DMs and user-installed contexts have no guild to fetch from.
    // Command IDs are only used for mentions, so a failed fetch falls back to 0.
    const [globalCommands, guildCommands] = await Promise.all([
      interaction.client.application.commands
        .fetch()
        .catch(() => new Collection()),
      interaction.guild?.commands.fetch().catch(() => new Collection()) ??
        new Collection(),
    ]);
    const applicationCommands = guildCommands.concat(globalCommands);

    const clientUsername = interaction.client.user.username;
    const clientAvatarURL = interaction.client.user.avatarURL();

    const helpHome = newLines(
      interaction.client.i18n.t("commands.help.greeting_message"),
      interaction.client.i18n.t("commands.help.start_guide"),
      "",
      interaction.client.i18n.t("commands.help.tips"),
      interaction.client.i18n.t("commands.help.can_clickable_some_command"),
      interaction.client.i18n.t("commands.help.symbol_mean"),
      interaction.client.i18n.t("commands.help.ephemeral_tip"),
      interaction.client.i18n.t("commands.help.ephemeral_symbols"),
      interaction.client.i18n.t("commands.help.other_links", {
        invite_link: "https://shiorus.web.app/invite",
        status_link: "https://shioru.statuspage.io/",
        translation_link: "https://crowdin.com/project/shioru",
        website_link: "https://shiorus.web.app",
      }),
    );
    const helpContexts = newLines(
      "# `{{name}}`",
      interaction.client.i18n.t("commands.help.context_type"),
      interaction.client.i18n.t("commands.help.context_cooldown"),
      interaction.client.i18n.t("commands.help.context_client_permissions"),
      interaction.client.i18n.t("commands.help.context_user_permissions"),
    );
    const helpCommand = newLines(
      "# </{{name}}:{{id}}>",
      interaction.client.i18n.t("commands.help.command_category"),
      interaction.client.i18n.t("commands.help.command_description"),
      interaction.client.i18n.t("commands.help.command_ephemeral"),
      interaction.client.i18n.t("commands.help.command_cooldown"),
      interaction.client.i18n.t("commands.help.command_client_permissions"),
      interaction.client.i18n.t("commands.help.command_user_permissions"),
      interaction.client.i18n.t("commands.help.command_usage"),
      "```cpp\n{{usage}}\n```",
      interaction.client.i18n.t("commands.help.command_subcommand"),
      "{{subcommand}}",
    );

    const updateCommandMenu = (menu, input) => {
      const clientCategory =
        clientCommands.find(
          (value) => value[input] && value[input].name === input,
        ) ?? clientCommands.get(input);

      for (const command in clientCategory) {
        const commandName = clientCategory[command].name;
        const commandDescription =
          clientCategory[command].description[interaction.locale] ??
          clientCategory[command].description["en-US"];

        menu.addOptions(
          new StringSelectMenuOptionBuilder()
            .setLabel(
              commandName.charAt(0).toUpperCase() + commandName.slice(1),
            )
            .setDefault(commandName === input)
            .setDescription(commandDescription)
            .setValue(commandName),
        );
      }
    };
    const updateContextsSelection = (embed, selection) => {
      const clientContext = clientContexts.find(
        (value) => value.name === selection,
      );
      const guildCommand = applicationCommands.find(
        (command) =>
          command.type !== ApplicationCommandType.ChatInput &&
          command.name === selection,
      );
      const name = clientContext.name;
      const type = clientContext.type;
      const cooldown = clientContext.cooldown;
      const clientPermissions = clientContext.permissions
        ? new PermissionsBitField(clientContext.permissions).toArray()
        : interaction.client.i18n.t("commands.help.none");
      const userPermissions = guildCommand?.defaultMemberPermissions
        ? guildCommand.defaultMemberPermissions.toArray()
        : interaction.client.i18n.t("commands.help.none");

      embed.setDescription(
        helpContexts
          .replace("{{name}}", name)
          .replace(
            "{{type}}",
            type === ApplicationCommandType.Message ? "ข้อความ" : "ผู้ใช้",
          )
          .replace(
            "{{cooldown}}",
            interaction.client.i18n.t("commands.help.cooldown_time", {
              cooldown,
            }),
          )
          .replace("{{client_permissions}}", clientPermissions)
          .replace("{{user_permissions}}", userPermissions),
      );
    };
    const updateCommandSelection = (embed, selection) => {
      const clientCommand = clientCommands.find(
        (value) => value[selection] && value[selection].name === selection,
      )[selection];
      const guildCommand = applicationCommands.find(
        (command) =>
          command.type === ApplicationCommandType.ChatInput &&
          command.name === selection,
      );
      const id = guildCommand ? guildCommand.id : 0;
      const name = clientCommand.name;
      const description =
        clientCommand.description[interaction.locale] ??
        clientCommand.description["en-US"];
      const cooldown = clientCommand.cooldown;
      const category = clientCommand.category;
      const usage = clientCommand.usage;
      const ephemeral = clientCommand.ephemeral;
      const clientPermissions = clientCommand.permissions
        ? new PermissionsBitField(clientCommand.permissions).toArray()
        : interaction.client.i18n.t("commands.help.none");
      const userPermissions = guildCommand?.defaultMemberPermissions
        ? guildCommand.defaultMemberPermissions.toArray()
        : interaction.client.i18n.t("commands.help.none");
      const options = guildCommand?.options
        ? newLines(
            ...guildCommand.options
              .filter((option) =>
                [
                  ApplicationCommandOptionType.Subcommand,
                  ApplicationCommandOptionType.SubcommandGroup,
                ].includes(option.type),
              )
              .map((option) => {
                const optionName = option.name;
                const optionDescription =
                  option.descriptionLocalizations?.[interaction.locale] ??
                  option.description ??
                  interaction.client.i18n.t("commands.help.none");
                const optionOptions = option.options
                  ? option.options
                      .filter((nestedOption) =>
                        [
                          ApplicationCommandOptionType.Subcommand,
                          ApplicationCommandOptionType.SubcommandGroup,
                        ].includes(nestedOption.type),
                      )
                      .map((nestedOption) => {
                        const subOptionName = nestedOption.name;
                        const subOptionDescription =
                          nestedOption.descriptionLocalizations?.[
                            interaction.locale
                          ] ??
                          nestedOption.description ??
                          interaction.client.i18n.t("commands.help.none");

                        return ` - </${name} ${optionName} ${subOptionName}:${id}>: ${subOptionDescription}`;
                      })
                  : null;

                return optionOptions
                  ? newLines(
                      `- </${name} ${optionName}:${id}>: ${optionDescription}`,
                      ...optionOptions,
                    )
                  : `- </${name} ${optionName}:${id}>: ${optionDescription}`;
              }),
          ) || interaction.client.i18n.t("commands.help.none")
        : interaction.client.i18n.t("commands.help.none");

      embed.setDescription(
        helpCommand
          .replace("{{name}}", name)
          .replace("{{id}}", id)
          .replace("{{description}}", description)
          .replace(
            "{{ephemeral}}",
            interaction.client.i18n.t(
              ephemeral === "always"
                ? "commands.help.ephemeral_always"
                : ephemeral
                  ? "commands.help.ephemeral_supported"
                  : "commands.help.ephemeral_unsupported",
            ),
          )
          .replace(
            "{{cooldown}}",
            interaction.client.i18n.t("commands.help.cooldown_time", {
              cooldown,
            }),
          )
          .replace("{{category}}", category)
          .replace("{{usage}}", usage)
          .replace("{{client_permissions}}", clientPermissions)
          .replace("{{user_permissions}}", userPermissions)
          .replace("{{subcommand}}", options),
      );
    };
    const updateComponents = (menu, select) => {
      menu.options.find((option) => option.data.default)?.setDefault(false);
      menu.options
        .find((option) => option.data.value === select)
        ?.setDefault(true);
    };

    const helpEmbed = new EmbedBuilder()
      .setColor(Colors.Blue)
      .setTitle(interaction.client.i18n.t("commands.help.ask_for_help"))
      .setURL("https://shiorus.web.app/commands")
      .setAuthor({
        name: clientUsername,
        iconURL: clientAvatarURL,
        url: "https://shiorus.web.app",
      })
      .setDescription(helpHome)
      .setTimestamp()
      .setFooter({
        text: interaction.client.i18n.t(
          "commands.help.refer_from_user_language",
        ),
        iconURL:
          "https://support.content.office.net/media/5f1b4e45-ae8f-4977-82c9-c56569e4425a.png",
      });
    const helpSelect = new StringSelectMenuBuilder()
      .setCustomId("help-menu")
      .setPlaceholder(interaction.client.i18n.t("commands.help.select_page"))
      .addOptions(
        new StringSelectMenuOptionBuilder()
          .setEmoji("📓")
          .setDefault(inputCommand || inputContext ? false : true)
          .setLabel(interaction.client.i18n.t("commands.help.general_page"))
          .setDescription(
            interaction.client.i18n.t("commands.help.general_information"),
          )
          .setValue("home"),
        new StringSelectMenuOptionBuilder()
          .setEmoji("🖱️")
          .setDefault(inputContext ? true : false)
          .setLabel(interaction.client.i18n.t("commands.help.context_page"))
          .setDescription(
            interaction.client.i18n.t("commands.help.context_information"),
          )
          .setValue("contexts"),
        ...clientCommands.map((value, key) =>
          new StringSelectMenuOptionBuilder()
            .setEmoji(commandCategory[key].emoji)
            .setDefault(
              inputCommand
                ? ((value[inputCommand] &&
                    value[inputCommand].name === inputCommand) ??
                    false)
                : false,
            )
            .setLabel(key.charAt(0).toUpperCase() + key.slice(1))
            .setDescription(commandCategory[key].description)
            .setValue(key),
        ),
      );
    const helpCommandsSelect = new StringSelectMenuBuilder()
      .setCustomId("help-commands-menu")
      .setPlaceholder(
        interaction.client.i18n.t("commands.help.choose_command_to_survey"),
      );
    const helpContextsSelect = new StringSelectMenuBuilder()
      .setCustomId("help-contexts-menu")
      .setPlaceholder(
        interaction.client.i18n.t("commands.help.choose_context_to_survey"),
      )
      .addOptions(
        ...clientContexts.map((value, key) =>
          new StringSelectMenuOptionBuilder()
            .setDefault(inputContext ? value.name === inputContext : false)
            .setLabel(key.charAt(0).toUpperCase() + key.slice(1))
            .setValue(key),
        ),
      );
    const helpRow = new ActionRowBuilder().addComponents(helpSelect);
    const helpCommandsRow = new ActionRowBuilder().addComponents(
      helpCommandsSelect,
    );
    const helpContextsRow = new ActionRowBuilder().addComponents(
      helpContextsSelect,
    );

    if (inputContext) {
      updateContextsSelection(helpEmbed, inputContext);
    }
    if (inputCommand) {
      updateCommandMenu(helpCommandsSelect, inputCommand);
      updateCommandSelection(helpEmbed, inputCommand);
    }

    const response = await interaction.reply({
      embeds: [helpEmbed],
      components: inputContext
        ? [helpRow, helpContextsRow]
        : inputCommand
          ? [helpRow, helpCommandsRow]
          : [helpRow],
    });
    const collection = response.createMessageComponentCollector({
      componentType: ComponentType.StringSelect,
      filter: (inter) =>
        inter.user.id === interaction.user.id &&
        ["help-menu", "help-commands-menu", "help-contexts-menu"].includes(
          inter.customId,
        ),
      time: 120_000,
    });

    collection.on("collect", async (inter) => {
      const customId = inter.customId;
      const selection = inter.values[0];

      if (customId === "help-menu") {
        switch (selection) {
          case "home": {
            helpEmbed.setDescription(helpHome);
            updateComponents(helpSelect, selection);
            await inter.update({
              embeds: [helpEmbed],
              components: [helpRow],
            });
            break;
          }
          case "contexts": {
            const contexts = clientContexts.map((_value, key) => `\`${key}\``);

            helpEmbed.setDescription(contexts.join(", "));
            updateComponents(helpSelect, selection);
            await inter.update({
              embeds: [helpEmbed],
              components: [helpRow, helpContextsRow],
            });
            break;
          }
          default: {
            const commands = [];
            const category = clientCommands.get(selection);

            for (const index in category) {
              const guildCommand = applicationCommands.find(
                (command) =>
                  command.type === ApplicationCommandType.ChatInput &&
                  command.name === category[index].name,
              );
              const commandID = guildCommand ? guildCommand.id : 0;
              const commandName = category[index].name;
              const commandDescription =
                category[index].description[interaction.locale] ??
                category[index].description["en-US"];
              const ephemeral = category[index].ephemeral;
              const ephemeralSymbol =
                ephemeral === "always" ? "🔐 " : ephemeral ? "🔒 " : "";

              commands.push(
                `- ${ephemeralSymbol}</${commandName}:${commandID}>: ${commandDescription}`,
              );
            }

            helpEmbed.setDescription(newLines(...commands));
            helpCommandsSelect.spliceOptions(
              0,
              helpCommandsSelect.options.length,
            );
            updateCommandMenu(helpCommandsSelect, selection);
            updateComponents(helpSelect, selection);
            await inter.update({
              embeds: [helpEmbed],
              components: [helpRow, helpCommandsRow],
            });
            break;
          }
        }
      }
      if (customId === "help-commands-menu") {
        updateCommandSelection(helpEmbed, selection);
        updateComponents(
          helpSelect,
          clientCommands.find(
            (value) => value[selection] && value[selection].name === selection,
          )[selection].category,
        );
        updateComponents(helpCommandsSelect, selection);
        await inter.update({
          embeds: [helpEmbed],
          components: [helpRow, helpCommandsRow],
        });
      }
      if (customId === "help-contexts-menu") {
        updateContextsSelection(helpEmbed, selection);
        updateComponents(helpSelect, "contexts");
        updateComponents(helpContextsSelect, selection);
        await inter.update({
          embeds: [helpEmbed],
          components: [helpRow, helpContextsRow],
        });
      }
    });
    collection.on("end", async (_collected) => {
      helpEmbed.setColor(Colors.Default).setDescription(
        newLines(
          interaction.client.i18n.t("commands.help.timeout_for_help", {
            command_name: interaction.commandName,
            command_id: interaction.commandId,
          }),
          "",
          interaction.client.i18n.t("commands.help.info"),
          interaction.client.i18n.t("commands.help.remaining_time"),
        ),
      );
      await interaction.editReply({
        embeds: [helpEmbed],
        components: [],
      });
    });
  },
};
