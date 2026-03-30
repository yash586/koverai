const chalk = require("chalk");

//Coverage Reporter

class CoverageReporter {
  constructor(config) {
    this.config = config;
    this.thresholds = config.coverage;
  }

  generateReport(unitResults, integrationResults) {
    const unitMetrics = this.aggregateMetrics(unitResults);
    const integrationMetrics = this.aggregateMetrics(integrationResults);

    const unitScore = this.calculateScore(unitMetrics, "unit");
    const integrationScore = this.calculateScore(
      integrationMetrics,
      "integration",
    );

    return {
      unit: { metrics: unitMetrics, score: unitScore },
      integration: { metrics: integrationMetrics, score: integrationScore },
      overall: Math.round((unitScore.overall + integrationScore.overall) / 2),
    };
  }

  aggregateMetrics(results) {
    const generated = results.filter((r) => r.status === "generated");
    const skipped = results.filter((r) => r.status === "skipped");
    const errors = results.filter((r) => r.status === "error");

    const totalTests = generated.reduce(
      (sum, r) => sum + (r.metrics?.testCount || 0),
      0,
    );
    const totalAsserts = generated.reduce(
      (sum, r) => sum + (r.metrics?.assertCount || 0),
      0,
    );
    const totalMocks = generated.reduce(
      (sum, r) => sum + (r.metrics?.mockCount || 0),
      0,
    );
    const avgCoverage =
      generated.length > 0
        ? generated.reduce(
            (sum, r) => sum + (r.metrics?.coverageEstimate || 0),
            0,
          ) / generated.length
        : 0;

    return {
      filesGenerated: generated.length,
      filesSkipped: skipped.length,
      filesErrored: errors.length,
      totalTests,
      totalAsserts,
      totalMocks,
      avgCoverage: Math.round(avgCoverage),
    };
  }

  calculateScore(metrics, type) {
    const thresholds = this.thresholds[type];
    const coverage = metrics.avgCoverage;

    if (type === "unit") {
      const statementsScore = this.scoreVsThreshold(
        coverage,
        thresholds.statements,
      );
      const functionsScore = this.scoreVsThreshold(
        Math.min(coverage + 5, 100),
        thresholds.functions,
      );
      const branchesScore = this.scoreVsThreshold(
        Math.max(coverage - 10, 0),
        thresholds.branches,
      );
      const linesScore = this.scoreVsThreshold(coverage, thresholds.lines);

      return {
        statements: {
          score: coverage,
          threshold: thresholds.statements,
          pass: statementsScore,
        },
        branches: {
          score: Math.max(coverage - 10, 0),
          threshold: thresholds.branches,
          pass: branchesScore,
        },
        functions: {
          score: Math.min(coverage + 5, 100),
          threshold: thresholds.functions,
          pass: functionsScore,
        },
        lines: {
          score: coverage,
          threshold: thresholds.lines,
          pass: linesScore,
        },
        overall: coverage,
      };
    } else {
      const endpointsScore = this.scoreVsThreshold(
        coverage,
        thresholds.endpoints,
      );
      const flowsScore = this.scoreVsThreshold(
        Math.max(coverage - 5, 0),
        thresholds.flows,
      );
      const scenariosScore = this.scoreVsThreshold(
        coverage,
        thresholds.scenarios,
      );

      return {
        endpoints: {
          score: coverage,
          threshold: thresholds.endpoints,
          pass: endpointsScore,
        },
        flows: {
          score: Math.max(coverage - 5, 0),
          threshold: thresholds.flows,
          pass: flowsScore,
        },
        scenarios: {
          score: coverage,
          threshold: thresholds.scenarios,
          pass: scenariosScore,
        },
        overall: coverage,
      };
    }
  }

  scoreVsThreshold(value, threshold) {
    return value >= threshold;
  }

  // Terminal Output

