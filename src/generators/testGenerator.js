const fs = require("fs");
const path = require("path");
const {
  buildSystemPrompt,
  buildUnitTestPrompt,
  buildIntegrationTestPrompt,
  enhancePromptForFramework,
} = require("../ai/prompts");

// Test Generator

class TestGenerator {
  constructor(aiProvider, config, projectInfo) {
    this.ai = aiProvider;
    this.config = config;
    this.project = projectInfo;
    this.results = { unit: [], integration: [] };
  }

  async generateUnitTests(progressCallback) {
    const { files } = this.project;
    const outputDir = path.join(process.cwd(), this.config.output.dir, "unit");
    fs.mkdirSync(outputDir, { recursive: true });

    const systemPrompt = enhancePromptForFramework(
      buildSystemPrompt(this.project),
      this.project.framework,
    );

    const total = files.length;
    let completed = 0;

    for (const file of files) {
      try {
        const filePath = path.join(process.cwd(), file);

        // Skip files that are too large
        const stat = fs.statSync(filePath);
        if (stat.size > this.config.scan.maxFileSize) {
          this.results.unit.push({
            file,
            status: "skipped",
            reason: "File too large",
          });
          completed++;
          continue;
        }

        const content = fs.readFileSync(filePath, "utf-8");

        // Skip nearly empty files
        const lines = content.split("\n").filter((l) => l.trim()).length;
        if (lines < 3) {
          this.results.unit.push({
            file,
            status: "skipped",
            reason: "Too few lines",
          });
          completed++;
          continue;
        }

        const prompt = buildUnitTestPrompt(content, file, this.project);
        const testCode = await this.ai.generate(
          systemPrompt,
          prompt,
          this.config.ai.maxTokens,
        );

        // Clean up AI response (remove markdown fences if present)
        const cleanCode = cleanTestCode(testCode);

        // Determine test file path
        const testFileName = getTestFileName(file, this.project);
        const testFilePath = path.join(outputDir, testFileName);

        // Ensure subdirectory exists
        fs.mkdirSync(path.dirname(testFilePath), { recursive: true });

        fs.writeFileSync(testFilePath, cleanCode);

        // Analyze generated test for metrics
        const metrics = analyzeTestCode(cleanCode);

        this.results.unit.push({
          file,
          testFile: testFilePath,
          status: "generated",
          metrics,
        });
      } catch (err) {
        console.error(`\n Error for ${file}: ${err.message}`);
        if (err.stack) console.error(`${err.stack.split("\n")[1]}`);
        this.results.unit.push({
          file,
          status: "error",
          reason: err.message,
        });
      }

      completed++;
      if (progressCallback) {
        progressCallback(completed, total, file);
      }
    }

    return this.results.unit;
  }

  async generateIntegrationTests(progressCallback) {
    const outputDir = path.join(
      process.cwd(),
      this.config.output.dir,
      "integration",
    );
    fs.mkdirSync(outputDir, { recursive: true });

    const systemPrompt = enhancePromptForFramework(
      buildSystemPrompt(this.project),
      this.project.framework,
    );

    // Group files by directory/feature for integration tests
    const groups = groupFilesForIntegration(
      this.project.files,
      this.project.structure,
    );
    const total = groups.length;
    let completed = 0;

    for (const group of groups) {
      try {
        // Read all files in the group
        const filesWithContent = group.files
          .map((f) => {
            try {
              const fullPath = path.join(process.cwd(), f);
              const content = fs.readFileSync(fullPath, "utf-8");
              return { path: f, content };
            } catch {
              return null;
            }
          })
          .filter(Boolean);

        if (filesWithContent.length < 2) {
          completed++;
          continue;
        }

        const prompt = buildIntegrationTestPrompt(
          filesWithContent,
          this.project,
        );
        const testCode = await this.ai.generate(
          systemPrompt,
          prompt,
          this.config.ai.maxTokens,
        );

        const cleanCode = cleanTestCode(testCode);
        const testFileName = `integration.${group.name}.test${getTestExt(this.project.language)}`;
        const testFilePath = path.join(outputDir, testFileName);

        fs.writeFileSync(testFilePath, cleanCode);

        const metrics = analyzeTestCode(cleanCode);

        this.results.integration.push({
          group: group.name,
          files: group.files,
          testFile: testFilePath,
          status: "generated",
          metrics,
        });
      } catch (err) {
        console.error(`\n Error for ${file}: ${err.message}`);
        if (err.stack) console.error(`${err.stack.split("\n")[1]}`);
        this.results.integration.push({
          group: group.name,
          files: group.files,
          status: "error",
          reason: err.message,
        });
      }

      completed++;
      if (progressCallback) {
        progressCallback(completed, total, group.name);
      }
    }

    return this.results.integration;
  }
}

