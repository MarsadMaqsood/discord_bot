require('dotenv').config();
const {
    Client, GatewayIntentBits, Events, ActionRowBuilder, ModalBuilder,
    TextInputBuilder, TextInputStyle, EmbedBuilder, ButtonBuilder,
    ButtonStyle, PermissionsBitField
} = require('discord.js');
const db = require('./database');
const wosService = require('./service/wos.service');
const captchaService = require('./service/captcha.service');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        // GatewayIntentBits.MessageContent
    ]
});

client.once(Events.ClientReady, async (readyClient) => {
    console.log(`🚀 Ready! Logged in as ${readyClient.user.tag}`);
    const guildNames = client.guilds.cache.map(guild => guild.name).join(', ');
    console.log(`Serving ${client.guilds.cache.size} servers: ${guildNames || 'None'}`);
});

client.on(Events.InteractionCreate, async (interaction) => {

    // if (!interaction.guild) return;

    // const permissions = interaction.memberPermissions; // This is the BitField object
    // const roles = interaction.member.roles; // This is the Array of IDs in your object

    // // 3. Define your logic
    // // Admin check: Administrator or ManageMessages
    // const isModOrAdmin = permissions.has(PermissionsBitField.Flags.Administrator) ||
    //     permissions.has(PermissionsBitField.Flags.ManageMessages);

    // // Specific Role check (using the ID from your logs: '1299695037722001428')
    // const hasSpecialRole = roles.includes('1299695037722001428');

    // if (!isModOrAdmin && !hasSpecialRole) {
    //     return await interaction.reply({
    //         content: "🚫 **Error**: You do not have permission to use the Whiteout Survival Bot.",
    //         ephemeral: true
    //     });
    // }


    // --- 1. SLASH COMMAND HANDLERS ---
    if (interaction.isChatInputCommand()) {

        if (interaction.commandName === 'hello') {
            //reply with greetings and also guide on commands
            //also include button like add users, remove users, my profiles, redeem which internally trigger /commands
            const embed = new EmbedBuilder()
                .setColor(0x0099FF)
                .setTitle('❄️ Whiteout Survival Bot')
                .setDescription('Hello! I am the Whiteout Survival Bot. I can help you redeem gift codes and manage your player profiles.')
                .addFields(
                    //display these as clickable buttons    
                    { name: '</add-user:1488802980370317464>', value: 'Add users to the database', inline: true },
                    { name: '</remove-user:1488802980370317466>', value: 'Remove users from the database', inline: true },
                    { name: '</my-profiles:1488809828682829944>', value: 'View your saved profiles', inline: true },
                    { name: '</redeem:1488803252890767401>', value: 'Redeem gift codes', inline: true },
                )
                .setFooter({ text: 'Whiteout Survival Bot' })
                .setTimestamp();
            await interaction.reply({
                embeds: [embed],
                ephemeral: true
            });
        }

        if (interaction.commandName === 'profile') {
            const targetId = interaction.options.getString('player_id');
            await interaction.deferReply();

            try {
                // 1. Get data from your existing service
                const response = await wosService.login(targetId);
                const playerData = response.data;

                console.log(playerData);

                if (!playerData) {
                    return interaction.editReply("❌ Player not found or API error.");
                }

                let level = playerData.stove_lv;
                //if level is greater than 31 then subtract 30 and divide by 5
                if (level > 31) {
                    level = (level - 30) / 5;
                }

                // 2. Construct the Embed
                const profileEmbed = new EmbedBuilder()
                    .setColor(0x00FFFF)
                    // .setTitle(`❄️ Player Profile: ${playerData.nickname}`)
                    .setThumbnail(playerData.avatar_image) // This displays the picture!
                    .setAuthor({
                        iconURL: playerData.stove_lv_content,
                        name: `  ${playerData.nickname}`,
                    })
                    .addFields(
                        { name: '🆔 Player ID', value: `\`${targetId}\``, inline: false },
                        { name: '📈 Level', value: `${level}`, inline: false },
                        { name: '🗺️ State', value: `${playerData.kid}`, inline: false },
                    )
                    .setTimestamp()
                    .setFooter({ text: 'Whiteout Survival Stats' });

                await interaction.editReply({ embeds: [profileEmbed] });

            } catch (err) {
                console.error(err);
                await interaction.editReply("⚠️ Failed to fetch profile data.");
            }
        }

        // ADD USER COMMAND
        if (interaction.commandName === 'add-user') {
            const embed = new EmbedBuilder()
                .setColor(0x0099FF)
                .setTitle('📦 Bulk User Import Tool')
                .setDescription('To add multiple users to the database, please follow the guide below:\n\n' +
                    '1. Click the button below.\n' +
                    '2. Paste your Player IDs (separated by commas) (e.g., `124345, 678390, 742890`).\n' +
                    '3. Submit the form.');

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('open_bulk_modal_add')
                    .setLabel('Start Importing')
                    .setStyle(ButtonStyle.Primary),
            );

            await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
        }

        // REMOVE USER COMMAND
        if (interaction.commandName === 'remove-user') {
            const embed = new EmbedBuilder()
                .setColor(0xFF4444)
                .setTitle('🗑️ Bulk User Removal')
                .setDescription('To remove multiple users from the database, please follow the guide below:\n\n' +
                    '1. Click the button below.\n' +
                    '2. Paste your Player IDs (separated by commas) (e.g., `124345, 678390, 742890`).\n' +
                    '3. Submit the form.');

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('open_bulk_modal_remove')
                    .setLabel('Remove Users')
                    .setStyle(ButtonStyle.Danger),
            );

            await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
        }

        // MY PROFILES COMMAND
        if (interaction.commandName === 'my-profiles') {
            const profiles = db.prepare('SELECT player_id FROM users WHERE discord_id = ?').all(interaction.user.id);

            if (profiles.length === 0) {
                return await interaction.reply({ content: "❌ No profiles saved. Use `/add-user`.", ephemeral: true });
            }

            const profileList = profiles.map((p, i) => `**${i + 1}.** \`${p.player_id}\``).join('\n');
            const embed = new EmbedBuilder()
                .setColor(0x00FF99)
                .setTitle('❄️ Your Saved Profiles')
                .setDescription(profileList)
                .setFooter({ text: `Total: ${profiles.length}` });

            await interaction.reply({ embeds: [embed], ephemeral: true });
        }
    }

    // --- 2. BUTTON HANDLERS (MODAL TRIGGERS) ---
    if (interaction.isButton()) {

        if (interaction.customId.startsWith('retry_failed_')) {
            await retryFailedRedemptions(interaction);
            return;
        }


        const isAdding = interaction.customId === 'open_bulk_modal_add';

        const modal = new ModalBuilder()
            .setCustomId(isAdding ? 'modal_add' : 'modal_remove')
            .setTitle(isAdding ? 'Import Player IDs' : 'Remove Player IDs');

        const input = new TextInputBuilder()
            .setCustomId('users_input')
            .setLabel("Paste IDs separated by commas")
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('12345, 67890...')
            .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(input));
        await interaction.showModal(modal);
    }

    // --- 3. MODAL SUBMISSION (DATABASE LOGIC) ---
    if (interaction.isModalSubmit()) {
        const rawInput = interaction.fields.getTextInputValue('users_input');

        // Clean and validate: Split by comma, trim, and keep only numeric strings
        const userList = rawInput.split(',')
            .map(id => id.trim())
            .filter(id => /^\d+$/.test(id)); // RegEx: Only allows numbers

        if (userList.length === 0) {
            return await interaction.reply({ content: '❌ No valid numeric Player IDs found.', ephemeral: true });
        }

        if (interaction.customId === 'modal_add') {
            const insert = db.prepare('INSERT OR IGNORE INTO users (discord_id, player_id) VALUES (?, ?)');
            const insertMany = db.transaction((uId, ids) => {
                for (const id of ids) insert.run(uId, id);
            });

            insertMany(interaction.user.id, userList);
            await interaction.reply({ content: `✅ Successfully added **${userList.length}** unique users!`, ephemeral: true });
        }

        else if (interaction.customId === 'modal_remove') {
            const remove = db.prepare('DELETE FROM users WHERE discord_id = ? AND player_id = ?');
            const removeMany = db.transaction((uId, ids) => {
                let count = 0;
                for (const id of ids) {
                    const info = remove.run(uId, id);
                    count += info.changes;
                }
                return count;
            });

            const deletedCount = removeMany(interaction.user.id, userList);
            await interaction.reply({ content: `🗑️ Removed **${deletedCount}** profiles from your list.`, ephemeral: true });
        }
    }

    // In index.js
    if (interaction.commandName === 'redeem') {
        const giftCode = interaction.options.getString('code').trim();
        await interaction.deferReply({ ephemeral: true });

        //check if code is valid, code can only contain [a-zA-Z0-9]
        if (!/^[a-zA-Z0-9]+$/.test(giftCode)) {
            return interaction.editReply("❌ Invalid gift code format.");
        }
        //check if length is < 3 or > 20
        if (giftCode.length < 3 || giftCode.length > 20) {
            return interaction.editReply("❌ Invalid gift code length.");
        }

        // Fetch all IDs for this user
        const users = db.prepare('SELECT player_id FROM users WHERE discord_id = ?').all(interaction.user.id);

        if (users.length === 0) {
            return interaction.editReply("❌ You have no profiles saved. Use `/add-user` first.");
        }

        let success = 0;
        let alreadyClaimed = 0;
        let failed = 0;
        let loginErrors = 0;
        let isInvalidCode = false;

        const failedIds = [];

        for (const user of users) {
            try {
                const loginResult = await wosService.login(user.player_id);
                if (!loginResult.success) { loginErrors++; continue; }

                const captchaData = await wosService.getCaptcha(loginResult.cookie, user.player_id);
                const solvedCaptcha = await captchaService.solveCaptcha(captchaData);

                const result = await wosService.claimGiftCode(user.player_id, giftCode, solvedCaptcha, loginResult.cookie);

                if (result.msg === 'CDK NOT FOUND.') {
                    isInvalidCode = true;
                    console.error(`💀 Gift Code [${giftCode}] is invalid. Killing loop.`);
                    break;
                }

                if (result === "SUCCESS" || result.msg === "SUCCESS" || result.msg === "USED.") {
                    success++;
                } else if (result === "ALREADY_RECEIVED" || result.msg === "RECEIVED.") {
                    alreadyClaimed++;
                } else {
                    // LOG FAILURE TO DB
                    db.prepare('INSERT INTO failed_redemptions (discord_id, player_id, gift_code, error_type) VALUES (?, ?, ?, ?)')
                        .run(interaction.user.id, user.player_id, giftCode, 'CAPTCHA_OR_OTHER');
                    failed++;
                    failedIds.push(user.player_id);
                }
                await new Promise(resolve => setTimeout(resolve, 1200));
            } catch (err) {
                failed++;
                db.prepare('INSERT INTO failed_redemptions (discord_id, player_id, gift_code, error_type) VALUES (?, ?, ?, ?)')
                    .run(interaction.user.id, user.player_id, giftCode, 'EXCEPTION');
            }
        }

        if (isInvalidCode) {
            return await interaction.editReply({
                content: `❌ **Redemption Terminated**: The code \`${giftCode}\` does not exist or has expired.`
            });
        }


        const reportEmbed = new EmbedBuilder()
            .setTitle(`🎁 Redemption Report: ${giftCode}`)
            .setDescription(`✅ Success: ${success}\n🔁 Already Claimed: ${alreadyClaimed}\n❌ Failed: ${failed}`)
            .setColor(failed > 0 ? 0xFFAA00 : 0x00FF00);

        const components = [];
        if (failed > 0) {
            const retryButton = new ButtonBuilder()
                .setCustomId(`retry_failed_${giftCode}`)
                .setLabel(`Retry ${failed} Failed IDs`)
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('🔄');
            components.push(new ActionRowBuilder().addComponents(retryButton));
        }

        await interaction.editReply({ embeds: [reportEmbed], components });

    }



});

