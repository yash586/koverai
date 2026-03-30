const fs = require("fs");
const path = require("path");

// Default Configuration

const DEFAULT_CONFIG = {
  // AI Provider settings
  ai: {
    provider: "auto", // 'claude' | 'openai' | 'gemini' | 'auto'
    model: null, // null = use default for provider
    maxTokens: 4096,
  },

  // Coverage thresholds
  coverage: {
    unit: {
      statements: 80,
      branches: 70,
      functions: 80,
      lines: 80,
    },
    integration: {
      endpoints: 70,
      flows: 60,
      scenarios: 70,
    },
  },

  // Scanning options
  scan: {
    include: [], // additional dirs to scan (user override)
    exclude: [
      // dirs/patterns to exclude
      "node_modules",
      "dist",
      "build",
      ".koverai",
      "coverage",
      "__tests__",
      "*.test.*",
      "*.spec.*",
    ],
    maxDepth: 10,
    maxFileSize: 50000, // bytes - skip files larger than this
  },

  // Output settings
  output: {
    dir: ".koverai",
    keepTests: true, // keep generated test files after run
    format: "table", // 'table' | 'json' | 'minimal'
  },

  // Test generation settings
  testGen: {
    unitTests: true,
    integrationTests: true,
    maxTestsPerFile: 10,
    testStyle: "describe-it", // 'describe-it' | 'test-only'
    includeEdgeCases: true,
    includeMocks: true,
  },

  // Framework override (null = auto-detect)
  framework: null,
  language: null,
};

// Load Config

function loadConfig(rootDir) {
  const configPaths = ["koverai.config.json", ".koverairc", ".koverairc.json"];

  let userConfig = {};

  for (const configFile of configPaths) {
    const fullPath = path.join(rootDir, configFile);
    if (fs.existsSync(fullPath)) {
      try {
        const raw = fs.readFileSync(fullPath, "utf-8");
        userConfig = JSON.parse(raw);
        console.log(`  📄 Config loaded from ${configFile}`);
        break;
      } catch (e) {
        console.warn(`  ⚠️  Failed to parse ${configFile}: ${e.message}`);
      }
    }
  }

  // Also check package.json for "koverai" key
  const pkgPath = path.join(rootDir, "package.json");
  if (Object.keys(userConfig).length === 0 && fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
      if (pkg.koverai) {
        userConfig = pkg.koverai;
        console.log('  📄 Config loaded from package.json "koverai" key');
      }
    } catch (e) {
      // ignore
    }
  }

  return deepMerge(DEFAULT_CONFIG, userConfig);
}

// Load Environment Variables

function loadEnvKeys() {
  // Load .env file if present
  try {
    require("dotenv").config();
  } catch (e) {
    // dotenv not critical
  }

  return {
    claude: process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || null,
    openai: process.env.OPENAI_API_KEY || null,
    gemini: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || null,
    groq: process.env.GROQ_API_KEY || null,
  };
}

function resolveAIProvider(config) {
  const keys = loadEnvKeys();

  if (config.ai.provider !== "auto") {
    const provider = config.ai.provider;
    if (!keys[provider]) {
      throw new Error(
        `AI provider "${provider}" selected but no API key found.\n` +
          `Set the appropriate env variable:\n` +
          `  Claude:  ANTHROPIC_API_KEY\n` +
          `  OpenAI:  OPENAI_API_KEY\n` +
          `  Gemini:  GEMINI_API_KEY`,
      );
    }
    return { provider, apiKey: keys[provider] };
  }

  // Auto-detect: pick first available key
  const priority = ["claude", "openai", "gemini", "groq"];
  for (const p of priority) {
    if (keys[p]) {
      return { provider: p, apiKey: keys[p] };
    }
  }

  throw new Error(
    "No AI API key found. Set one of these environment variables:\n" +
      "  ANTHROPIC_API_KEY  (for Claude)\n" +
      "  OPENAI_API_KEY     (for OpenAI)\n" +
      "  GEMINI_API_KEY     (for Gemini)\n" +
      "  GROQ_API_KEY       (for Groq - free!)\n\n" +
      "Add it to your .env file or export it in your shell.",
  );
}

// Generate Default Config File

function generateConfigFile(rootDir) {
  const configPath = path.join(rootDir, "koverai.config.json");
  const config = {
    ai: {
      provider: "auto",
    },
    coverage: DEFAULT_CONFIG.coverage,
    scan: {
      include: [],
      exclude: DEFAULT_CONFIG.scan.exclude,
    },
    output: {
      dir: ".koverai",
      keepTests: true,
      format: "table",
    },
    testGen: {
      unitTests: true,
      integrationTests: true,
      maxTestsPerFile: 10,
      includeEdgeCases: true,
    },
  };

  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  return configPath;
}

// Deep Merge

function deepMerge(target, source) {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (
      source[key] &&
      typeof source[key] === "object" &&
      !Array.isArray(source[key]) &&
      target[key] &&
      typeof target[key] === "object"
    ) {
      result[key] = deepMerge(target[key], source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

module.exports = {
  DEFAULT_CONFIG,
  loadConfig,
  loadEnvKeys,
  resolveAIProvider,
  generateConfigFile,
};
