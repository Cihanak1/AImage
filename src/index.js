import dotenv from 'dotenv';
import { createBot } from './bot.js';

// Load environment variables from .env file
dotenv.config();

const token = process.env.BOT_TOKEN;

if (!token || token === 'YOUR_TELEGRAM_BOT_TOKEN') {
  console.error('❌ Error: BOT_TOKEN is missing or not configured in .env file!');
  process.exit(1);
}

console.log('🤖 Initializing Telegram Bot...');

try {
  const bot = createBot(token);

  // Launch bot via long-polling
  bot.launch().then(() => {
    console.log('🚀 Telegram Image Bot is successfully running and listening for commands...');
  });

  // Enable graceful stop
  process.once('SIGINT', () => {
    console.log('\n🛑 SIGINT signal received. Stopping bot...');
    bot.stop('SIGINT');
  });
  
  process.once('SIGTERM', () => {
    console.log('\n🛑 SIGTERM signal received. Stopping bot...');
    bot.stop('SIGTERM');
  });

} catch (error) {
  console.error('❌ Failed to start the bot:', error.message);
  process.exit(1);
}
