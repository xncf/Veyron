
import {
    SlashCommandBuilder,
    EmbedBuilder
} from 'discord.js';
import axios from 'axios';

const BRAND_COLOR = 0x5865F2;

export default {
    data: new SlashCommandBuilder()
        .setName('check')
        .setDescription('Look up social and gaming accounts')

        // DISCORD
        .addSubcommand(subcommand =>
            subcommand
                .setName('discord')
                .setDescription('Look up a Discord user')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('Discord user to check')
                        .setRequired(true)
                )
        )

        // ROBLOX
        .addSubcommand(subcommand =>
            subcommand
                .setName('roblox')
                .setDescription('Look up a Roblox account')
                .addStringOption(option =>
                    option
                        .setName('username')
                        .setDescription('Roblox username')
                        .setRequired(true)
                )
        )

        // MINECRAFT
        .addSubcommand(subcommand =>
            subcommand
                .setName('minecraft')
                .setDescription('Look up a Minecraft account')
                .addStringOption(option =>
                    option
                        .setName('username')
                        .setDescription('Minecraft username')
                        .setRequired(true)
                )
        )

        // GITHUB
        .addSubcommand(subcommand =>
            subcommand
                .setName('github')
                .setDescription('Look up a GitHub account')
                .addStringOption(option =>
                    option
                        .setName('username')
                        .setDescription('GitHub username')
                        .setRequired(true)
                )
        ),

    async execute(interaction) {
        const type = interaction.options.getSubcommand();

        await interaction.deferReply();

        try {
            let embed;

            // DISCORD LOOKUP
            if (type === 'discord') {
                const user = interaction.options.getUser('user');

                embed = new EmbedBuilder()
                    .setColor(BRAND_COLOR)
                    .setTitle(`Discord Account: ${user.username}`)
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
                    )
                    .setURL(`https://discord.com/users/${user.id}`);
            }

            // ROBLOX LOOKUP
            else if (type === 'roblox') {
                const username = interaction.options.getString('username');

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
                        `No Roblox account found for **${username}**.`
                    );
                }

                const profileResponse = await axios.get(
                    `https://users.roblox.com/v1/users/${account.id}`
                );

                const profile = profileResponse.data;

                const avatarResponse = await axios.get(
                    'https://thumbnails.roblox.com/v1/users/avatar-headshot',
                    {
                        params: {
                            userIds: account.id,
                            size: '150x150',
                            format: 'Png',
                            isCircular: false
                        }
                    }
                );

                const created = new Date(profile.created);

                embed = new EmbedBuilder()
                    .setColor(0xE2231A)
                    .setTitle(`Roblox Account: ${profile.name}`)
                    .setURL(`https://www.roblox.com/users/${account.id}/profile`)
                    .setThumbnail(avatarResponse.data.data[0]?.imageUrl || null)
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
            else if (type === 'minecraft') {
                const username = interaction.options.getString('username');

                const response = await axios.get(
                    `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(username)}`
                );

                const account = response.data;

                if (!account || !account.id) {
                    return interaction.editReply(
                        `No Minecraft account found for **${username}**.`
                    );
                }

                const uuid = account.id;
                const formattedUUID = uuid.replace(
                    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
                    '$1-$2-$3-$4-$5'
                );

                embed = new EmbedBuilder()
                    .setColor(0x57A64E)
                    .setTitle(`Minecraft Account: ${account.name}`)
                    .setURL(`https://namemc.com/profile/${uuid}`)
                    .setThumbnail(
                        `https://mc-heads.net/avatar/${uuid}/150`
                    )
                    .addFields(
                        {
                            name: 'Username',
                            value: account.name,
                            inline: true
                        },
                        {
                            name: 'UUID',
                            value: formattedUUID,
                            inline: false
                        },
                        {
                            name: 'Profile',
                            value: `[View Minecraft Profile](https://namemc.com/profile/${uuid})`,
                            inline: false
                        }
                    );
            }

            // GITHUB LOOKUP
            else if (type === 'github') {
                const username = interaction.options.getString('username');

                const response = await axios.get(
                    `https://api.github.com/users/${encodeURIComponent(username)}`
                );

                const account = response.data;

                embed = new EmbedBuilder()
                    .setColor(0x24292F)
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
                            name: 'Public Repositories',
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
                            value: `<t:${Math.floor(new Date(account.created_at).getTime() / 1000)}:D>`,
                            inline: true
                        },
                        {
                            name: 'Location',
                            value: account.location || 'Not provided',
                            inline: true
                        }
                    );
            }

            embed.setFooter({
                text: 'Veyron • Account Checker'
            });

            embed.setTimestamp();

            await interaction.editReply({
                embeds: [embed]
            });

        } catch (error) {
            console.error(`[CHECK] ${type} lookup error:`, error);

            if (error.response?.status === 404) {
                return interaction.editReply(
                    'No account was found with that information.'
                );
            }

            if (error.response?.status === 429) {
                return interaction.editReply(
                    'The lookup service is currently rate-limiting requests. Please try again later.'
                );
            }

            await interaction.editReply(
                'An error occurred while looking up this account. Please try again later.'
            );
        }
    }
};
