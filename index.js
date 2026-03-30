const { detectProject } = require("./core/detector");
const {
  loadConfig,
  resolveAIProvider,
  generateConfigFile,
} = require("./core/config");
const { AIProvider } = require("./ai/provider");
const { TestGenerator } = require("./generators/testGenerator");
const { CoverageReporter } = require("./reporters/coverageReporter");

//Programmatic API
// Users can also use Koverai as a library in their own scripts

async function koverai(rootDir, options = {}) {
  const config = loadConfig(rootDir);
  const projectInfo = await detectProject(rootDir);

  if (options.framework) projectInfo.framework = options.framework;
  if (options.language) projectInfo.language = options.language;

  const { provider, apiKey } = resolveAIProvider(config);
  const ai = new AIProvider(provider, apiKey, config.ai.model);
  const generator = new TestGenerator(ai, config, projectInfo);

  const unitResults = config.testGen.unitTests
    ? await generator.generateUnitTests()
    : [];

  const integrationResults = config.testGen.integrationTests
    ? await generator.generateIntegrationTests()
    : [];

  const reporter = new CoverageReporter(config);
  const report = reporter.generateReport(unitResults, integrationResults);

  return {
    project: projectInfo,
    report,
    unitResults,
    integrationResults,
  };
}

module.exports = {
  koverai,
  detectProject,
  loadConfig,
  resolveAIProvider,
  generateConfigFile,
  AIProvider,
  TestGenerator,
  CoverageReporter,
};
