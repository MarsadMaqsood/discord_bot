require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
    new SlashCommandBuilder().setName('hello').setDescription('Greets the user'),
    //commands to add a single user or the bulk user into the database
    new SlashCommandBuilder().setName('redeem').setDescription('Redeems a gift code').addStringOption(option => option.setName('code').setDescription('Enter the gift code').setRequired(true)),
    new SlashCommandBuilder().setName('profile').setDescription('Shows the profile of a user').addStringOption(option => option.setName('player_id').setDescription('Enter the player ID').setRequired(true)),
    //take a single input from user
    new SlashCommandBuilder().setName('add-user').setDescription('Adds a user to the database'),
    //take a bulk input from the user
    //take a single input from user
    new SlashCommandBuilder().setName('remove-user').setDescription('Removes a user from the database'),

    new SlashCommandBuilder()
        .setName('my-profiles')
        .setDescription('View all your saved Whiteout Survival Player IDs'),
].map(command => command.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
    try {
        console.log('Started refreshing application (/) commands.');

        // CHANGED: Added Guild ID to register commands specifically to your test server
        // await rest.put(
        //     Routes.applicationGuildCommands(
        //         process.env.CLIENT_ID,
        //         process.env.GUILD_ID // Add this to your .env
        //     ),
        //     { body: commands },
        // );
        await rest.put(
            Routes.applicationCommands(process.env.CLIENT_ID),
            { body: commands },
        );

        console.log('Successfully reloaded application (/) commands.');
    } catch (error) {
        console.error(error);
    }
})();