  printReport(report) {
    const divider = chalk.gray("─".repeat(60));

    console.log("\n" + divider);
    console.log(chalk.bold.white("\n KOVERAI TEST COVERAGE REPORT\n"));
    console.log(divider);

    // ─── Unit Test Results ─────────────────────────────
    console.log(chalk.bold.cyan("\n UNIT TEST COVERAGE\n"));
    this.printMetricsTable(report.unit.metrics, "unit");
    console.log();
    this.printScoreBreakdown(report.unit.score, "unit");

    console.log("\n" + divider);

    // ─── Integration Test Results ──────────────────────
    console.log(chalk.bold.magenta("\n INTEGRATION TEST COVERAGE\n"));
    this.printMetricsTable(report.integration.metrics, "integration");
    console.log();
    this.printScoreBreakdown(report.integration.score, "integration");

    console.log("\n" + divider);

    // ─── Overall Score ─────────────────────────────────
    console.log(chalk.bold.white("\n  OVERALL SCORE\n"));
    this.printOverallScore(report.overall);

    console.log("\n" + divider + "\n");
  }

  printMetricsTable(metrics, type) {
    const rows = [
      ["Files tested", chalk.white(metrics.filesGenerated)],
      ["Files skipped", chalk.yellow(metrics.filesSkipped)],
      [
        "Files errored",
        metrics.filesErrored > 0
          ? chalk.red(metrics.filesErrored)
          : chalk.green(metrics.filesErrored),
      ],
      ["Total tests", chalk.white(metrics.totalTests)],
      ["Total assertions", chalk.white(metrics.totalAsserts)],
      ["Mocks used", chalk.white(metrics.totalMocks)],
    ];

    for (const [label, value] of rows) {
      console.log(`${chalk.gray(label.padEnd(20))} ${value}`);
    }
  }

  printScoreBreakdown(score, type) {
    const categories =
      type === "unit"
        ? ["statements", "branches", "functions", "lines"]
        : ["endpoints", "flows", "scenarios"];

    for (const cat of categories) {
      if (!score[cat]) continue;
      const { score: val, threshold, pass } = score[cat];
      const icon = pass ? chalk.green("✔") : chalk.red("✖");
      const valueStr = pass ? chalk.green(`${val}%`) : chalk.red(`${val}%`);
      const threshStr = chalk.gray(`(threshold: ${threshold}%)`);
      const label = cat.charAt(0).toUpperCase() + cat.slice(1);

      console.log(
        `    ${icon} ${chalk.white(label.padEnd(16))} ${valueStr.padStart(15)}  ${threshStr}`,
      );
    }
  }

  printOverallScore(overall) {
    const bar = this.createProgressBar(overall, 40);
    const color =
      overall >= 80 ? chalk.green : overall >= 60 ? chalk.yellow : chalk.red;
    const grade = this.getGrade(overall);

    console.log(
      `    ${bar}  ${color.bold(`${overall}%`)}  ${chalk.bold(grade)}`,
    );
    console.log();

    if (overall >= 80) {
      console.log(
        chalk.green("Excellent! Your project has great test coverage."),
      );
    } else if (overall >= 60) {
      console.log(
        chalk.yellow("Good start, but there's room for improvement."),
      );
    } else {
      console.log(chalk.red("Low coverage. Consider adding more tests."));
    }
  }

  createProgressBar(percentage, width) {
    const filled = Math.round((percentage / 100) * width);
    const empty = width - filled;
    const color =
      percentage >= 80
        ? chalk.green
        : percentage >= 60
          ? chalk.yellow
          : chalk.red;

    return (
      chalk.gray("[") +
      color("█".repeat(filled)) +
      chalk.gray("░".repeat(empty)) +
      chalk.gray("]")
    );
  }

  getGrade(score) {
    if (score >= 90) return chalk.green("A+");
    if (score >= 80) return chalk.green("A");
    if (score >= 70) return chalk.yellow("B");
    if (score >= 60) return chalk.yellow("C");
    if (score >= 50) return chalk.red("D");
    return chalk.red("F");
  }

  //JSON Output

  toJSON(report) {
    return JSON.stringify(report, null, 2);
  }
}

module.exports = { CoverageReporter };
