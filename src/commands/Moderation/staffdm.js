import {
    SlashCommandBuilder,
    MessageFlags,
} from 'discord.js';

import { successEmbed } from '../../utils/embeds.js';
import { logEvent } from '../../utils/moderation.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { replyUserError, ErrorTypes } from '../../utils/errorHandler.js';
import { sanitizeInput } from '../../utils/validation.js';

import { InteractionHelper } from '../../utils/interactionHelper.js';
import { replyUserError, ErrorTypes } from '../../utils/errorHandler.js';

// Add the Discord IDs of users allowed to use this command.
const STAFF_WHITELIST = [
    '1075873613686767706',
];

export default {
    data: new SlashCommandBuilder()
        .setName('staffdm')
        .setDescription('Send a direct message from Veyron Staff')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user to send a DM to')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('message')
                .setDescription('The message to send')
                .setRequired(true)
        )
        .setDMPermission(false),

    category: 'moderation',

    async execute(interaction, config, client) {

        // Check whitelist before doing anything else.
        if (!STAFF_WHITELIST.includes(interaction.user.id)) {
            return await replyUserError(interaction, {
                type: ErrorTypes.UNKNOWN,
                message: 'You are not authorized to use this command.'
            });
        }

        const deferSuccess = await InteractionHelper.safeDefer(interaction);

        if (!deferSuccess) {
            logger.warn('StaffDM interaction defer failed', {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                commandName: 'staffdm'
            });
            return;
        }

        const targetUser = interaction.options.getUser('user');
        const message = interaction.options.getString('message');

        try {
            if (message.length > 2000) {
                return await replyUserError(interaction, {
                    type: ErrorTypes.UNKNOWN,
                    message: 'Messages must be under 2000 characters.'
                });
            }

            if (targetUser.bot) {
                return await replyUserError(interaction, {
                    type: ErrorTypes.UNKNOWN,
                    message: 'You cannot send DMs to bot accounts.'
                });
            }

            const sanitized = sanitizeMarkdown(message);

            const dmChannel = await targetUser.createDM();

            await dmChannel.send({
                embeds: [
                    successEmbed(
                        'Message from Veyron Staff',
                        sanitized
                    ).setFooter({
                        text: `You cannot reply to this message. | Logger ID: ${interaction.id}`
                    })
                ]
            });

            await logEvent({
                client: interaction.client,
                guild: interaction.guild,
                event: {
                    action: 'Staff DM Sent',
                    target: `${targetUser.tag} (${targetUser.id})`,
                    executor: `${interaction.user.tag} (${interaction.user.id})`,
                    reason: 'Veyron Staff message',
                    metadata: {
                        userId: targetUser.id,
                        moderatorId: interaction.user.id,
                        messageLength: sanitized.length
                    }
                }
            });

            return await InteractionHelper.safeEditReply(interaction, {
                embeds: [
                    successEmbed(
                        'Staff DM Sent',
                        `Successfully sent a Veyron Staff message to ${targetUser.tag}.`
                    )
                ]
            });

        } catch (error) {
            logger.error('StaffDM command error:', error);

            if (error.code === 50007) {
                return await replyUserError(interaction, {
                    type: ErrorTypes.UNKNOWN,
                    message: `Could not send a DM to ${targetUser.tag}. They may have DMs disabled.`
                });
            }

            return await replyUserError(interaction, {
                type: ErrorTypes.UNKNOWN,
                message: `Failed to send DM: ${error.message}`
            });
        }
    }
};
