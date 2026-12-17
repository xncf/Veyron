
import {
    SlashCommandBuilder,
    EmbedBuilder
} from 'discord.js';

import axios from 'axios';

const COLORS = {
    discord: 0x5865F2,
    roblox: 0xE2231A,
    minecraft: 0x57A64E,
    github: 0x24292F
};

export default {
    data: new SlashCommandBuilder()
        .setName('checkaccount')
        .setDescription('Look up a social or gaming account')

        .addStringOption(option =>
            option
                .setName('platform')
                .setDescription('Platform to check')
                .setRequired(true)
                .addChoices(
                    { name: 'Discord', value: 'discord' },
                    { name: 'Roblox', value: 'roblox' },
                    { name: 'Minecraft', value: 'minecraft' },
                    { name: 'GitHub', value: 'github' }
                )
        )

        .addStringOption(option =>
            option
                .setName('username')
                .setDescription('Username or account ID')
                .setRequired(true)
        ),

    async execute(interaction) {
        const platform = interaction.options.getString('platform');
        const username = interaction.options.getString('username').trim();

        await interaction.deferReply();

        try {
            let embed;

            // DISCORD LOOKUP
            if (platform === 'discord') {
                let user;

                if (/^\d{17,20}$/.test(username)) {
                    // Search by Discord ID
                    user = await interaction.client.users.fetch(username);
                } else {
                    // Search shared servers by username
                    const matches = new Map();

                    for (const guild of interaction.client.guilds.cache.values()) {
                        try {
                            const members = await guild.members.search({
                                query: username,
                                limit: 100
                            });

                            for (const member of members.values()) {
                                const candidate = member.user;

                                if (
                                    candidate.username.toLowerCase() ===
                                    username.toLowerCase()
                                ) {
                                    matches.set(candidate.id, candidate);
                                }
                            }
                        } catch (error) {
                            console.error(
                                `Discord member search failed in ${guild.id}:`,
                                error.message
                            );
                        }
                    }

                    if (matches.size === 0) {
                        return interaction.editReply(
                            'No matching Discord user found. Username searches only cover servers Veyron shares. Try their Discord ID.'
                        );
                    }

                    if (matches.size > 1) {
                        return interaction.editReply(
                            'Multiple matching accounts found. Please use their Discord ID instead.'
                        );
                    }

                    user = [...matches.values()][0];
                }

                embed = new EmbedBuilder()
                    .setColor(COLORS.discord)
                    .setTitle(`Discord Account: ${user.username}`)
                    .setURL(`https://discord.com/users/${user.id}`)
                    .setThumbnail(user.displayAvatarURL({ size: 256 }))
                    .addFields(
                        {
                            name: 'Username',
                            value: `@${user.username}`,
                            inline: true
                        },
                        {
                            name: 'Display Name',
                            value: user.globalName || user.username,
                            inline: true
                        },
                        {
                            name: 'User ID',
                            value: user.id,
                            inline: true
                        },
                        {
                            name: 'Account Created',
                            value: `<t:${Math.floor(user.createdTimestamp / 1000)}:D>`,
                            inline: true
                        },
                        {
                            name: 'Bot Account',
                            value: user.bot ? 'Yes' : 'No',
                            inline: true
                        }
                    );
            }

            // ROBLOX LOOKUP
            else if (platform === 'roblox') {
                const response = await axios.post(
                    'https://users.roblox.com/v1/usernames/users',
                    {
                        usernames: [username],
                        excludeBannedUsers: false
                    }
                );

                const account = response.data.data[0];

                if (!account) {
                    return interaction.editReply(
                        'No Roblox account found.'
                    );
                }

                const [profileResponse, avatarResponse] = await Promise.all([
                    axios.get(
                        `https://users.roblox.com/v1/users/${account.id}`
                    ),
                    axios.get(
                        'https://thumbnails.roblox.com/v1/users/avatar-headshot',
                        {
                            params: {
                                userIds: account.id,
                                size: '150x150',
                                format: 'Png',
                                isCircular: false
                            }
                        }
                    )
                ]);

                const profile = profileResponse.data;
                const created = new Date(profile.created);

                embed = new EmbedBuilder()
                    .setColor(COLORS.roblox)
                    .setTitle(`Roblox Account: ${profile.name}`)
                    .setURL(
                        `https://www.roblox.com/users/${account.id}/profile`
                    )
                    .setThumbnail(
                        avatarResponse.data.data[0]?.imageUrl || null
                    )
                    .setDescription(
                        profile.description || 'No profile description.'
                    )
                    .addFields(
                        {
                            name: 'Username',
                            value: profile.name,
                            inline: true
                        },
                        {
                            name: 'Display Name',
                            value: profile.displayName,
                            inline: true
                        },
                        {
                            name: 'User ID',
                            value: String(account.id),
                            inline: true
                        },
                        {
                            name: 'Account Created',
                            value: `<t:${Math.floor(created.getTime() / 1000)}:D>`,
                            inline: true
                        },
                        {
                            name: 'Banned',
                            value: profile.isBanned ? 'Yes' : 'No',
                            inline: true
                        }
                    );
            }

            // MINECRAFT LOOKUP
            else if (platform === 'minecraft') {
                const response = await axios.get(
                    `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(username)}`
                );

                const account = response.data;

                const uuid = account.id.replace(
                    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
                    '$1-$2-$3-$4-$5'
                );

                embed = new EmbedBuilder()
                    .setColor(COLORS.minecraft)
                    .setTitle(`Minecraft Account: ${account.name}`)
                    .setURL(
                        `https://namemc.com/profile/${account.id}`
                    )
                    .setThumbnail(
                        `https://mc-heads.net/avatar/${account.id}/150`
                    )
                    .addFields(
                        {
                            name: 'Username',
                            value: account.name,
                            inline: true
                        },
                        {
                            name: 'UUID',
                            value: uuid,
                            inline: false
                        }
                    );
            }

            // GITHUB LOOKUP
            else if (platform === 'github') {
                const response = await axios.get(
                    `https://api.github.com/users/${encodeURIComponent(username)}`
                );

                const account = response.data;

                embed = new EmbedBuilder()
                    .setColor(COLORS.github)
                    .setTitle(`GitHub Account: ${account.login}`)
                    .setURL(account.html_url)
                    .setThumbnail(account.avatar_url)
                    .setDescription(
                        account.bio || 'No biography available.'
                    )
                    .addFields(
                        {
                            name: 'Username',
                            value: account.login,
                            inline: true
                        },
                        {
                            name: 'User ID',
                            value: String(account.id),
                            inline: true
                        },
                        {
                            name: 'Repositories',
                            value: String(account.public_repos),
                            inline: true
                        },
                        {
                            name: 'Followers',
                            value: String(account.followers),
                            inline: true
                        },
                        {
                            name: 'Following',
                            value: String(account.following),
                            inline: true
                        },
                        {
                            name: 'Account Created',
                            value: `<t:${Math.floor(
                                new Date(account.created_at).getTime() / 1000
                            )}:D>`,
                            inline: true
                        },
                        {
                            name: 'Location',
                            value: account.location || 'Not provided',
                            inline: true
                        }
                    );
            }

            embed
                .setFooter({
                    text: 'Veyron • Account Checker'
                })
                .setTimestamp();

            await interaction.editReply({
                embeds: [embed]
            });

        } catch (error) {
            console.error(`[CHECKACCOUNT] ${platform}:`, error);

            if (error.response?.status === 404 || error.code === 'UnknownUser') {
                return interaction.editReply(
                    'No account found with that information.'
                );
            }

            if (error.response?.status === 429) {
                return interaction.editReply(
                    'The platform is rate-limiting requests. Please try again later.'
                );
            }

            await interaction.editReply(
                'An error occurred while checking this account. Please try again later.'
            );
        }
    }
};
