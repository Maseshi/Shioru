const { Events, EmbedBuilder } = require("discord.js");
const { submitNotification } = require("../services/notification");

module.exports = {
  name: Events.VoiceStateUpdate,
  once: false,
  async execute(oldState, newState) {
    const voiceStateUpdateEmbed = new EmbedBuilder()
      .setTitle(
        newState.client.i18n.t("events.voiceStateUpdate.voice_notification"),
      )
      .setDescription(
        newState.client.i18n.t("events.voiceStateUpdate.voice_update", {
          oldState: oldState.name,
          newState: newState.id,
        }),
      )
      .setTimestamp()
      .setColor("Yellow");

    await submitNotification(
      newState.client,
      newState.guild,
      Events.VoiceStateUpdate,
      voiceStateUpdateEmbed,
    );
  },
};
