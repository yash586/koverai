const chalk = require('chalk');
const { generateConfigFile } = require('../core/config');

async function initConfig() {
  const rootDir = process.cwd();

  console.log(chalk.bold('\n  ⚙️  Initializing Koverai configuration...\n'));

  const configPath = generateConfigFile(rootDir);

  console.log(chalk.green(`  ✔ Created ${chalk.white('koverai.config.json')}\n`));
  console.log(chalk.gray('  Next steps:\n'));
  console.log(chalk.white('  1. Set your AI provider API key in .env:'));
  console.log(chalk.cyan('     ANTHROPIC_API_KEY=sk-ant-...'));
  console.log(chalk.gray('     (or OPENAI_API_KEY or GEMINI_API_KEY)\n'));
  console.log(chalk.white('  2. Customize coverage thresholds in koverai.config.json'));
  console.log(chalk.white('  3. Run:'));
  console.log(chalk.cyan('     npx koverai run\n'));
}

module.exports = { initConfig };
