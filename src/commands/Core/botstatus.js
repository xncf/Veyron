
import { SlashCommandBuilder, MessageFlags, ActivityType } from 'discord.js';
import { botConfig, isBotOwner } from '../../config/bot.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { savePresence } from '../../utils/presenceStorage.js';

const activityTypes = {
    playing: ActivityType.Playing,
    watching: ActivityType.Watching,
    listening: ActivityType.Listening,
    competing: ActivityType.Competing,
};

export default {
    data: new SlashCommandBuilder()
        .setName('botstatus')
        .setDescription("Changes Veyron's Discord status")
        .addStringOption(option =>
            option
                .setName('status')
                .setDescription('Choose Veyron’s online status')
                .setRequired(true)
                .addChoices(
                    { name: 'Online', value: 'online' },
                    { name: 'Idle', value: 'idle' },
                    { name: 'Do Not Disturb', value: 'dnd' },
                    { name: 'Invisible', value: 'invisible' },
                )
        )
        .addStringOption(option =>
            option
                .setName('state')
                .setDescription('Optional activity type')
                .setRequired(false)
                .addChoices(
                    { name: 'Playing', value: 'playing' },
                    { name: 'Watching', value: 'watching' },
                    { name: 'Listening', value: 'listening' },
                    { name: 'Competing', value: 'competing' },
                )
        )
        .addStringOption(option =>
            option
                .setName('text')
                .setDescription('The activity text to display')
                .setRequired(true)
                .setMaxLength(128)
        ),

    async execute(interaction) {
        try {
            if (!isBotOwner(interaction.user.id)) {
                return await InteractionHelper.safeReply(interaction, {
                    content: 'You are not authorized to use this command.',
                    flags: MessageFlags.Ephemeral,
                });
            }

            const status = interaction.options.getString('status');
            const state = interaction.options.getString('state');
            const text = interaction.options.getString('text');

            botConfig.presence.status = status;

            if (state) {
                botConfig.presence.activities = [{
                    name: text,
                    type: activityTypes[state],
                }];
            } else {
                botConfig.presence.activities = [];
            }

            await interaction.client.user.setPresence(botConfig.presence);
            await savePresence(botConfig.presence);

            logger.info(
                `Bot status changed by ${interaction.user.tag}: ${status}, ${state || 'no activity'}, ${text}`
            );

            return await InteractionHelper.safeReply(interaction, {
                content: `Veyron's status has been updated.\n**Status:** ${status}\n**Activity:** ${state ? `${state} ${text}` : 'None'}`,
                flags: MessageFlags.Ephemeral,
            });

        } catch (error) {
            logger.error('Botstatus command error:', error);

            return await InteractionHelper.safeReply(interaction, {
                content: 'An error occurred while updating Veyron’s status.',
                flags: MessageFlags.Ephemeral,
            });
        }
    },
};
