require('dotenv').config();
const { Client, GatewayIntentBits, Events } = require('discord.js');

// Initialize the Client with necessary Intents
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// When the bot is ready
client.once(Events.ClientReady, (readyClient) => {
    console.log(`🚀 Ready! Logged in as ${readyClient.user.tag}`);
    console.log(`Serving ${readyClient.guilds.cache.size} servers.`);
});

// Basic Message Listener (Good for prefix commands like !ping)
client.on(Events.MessageCreate, (message) => {
    // Ignore bots to prevent infinite loops
    if (message.author.bot) return;

    if (message.content.toLowerCase() === '!ping') {
        message.reply('🏓 Pong! The bot is running on Oracle Cloud.');
    }
});

// Interaction Listener (For Slash Commands)
client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'hello') {
        await interaction.reply(`Hello ${interaction.user.username}! I'm your custom bot.`);
    }
});

client.login(process.env.DISCORD_TOKEN);