async function retryFailedRedemptions(interaction) {

    if (interaction.customId.startsWith('retry_failed_')) {
        const giftCode = interaction.customId.replace('retry_failed_', '');
        await interaction.deferReply({ ephemeral: true });

        // 1. Get failed IDs from DB
        const failedRecords = db.prepare('SELECT player_id FROM failed_redemptions WHERE discord_id = ? AND gift_code = ?')
            .all(interaction.user.id, giftCode);

        if (failedRecords.length === 0) {
            return interaction.editReply("✨ No more failed redemptions found for this code!");
        }

        let retrySuccess = 0;
        let stillFailed = 0;

        for (const record of failedRecords) {
            const loginResult = await wosService.login(record.player_id);
            if (!loginResult.success) { stillFailed++; continue; }

            const captchaData = await wosService.getCaptcha(loginResult.cookie, record.player_id);
            const solved = await captchaService.solveCaptcha(captchaData);
            const result = await wosService.claimGiftCode(record.player_id, giftCode, solved, loginResult.cookie);

            if (result === "SUCCESS" || result.msg === "SUCCESS" || result.msg === "USED." || result === "ALREADY_RECEIVED" || result.msg === "RECEIVED.") {
                retrySuccess++;
                // 2. Clear from Failed DB on success
                db.prepare('DELETE FROM failed_redemptions WHERE player_id = ? AND gift_code = ?')
                    .run(record.player_id, giftCode);
            } else {
                stillFailed++;
            }
            await new Promise(r => setTimeout(r, 1500));
        }

        // const components = [];
        // if (stillFailed > 0) {
        //     const retryButton = new ButtonBuilder()
        //         .setCustomId(`retry_failed_${giftCode}`)
        //         .setLabel(`Retry Remaining ${stillFailed} IDs`)
        //         .setStyle(ButtonStyle.Secondary)
        //         .setEmoji('🔄');
        //     components.push(new ActionRowBuilder().addComponents(retryButton));
        // }

        // await interaction.editReply({
        //     content: `**Retry Result**: ✅ ${retrySuccess} recovered, ❌ ${stillFailed} still failing.`,
        //     components: components
        // });

        //clean up failed redemptions
        db.prepare('DELETE FROM failed_redemptions WHERE discord_id = ? AND gift_code = ?').run(interaction.user.id, giftCode);

        await interaction.editReply({
            content: `**Retry Report for \`${giftCode}\`**:\n✅ Success: ${retrySuccess}\n❌ Failed: ${stillFailed}`
        });

    }

}



client.login(process.env.DISCORD_TOKEN);