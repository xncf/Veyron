
import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { botConfig, isBotOwner } from '../../config/bot.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

export default {
    data: new SlashCommandBuilder()
        .setName('maintenance')
        .setDescription('Enable or disable Veyron maintenance mode')
        .addStringOption(option =>
            option
                .setName('action')
                .setDescription('Choose whether to enable or disable maintenance mode')
                .setRequired(true)
                .addChoices(
                    { name: 'Enable', value: 'enable' },
                    { name: 'Disable', value: 'disable' },
                )
        ),

    async execute(interaction) {
        try {
            if (!isBotOwner(interaction.user.id)) {
                return await InteractionHelper.safeReply(interaction, {
                    content: 'You are not authorized to use this command.',
                    flags: MessageFlags.Ephemeral,
                });
            }

            const action = interaction.options.getString('action');
            const enabled = action === 'enable';

            botConfig.commands.maintenanceMode = enabled;

            botConfig.presence.status = enabled ? 'dnd' : 'online';
            botConfig.presence.activities = enabled
                ? [{ name: 'Under Maintenance', type: 3 }]
                : [{ name: 'servers', type: 3 }];

            await interaction.client.user.setPresence(botConfig.presence);

            logger.info(
                `Maintenance mode ${enabled ? 'enabled' : 'disabled'} by ${interaction.user.tag}`
            );

            return await InteractionHelper.safeReply(interaction, {
                content: enabled
                    ? 'Maintenance mode has been **enabled**. Veyron is now under maintenance.'
                    : 'Maintenance mode has been **disabled**. Veyron is back online.',
                flags: MessageFlags.Ephemeral,
            });
        } catch (error) {
            logger.error('Maintenance command error:', error);

            return await InteractionHelper.safeReply(interaction, {
                content: 'An error occurred while changing maintenance mode.',
                flags: MessageFlags.Ephemeral,
            });
        }
    },
};
