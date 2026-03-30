const chalk = require("chalk");
const ora = require("ora");
const { detectProject } = require("../core/detector");
const { loadConfig, resolveAIProvider } = require("../core/config");
const { AIProvider } = require("../ai/provider");
const { TestGenerator } = require("../generators/testGenerator");
const { CoverageReporter } = require("../reporters/coverageReporter");
const fs = require("fs");
const path = require("path");

// Main Run Command

async function runKoverai(options) {
  const rootDir = process.cwd();
  const startTime = Date.now();

  // Step 1: Load Config
  const spinner = ora({
    text: "Loading configuration...",
    color: "cyan",
  }).start();
  const config = loadConfig(rootDir);

  // Apply CLI overrides
  if (options.output) config.output.dir = options.output;
  if (options.unitOnly) config.testGen.integrationTests = false;
  if (options.integrationOnly) config.testGen.unitTests = false;

  spinner.succeed("Configuration loaded");

  // Step 2: Detect Project
  spinner.start("Scanning project structure...");
  const projectInfo = await detectProject(rootDir);

  // Apply CLI overrides for framework/language
  if (options.framework) projectInfo.framework = options.framework;
  if (options.language) projectInfo.language = options.language;
  if (config.framework) projectInfo.framework = config.framework;
  if (config.language) projectInfo.language = config.language;

  spinner.succeed("Project scanned");

  // Print detection results
  console.log();
  console.log(chalk.bold("  📋 Project Detection:"));
  console.log(
    chalk.gray(`     Language:   `) + chalk.cyan(projectInfo.language),
  );
  console.log(
    chalk.gray(`     Framework:  `) + chalk.cyan(projectInfo.framework),
  );
  console.log(
    chalk.gray(`     Structure:  `) + chalk.cyan(projectInfo.structure),
  );
  console.log(
    chalk.gray(`     Test runner:`) + chalk.cyan(` ${projectInfo.testRunner}`),
  );
  console.log(
    chalk.gray(`     Source files:`) +
      chalk.white(` ${projectInfo.files.length}`),
  );
  console.log(
    chalk.gray(`     Source dirs: `) +
      chalk.white(projectInfo.sourceDirs.join(", ")),
  );
  console.log();

  if (projectInfo.files.length === 0) {
    console.log(
      chalk.yellow(
        "  ⚠️  No source files found. Check your project structure.",
      ),
    );
    console.log(
      chalk.gray(
        "     You can add custom paths in koverai.config.json → scan.include",
      ),
    );
    return;
  }

  // Step 3: Dry Run Check
  if (options.dryRun) {
    console.log(chalk.gray("  🏃 Dry run complete. No tests generated."));
    console.log(
      chalk.gray(`     Found ${projectInfo.files.length} files to test:`),
    );
    for (const f of projectInfo.files.slice(0, 20)) {
      console.log(chalk.gray(`       - ${f}`));
    }
    if (projectInfo.files.length > 20) {
      console.log(
        chalk.gray(`       ... and ${projectInfo.files.length - 20} more`),
      );
    }
    return;
  }

  // Step 4: Resolve AI Provider
  spinner.start("Connecting to AI provider...");
  const { provider, apiKey } = resolveAIProvider(config);
  const ai = new AIProvider(provider, apiKey, config.ai.model);
  spinner.succeed(`Connected to ${chalk.bold(provider)} (${ai.model})`);
  console.log();

  // Step 5: Generate Tests
  const generator = new TestGenerator(ai, config, projectInfo);

  let unitResults = [];
  let integrationResults = [];

  // Unit Tests
  if (config.testGen.unitTests) {
    console.log(chalk.bold.cyan("  🧪 Generating Unit Tests...\n"));

    unitResults = await generator.generateUnitTests((done, total, file) => {
      const pct = Math.round((done / total) * 100);
      const bar = createMiniBar(pct, 20);
      process.stdout.write(
        `\r    ${bar} ${chalk.gray(`${done}/${total}`)} ${chalk.gray(truncate(file, 40))}    `,
      );
    });

    process.stdout.write("\r" + " ".repeat(80) + "\r");
    const generated = unitResults.filter(
      (r) => r.status === "generated",
    ).length;
    console.log(chalk.green(`    ✔ Generated ${generated} unit test files\n`));
  }

  // Integration Tests
  if (config.testGen.integrationTests) {
    console.log(chalk.bold.magenta("  🔗 Generating Integration Tests...\n"));

    integrationResults = await generator.generateIntegrationTests(
      (done, total, group) => {
        const pct = Math.round((done / total) * 100);
        const bar = createMiniBar(pct, 20);
        process.stdout.write(
          `\r    ${bar} ${chalk.gray(`${done}/${total}`)} ${chalk.gray(truncate(group, 40))}    `,
        );
      },
    );

    process.stdout.write("\r" + " ".repeat(80) + "\r");
    const generated = integrationResults.filter(
      (r) => r.status === "generated",
    ).length;
    console.log(
      chalk.green(`    ✔ Generated ${generated} integration test files\n`),
    );
  }

  // Step 6: Generate Coverage Report
  const reporter = new CoverageReporter(config);
  const report = reporter.generateReport(unitResults, integrationResults);

  if (config.output.format === "json") {
    const jsonPath = path.join(
      rootDir,
      config.output.dir,
      "coverage-report.json",
    );
    fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
    fs.writeFileSync(jsonPath, reporter.toJSON(report));
    console.log(chalk.gray(`  📄 JSON report saved to ${jsonPath}`));
  } else {
    reporter.printReport(report);
  }

  // Step 7: Summary
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(chalk.gray(`  ⏱  Completed in ${elapsed}s`));
  console.log(
    chalk.gray(
      `  📁 Test files saved to ${path.join(config.output.dir, "/")}\n`,
    ),
  );

  // Save report
  const reportPath = path.join(
    rootDir,
    config.output.dir,
    "coverage-report.json",
  );
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
}

// Helpers

function createMiniBar(pct, width) {
  const filled = Math.round((pct / 100) * width);
  const empty = width - filled;
  return chalk.cyan("█".repeat(filled)) + chalk.gray("░".repeat(empty));
}

function truncate(str, len) {
  return str.length > len ? str.slice(0, len - 3) + "..." : str.padEnd(len);
}

module.exports = { runKoverai };
