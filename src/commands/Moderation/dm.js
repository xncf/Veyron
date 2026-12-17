
import {
    SlashCommandBuilder,
    PermissionFlagsBits
} from 'discord.js';

import {
    successEmbed
} from '../../utils/embeds.js';

import { logEvent } from '../../utils/moderation.js';
import { logger } from '../../utils/logger.js';
import { sanitizeMarkdown } from '../../utils/validation.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import {
    replyUserError,
    ErrorTypes
} from '../../utils/errorHandler.js';

// Content moderation configuration
const BLOCKED_TERMS = [
    // Severe racial slurs (constructed to avoid printing them in logs)
    String.fromCharCode(110, 105, 103, 103, 101, 114),
    String.fromCharCode(110, 105, 103, 103, 97),

    // Threats and targeted abuse
    'kill yourself',
    'i will kill you',
    'i am going to kill you',
    'go die'
];

// Normalize text to catch common filter bypass attempts
function normalizeText(text) {
    return text
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[013457@$!]/g, character => ({
            '0': 'o',
            '1': 'i',
            '3': 'e',
            '4': 'a',
            '5': 's',
            '7': 't',
            '@': 'a',
            '$': 's',
            '!': 'i'
        })[character])
        .replace(/(.)\1+/g, '$1')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

// Check message against moderation rules
function checkMessage(message) {
    const normalized = normalizeText(message);
    const words = normalized.split(/\s+/).filter(Boolean);

    const normalizedBlockedTerms = BLOCKED_TERMS.map(normalizeText);

    for (const term of normalizedBlockedTerms) {
        const termWords = term.split(' ');
        const windowSize = termWords.length;

        for (let i = 0; i <= words.length - windowSize; i++) {
            const candidate = words
                .slice(i, i + windowSize)
                .join(' ');

            // Exact word or phrase match
            if (candidate === term) {
                return {
                    blocked: true,
                    category: 'Prohibited language'
                };
            }
        }

        // Catch words separated by spaces or punctuation
        if (!term.includes(' ') && normalized.replace(/ /g, '') === term) {
            return {
                blocked: true,
                category: 'Prohibited language'
            };
        }

        // Catch letter-by-letter spacing inside a message
        if (!term.includes(' ')) {
            const spacedTerm = term.split('').join(' ');

            if (normalized.includes(spacedTerm)) {
                return {
                    blocked: true,
                    category: 'Prohibited language'
                };
            }
        }
    }

    return {
        blocked: false
    };
}

export default {
    data: new SlashCommandBuilder()
        .setName('dm')
        .setDescription('Send a direct message to a user (Staff only)')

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

        .addBooleanOption(option =>
            option
                .setName('anonymous')
                .setDescription('Send the message anonymously')
                .setRequired(false)
        )

        .setDefaultMemberPermissions(
            PermissionFlagsBits.ModerateMembers
        )
        .setDMPermission(false),

    category: 'moderation',

    async execute(interaction, config, client) {
        const deferSuccess =
            await InteractionHelper.safeDefer(interaction);

        if (!deferSuccess) {
            logger.warn('DM interaction defer failed', {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                commandName: 'dm'
            });

            return;
        }

        const targetUser =
            interaction.options.getUser('user');

        const message =
            interaction.options.getString('message');

        const anonymous =
            interaction.options.getBoolean('anonymous') ?? false;

        try {
            // Length validation
            if (message.length > 2000) {
                return await replyUserError(interaction, {
                    type: ErrorTypes.UNKNOWN,
                    message: 'Messages must be under 2000 characters.'
                });
            }

            // Prevent messaging bots
            if (targetUser.bot) {
                return await replyUserError(interaction, {
                    type: ErrorTypes.UNKNOWN,
                    message: 'You cannot send DMs to bot accounts.'
                });
            }

            // CONTENT MODERATION
            const moderationResult = checkMessage(message);

            if (moderationResult.blocked) {
                logger.warn('DM blocked by content moderation', {
                    userId: interaction.user.id,
                    targetId: targetUser.id,
                    guildId: interaction.guildId,
                    category: moderationResult.category
                });

                return await InteractionHelper.safeEditReply(
                    interaction,
                    {
                        embeds: [
                            {
                                color: 0xED4245,
                                title: 'Message Blocked',
                                description:
                                    'Your message contains prohibited language or inappropriate content and cannot be sent.',
                                footer: {
                                    text: 'Veyron Content Moderation'
                                }
                            }
                        ]
                    }
                );
            }

            // Sanitize message after moderation
            const sanitized = sanitizeMarkdown(message);

            // Create recipient DM
            const dmChannel = await targetUser.createDM();

            // Send message
            await dmChannel.send({
                embeds: [
                    successEmbed(
                        anonymous
                            ? 'Message from the Staff Team'
                            : `Message from ${interaction.user.tag}`,
                        sanitized
                    ).setFooter({
                        text: `You cannot reply to this message. | Logger ID: ${interaction.id}`
                    })
                ]
            });

            // Log successful delivery
            await logEvent({
                client: interaction.client,
                guild: interaction.guild,
                event: {
                    action: 'DM Sent',
                    target: `${targetUser.tag} (${targetUser.id})`,
                    executor: `${interaction.user.tag} (${interaction.user.id})`,
                    reason: `Anonymous: ${anonymous ? 'Yes' : 'No'}`,
                    metadata: {
                        userId: targetUser.id,
                        moderatorId: interaction.user.id,
                        anonymous,
                        messageLength: sanitized.length
                    }
                }
            });

            return await InteractionHelper.safeEditReply(
                interaction,
                {
                    embeds: [
                        successEmbed(
                            'DM Sent',
                            `Successfully sent a message to ${targetUser.tag}.`
                        )
                    ]
                }
            );

        } catch (error) {
            logger.error('DM command error:', error);

            if (error.code === 50007) {
                return await replyUserError(interaction, {
                    type: ErrorTypes.UNKNOWN,
                    message: `Could not send a DM to ${targetUser.tag}. They may have DMs disabled.`
                });
            }

            return await replyUserError(interaction, {
                type: ErrorTypes.UNKNOWN,
                message: 'Failed to send the DM. Please try again later.'
            });
        }
    }
};
