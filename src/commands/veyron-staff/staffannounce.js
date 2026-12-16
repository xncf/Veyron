
import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType,
} from 'discord.js';

import { successEmbed } from '../../utils/embeds.js';
import { logEvent } from '../../utils/moderation.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { replyUserError, ErrorTypes } from '../../utils/errorHandler.js';
import { sanitizeMarkdown } from '../../utils/validation.js';

// Add authorized Veyron staff Discord IDs here.
const STAFF_WHITELIST = [
    '1075873613686767706',
];

const TEXT_CHANNEL_TYPES = [
    ChannelType.GuildText,
    ChannelType.GuildAnnouncement,
];

export default {
    data: new SlashCommandBuilder()
        .setName('staffannounce')
        .setDescription('Send an announcement to a server channel')
        .addChannelOption(option =>
            option
                .setName('channel')
                .setDescription('Channel to send the announcement in')
                .addChannelTypes(...TEXT_CHANNEL_TYPES)
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('title')
                .setDescription('Announcement title')
                .setRequired(true)
                .setMaxLength(256)
        )
        .addStringOption(option =>
            option
                .setName('message')
                .setDescription('Announcement message')
                .setRequired(true)
                .setMaxLength(2000)
        )
        .setDMPermission(false),

    category: 'veyron-staff',

    async execute(interaction, config, client) {
        if (!STAFF_WHITELIST.includes(interaction.user.id)) {
            return replyUserError(interaction, {
                type: ErrorTypes.PERMISSION,
                message: 'You are not authorized to use this command.',
            });
        }

        const deferSuccess = await InteractionHelper.safeDefer(interaction);

        if (!deferSuccess) {
            logger.warn('Staff announcement defer failed', {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                commandName: 'staffannounce',
            });
            return;
        }

        const channel = interaction.options.getChannel('channel');
        const title = sanitizeMarkdown(
            interaction.options.getString('title')
        );
        const message = sanitizeMarkdown(
            interaction.options.getString('message')
        );

        try {
            if (!channel || !TEXT_CHANNEL_TYPES.includes(channel.type)) {
                return replyUserError(interaction, {
                    type: ErrorTypes.VALIDATION,
                    message: 'Please select a valid text channel.',
                });
            }

            const botPermissions = channel.permissionsFor(
                interaction.guild.members.me
            );

            if (!botPermissions?.has([
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.EmbedLinks,
            ])) {
                return replyUserError(interaction, {
                    type: ErrorTypes.PERMISSION,
                    message: `I need Send Messages and Embed Links permissions in ${channel}.`,
                });
            }

            const announcementEmbed = successEmbed(title, message)
                .setFooter({
                    text: `Veyron Staff Announcement • Posted by ${interaction.user.tag}`,
                })
                .setTimestamp();

            const sentMessage = await channel.send({
                embeds: [announcementEmbed],
                allowedMentions: {
                    parse: [],
                },
            });

            await logEvent({
                client,
                guild: interaction.guild,
                event: {
                    action: 'Staff Announcement Sent',
                    target: `${channel.name} (${channel.id})`,
                    executor: `${interaction.user.tag} (${interaction.user.id})`,
                    reason: title,
                    metadata: {
                        channelId: channel.id,
                        messageId: sentMessage.id,
                        moderatorId: interaction.user.id,
                    },
                },
            });

            return InteractionHelper.safeEditReply(interaction, {
                embeds: [
                    successEmbed(
                        'Announcement Sent',
                        `Your announcement was successfully posted in ${channel}.`
                    ),
                ],
            });

        } catch (error) {
            logger.error('Staff announcement command error:', error);

            return replyUserError(interaction, {
                type: ErrorTypes.UNKNOWN,
                message: `Failed to send announcement: ${error.message}`,
            });
        }
    },
};
