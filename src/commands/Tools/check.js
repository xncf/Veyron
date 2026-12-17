
import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import axios from 'axios';

export default {
    data: new SlashCommandBuilder()
        .setName('checkaccount')
        .setDescription('Look up a gaming or social account')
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
                .setDescription('Username or account identifier')
                .setRequired(true)
        ),

    async execute(interaction) {
        const platform = interaction.options.getString('platform');
        const username = interaction.options.getString('username');

        await interaction.deferReply();

        try {
            let embed;

            if (platform === 'discord') {
                if (!/^\d{17,20}$/.test(username)) {
                    return interaction.editReply(
                        'Please provide a valid Discord user ID.'
                    );
                }

                const user = await interaction.client.users.fetch(username);

                embed = new EmbedBuilder()
                    .setColor(0x5865F2)
                    .setTitle(`Discord Account: ${user.username}`)
                    .setThumbnail(user.displayAvatarURL({ size: 256 }))
                    .addFields(
                        { name: 'Username', value: user.username, inline: true },
                        { name: 'Display Name', value: user.globalName || user.username, inline: true },
                        { name: 'User ID', value: user.id, inline: true },
                        { name: 'Bot Account', value: user.bot ? 'Yes' : 'No', inline: true },
                        { name: 'Created', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:D>`, inline: true }
                    )
                    .setURL(`https://discord.com/users/${user.id}`);
            }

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
                    return interaction.editReply('Roblox account not found.');
                }

                const { data: profile } = await axios.get(
                    `https://users.roblox.com/v1/users/${account.id}`
                );

                const { data: avatarData } = await axios.get(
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
                    .setThumbnail(avatarData.data[0]?.imageUrl || null)
                    .setDescription(profile.description || 'No description.')
                    .addFields(
                        { name: 'Username', value: profile.name, inline: true },
                        { name: 'Display Name', value: profile.displayName, inline: true },
                        { name: 'User ID', value: String(account.id), inline: true },
                        { name: 'Created', value: `<t:${Math.floor(created.getTime() / 1000)}:D>`, inline: true },
                        { name: 'Banned', value: profile.isBanned ? 'Yes' : 'No', inline: true }
                    );
            }

            else if (platform === 'minecraft') {
                const { data: account } = await axios.get(
                    `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(username)}`
                );

                const uuid = account.id.replace(
                    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
                    '$1-$2-$3-$4-$5'
                );

                embed = new EmbedBuilder()
                    .setColor(0x57A64E)
                    .setTitle(`Minecraft Account: ${account.name}`)
                    .setURL(`https://namemc.com/profile/${account.id}`)
                    .setThumbnail(`https://mc-heads.net/avatar/${account.id}/150`)
                    .addFields(
                        { name: 'Username', value: account.name, inline: true },
                        { name: 'UUID', value: uuid, inline: false }
                    );
            }

            else if (platform === 'github') {
                const { data: account } = await axios.get(
                    `https://api.github.com/users/${encodeURIComponent(username)}`
                );

                embed = new EmbedBuilder()
                    .setColor(0x24292F)
                    .setTitle(`GitHub Account: ${account.login}`)
                    .setURL(account.html_url)
                    .setThumbnail(account.avatar_url)
                    .setDescription(account.bio || 'No biography.')
                    .addFields(
                        { name: 'Username', value: account.login, inline: true },
                        { name: 'User ID', value: String(account.id), inline: true },
                        { name: 'Repositories', value: String(account.public_repos), inline: true },
                        { name: 'Followers', value: String(account.followers), inline: true },
                        { name: 'Following', value: String(account.following), inline: true },
                        { name: 'Created', value: `<t:${Math.floor(new Date(account.created_at).getTime() / 1000)}:D>`, inline: true },
                        { name: 'Location', value: account.location || 'Not provided', inline: true }
                    );
            }

            embed
                .setFooter({ text: 'Veyron • Account Checker' })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error(`[CHECKACCOUNT] ${platform}:`, error);

            if (error.response?.status === 404) {
                return interaction.editReply('No account found on that platform.');
            }

            if (error.response?.status === 429) {
                return interaction.editReply('The platform is rate-limiting requests. Try again later.');
            }

            await interaction.editReply(
                'Something went wrong while checking this account.'
            );
        }
    }
};
