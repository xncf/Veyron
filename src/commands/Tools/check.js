
import {
    SlashCommandBuilder,
    EmbedBuilder
} from 'discord.js';
import axios from 'axios';

export default {
    data: new SlashCommandBuilder()
        .setName('check')
        .setDescription('Check account information')
        .addSubcommand(subcommand =>
            subcommand
                .setName('roblox')
                .setDescription('Check a Roblox account')
                .addStringOption(option =>
                    option
                        .setName('username')
                        .setDescription('Roblox username')
                        .setRequired(true)
                )
        ),

    async execute(interaction) {
        const username = interaction.options.getString('username');

        await interaction.deferReply();

        try {
            // Find Roblox user
            const userResponse = await axios.post(
                'https://users.roblox.com/v1/usernames/users',
                {
                    usernames: [username],
                    excludeBannedUsers: false
                }
            );

            const user = userResponse.data.data[0];

            if (!user) {
                return interaction.editReply({
                    content: `❌ No Roblox account found for **${username}**.`
                });
            }

            const userId = user.id;

            // Get full user information
            const profileResponse = await axios.get(
                `https://users.roblox.com/v1/users/${userId}`
            );

            const profile = profileResponse.data;

            // Get avatar
            const avatarResponse = await axios.get(
                'https://thumbnails.roblox.com/v1/users/avatar-headshot',
                {
                    params: {
                        userIds: userId,
                        size: '150x150',
                        format: 'Png',
                        isCircular: false
                    }
                }
            );

            const avatar = avatarResponse.data.data[0]?.imageUrl;

            // Calculate account age
            const created = new Date(profile.created);
            const accountAge = Math.floor(
                (Date.now() - created.getTime()) / 86400000
            );

            const embed = new EmbedBuilder()
                .setColor(0xE2231A)
                .setTitle(`Roblox Account: ${profile.name}`)
                .setURL(`https://www.roblox.com/users/${userId}/profile`)
                .setThumbnail(avatar || null)
                .setDescription(
                    profile.description || 'No profile description.'
                )
                .addFields(
                    {
                        name: 'Username',
                        value: `@${profile.name}`,
                        inline: true
                    },
                    {
                        name: 'Display Name',
                        value: profile.displayName,
                        inline: true
                    },
                    {
                        name: 'User ID',
                        value: String(userId),
                        inline: true
                    },
                    {
                        name: 'Account Created',
                        value: `<t:${Math.floor(created.getTime() / 1000)}:D>`,
                        inline: true
                    },
                    {
                        name: 'Account Age',
                        value: `${accountAge.toLocaleString()} days`,
                        inline: true
                    },
                    {
                        name: 'Banned',
                        value: profile.isBanned ? 'Yes' : 'No',
                        inline: true
                    }
                )
                .setFooter({
                    text: 'Veyron • Roblox Account Lookup'
                })
                .setTimestamp();

            await interaction.editReply({
                embeds: [embed]
            });

        } catch (error) {
            console.error('Roblox lookup error:', error);

            await interaction.editReply({
                content: '❌ Something went wrong while checking that Roblox account.'
            });
        }
    }
};