//Helpers

function cleanTestCode(code) {
  // Remove markdown code fences
  let cleaned = code.replace(/^```[\w]*\n?/gm, "").replace(/```$/gm, "");
  return cleaned.trim();
}

function getTestFileName(filePath, project) {
  const ext = getTestExt(project.language);
  const parsed = path.parse(filePath);
  return path.join(parsed.dir, `${parsed.name}.test${ext}`);
}

function getTestExt(language) {
  const map = {
    javascript: ".js",
    typescript: ".ts",
    java: ".java",
    ruby: ".rb",
    python: ".py",
    go: "_test.go",
    kotlin: ".kt",
  };
  return map[language] || ".js";
}

function analyzeTestCode(code) {
  const lines = code.split("\n");
  const testCount = (
    code.match(/\b(it|test|def test_|func Test|@Test)\b/g) || []
  ).length;
  const assertCount = (
    code.match(/\b(expect|assert|should|Assert\.|assertEquals)\b/g) || []
  ).length;
  const mockCount = (
    code.match(/\b(mock|Mock|jest\.fn|spyOn|stub|double)\b/g) || []
  ).length;
  const describeCount = (
    code.match(/\b(describe|context|RSpec\.describe|class.*Test)\b/g) || []
  ).length;

  return {
    lines: lines.length,
    testCount,
    assertCount,
    mockCount,
    describeBlocks: describeCount,
    coverageEstimate: estimateCoverage(testCount, assertCount),
  };
}

function estimateCoverage(tests, asserts) {
  // Heuristic: more tests and assertions = higher estimated coverage
  if (tests === 0) return 0;
  const base = Math.min(tests * 12, 60);
  const assertBonus = Math.min(asserts * 3, 30);
  const total = base + assertBonus;
  return Math.min(total, 95); // cap at 95%
}

function groupFilesForIntegration(files, structure) {
  const groups = {};

  for (const file of files) {
    // Group by parent directory
    const dir = path.dirname(file);
    const groupName = dir.replace(/[/\\]/g, "-") || "root";

    if (!groups[groupName]) {
      groups[groupName] = { name: groupName, files: [] };
    }
    groups[groupName].files.push(file);
  }

  // Also try to create cross-cutting groups (e.g., controller + service + model)
  if (["mvc", "service-repository"].includes(structure)) {
    const crossGroups = createMVCGroups(files);
    for (const g of crossGroups) {
      groups[`cross-${g.name}`] = g;
    }
  }

  return Object.values(groups).filter((g) => g.files.length >= 2);
}

function createMVCGroups(files) {
  const groups = [];
  const byBaseName = {};

  for (const file of files) {
    const base = path
      .basename(file)
      .replace(
        /\.(controller|service|model|repository|module|route|middleware)\./,
        ".",
      )
      .replace(/\.[^.]+$/, "");

    if (!byBaseName[base]) byBaseName[base] = [];
    byBaseName[base].push(file);
  }

  for (const [name, groupFiles] of Object.entries(byBaseName)) {
    if (groupFiles.length >= 2) {
      groups.push({ name: `mvc-${name}`, files: groupFiles });
    }
  }

  return groups;
}

module.exports = { TestGenerator };
