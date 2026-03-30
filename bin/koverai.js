#!/usr/bin/env node

const { program } = require("commander");
const chalk = require("chalk");
const { runKoverai } = require("../src/cli/run");
const { initConfig } = require("../src/cli/init");
const packageJson = require("../../package.json");

const banner = `
${chalk.bold.cyan("╔═══════════════════════════════════════════╗")}
${chalk.bold.cyan("║")}  ${chalk.bold.white("🧪 Koverai")} ${chalk.gray(`v${packageJson.version}`)} ${chalk.bold.cyan("║")}
${chalk.bold.cyan("║")}  ${chalk.gray("AI-Powered Zero-Config Test Coverage")} ${chalk.bold.cyan("║")}
${chalk.bold.cyan("╚═══════════════════════════════════════════╝")}`;

program
  .name("koverai")
  .description("AI-powered zero-config test generation & coverage scoring")
  .version(packageJson.version);

program
  .command("run")
  .description("Scan project, generate tests, and report coverage")
  .option("-f, --framework <framework>", "Override auto-detected framework")
  .option("-l, --language <language>", "Override auto-detected language")
  .option("-u, --unit-only", "Run only unit test generation")
  .option("-i, --integration-only", "Run only integration test generation")
  .option(
    "-o, --output <dir>",
    "Output directory for generated tests",
    ".koverai",
  )
  .option("-v, --verbose", "Enable verbose logging")
  .option("--dry-run", "Scan and detect only, do not generate tests")
  .action(async (options) => {
    console.log(banner);
    try {
      await runKoverai(options);
    } catch (err) {
      console.error(chalk.red(`\n✖ Error: ${err.message}`));
      if (options.verbose) console.error(err.stack);
      process.exit(1);
    }
  });

program
  .command("init")
  .description("Create a koverai.config.json with default settings")
  .action(async () => {
    console.log(banner);
    await initConfig();
  });

program
  .command("detect")
  .description("Detect framework, language, and folder structure")
  .action(async () => {
    console.log(banner);
    const { detectProject } = require("../src/core/detector");
    const result = await detectProject(process.cwd());
    console.log(chalk.bold("\n📋 Detection Results:\n"));
    console.log(chalk.white(`  Language:    ${chalk.cyan(result.language)}`));
    console.log(chalk.white(`  Framework:   ${chalk.cyan(result.framework)}`));
    console.log(chalk.white(`  Structure:   ${chalk.cyan(result.structure)}`));
    console.log(
      chalk.white(
        `  Source dirs:  ${chalk.cyan(result.sourceDirs.join(", "))}`,
      ),
    );
    console.log(
      chalk.white(`  Files found: ${chalk.cyan(result.files.length)}`),
    );
    console.log();
  });

program.parse();
