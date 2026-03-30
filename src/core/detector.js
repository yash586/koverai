const fs = require("fs");
const path = require("path");
const { glob } = require("glob");

// Framework Detection Signatures

const FRAMEWORK_SIGNATURES = {
  // Frontend
  react: {
    packages: ["react", "react-dom", "next", "gatsby", "create-react-app"],
    files: ["src/App.jsx", "src/App.tsx", "pages/_app.js", "pages/_app.tsx"],
    extensions: [".jsx", ".tsx"],
    testRunner: "jest",
    language: "javascript",
  },
  vue: {
    packages: ["vue", "nuxt", "@vue/cli-service", "vite-plugin-vue"],
    files: ["src/App.vue", "nuxt.config.js", "nuxt.config.ts", "vue.config.js"],
    extensions: [".vue"],
    testRunner: "vitest",
    language: "javascript",
  },
  angular: {
    packages: ["@angular/core", "@angular/cli"],
    files: [
      "angular.json",
      "src/app/app.module.ts",
      "src/app/app.component.ts",
    ],
    extensions: [".component.ts", ".service.ts", ".module.ts"],
    testRunner: "jest",
    language: "typescript",
  },
  svelte: {
    packages: ["svelte", "@sveltejs/kit", "@sveltejs/vite-plugin-svelte"],
    files: ["svelte.config.js", "src/routes/+page.svelte"],
    extensions: [".svelte"],
    testRunner: "vitest",
    language: "javascript",
  },

  // Backend JS/TS
  express: {
    packages: ["express"],
    files: ["app.js", "server.js", "src/app.js", "src/server.js"],
    extensions: [".js", ".ts"],
    testRunner: "jest",
    language: "javascript",
  },
  nestjs: {
    packages: ["@nestjs/core", "@nestjs/common"],
    files: ["nest-cli.json", "src/main.ts", "src/app.module.ts"],
    extensions: [".controller.ts", ".service.ts", ".module.ts"],
    testRunner: "jest",
    language: "typescript",
  },
  fastify: {
    packages: ["fastify"],
    files: [],
    extensions: [".js", ".ts"],
    testRunner: "jest",
    language: "javascript",
  },

  // Backend other languages
  "ruby-on-rails": {
    packages: [],
    files: [
      "Gemfile",
      "config/routes.rb",
      "app/controllers/application_controller.rb",
      "Rakefile",
    ],
    extensions: [".rb", ".erb"],
    testRunner: "rspec",
    language: "ruby",
  },
  "spring-boot": {
    packages: [],
    files: [
      "pom.xml",
      "build.gradle",
      "src/main/java",
      "src/main/resources/application.properties",
    ],
    extensions: [".java"],
    testRunner: "junit",
    language: "java",
  },
  django: {
    packages: [],
    files: ["manage.py", "settings.py", "urls.py", "requirements.txt"],
    extensions: [".py"],
    testRunner: "pytest",
    language: "python",
  },
  flask: {
    packages: [],
    files: ["app.py", "wsgi.py", "requirements.txt"],
    extensions: [".py"],
    testRunner: "pytest",
    language: "python",
  },
  golang: {
    packages: [],
    files: ["go.mod", "go.sum", "main.go"],
    extensions: [".go"],
    testRunner: "go-test",
    language: "go",
  },
};

// Structure Patterns

const STRUCTURE_PATTERNS = {
  mvc: {
    dirs: ["models", "views", "controllers"],
    aliases: ["model", "view", "controller"],
  },
  "clean-architecture": {
    dirs: ["domain", "usecases", "infrastructure", "interfaces"],
    aliases: ["entities", "use-cases", "adapters"],
  },
  "feature-based": {
    dirs: ["features", "modules"],
    aliases: ["feature"],
  },
  "component-based": {
    dirs: ["components", "pages", "layouts"],
    aliases: ["containers", "screens"],
  },
  "service-repository": {
    dirs: ["services", "repositories", "controllers"],
    aliases: ["service", "repository", "controller"],
  },
  layered: {
    dirs: ["api", "business", "data"],
    aliases: ["routes", "logic", "dal"],
  },
};

//Language Detection by File Extension

const LANGUAGE_BY_EXT = {
  ".js": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".jsx": "javascript",
  ".ts": "typescript",
  ".tsx": "typescript",
  ".java": "java",
  ".rb": "ruby",
  ".py": "python",
  ".go": "go",
  ".rs": "rust",
  ".php": "php",
  ".cs": "csharp",
  ".swift": "swift",
  ".kt": "kotlin",
  ".vue": "javascript",
  ".svelte": "javascript",
};

//Main Detection Function

async function detectProject(rootDir) {
  const result = {
    language: "unknown",
    framework: "unknown",
    structure: "unknown",
    testRunner: "unknown",
    sourceDirs: [],
    files: [],
    config: {},
  };

  // 1. Read package.json if exists
  const pkgPath = path.join(rootDir, "package.json");
  let pkg = {};
  if (fs.existsSync(pkgPath)) {
    try {
      pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    } catch (e) {
      // ignore malformed package.json
    }
  }

  const allDeps = {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
    ...(pkg.peerDependencies || {}),
  };

  // 2. Detect framework by matching signatures
  let bestMatch = null;
  let bestScore = 0;

  for (const [name, sig] of Object.entries(FRAMEWORK_SIGNATURES)) {
    let score = 0;

    // Check packages
    for (const p of sig.packages) {
      if (allDeps[p]) score += 3;
    }

    // Check files
    for (const f of sig.files) {
      if (fs.existsSync(path.join(rootDir, f))) score += 2;
    }

    // Check extensions
    for (const ext of sig.extensions) {
      const found = await glob(`**/*${ext}`, {
        cwd: rootDir,
        ignore: ["node_modules/**", ".koverai/**", "dist/**", "build/**"],
        nodir: true,
        maxDepth: 4,
      });
      if (found.length > 0) score += 1;
      if (found.length > 5) score += 1;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = { name, ...sig };
    }
  }

  if (bestMatch && bestScore >= 2) {
    result.framework = bestMatch.name;
    result.testRunner = bestMatch.testRunner;
    result.language = bestMatch.language;
  }

  // 3. If language still unknown, count file extensions
  if (result.language === "unknown") {
    const extCounts = {};
    const allFiles = await glob("**/*", {
      cwd: rootDir,
      ignore: ["node_modules/**", ".koverai/**", "dist/**", "build/**", ".*"],
      nodir: true,
      maxDepth: 5,
    });

    for (const f of allFiles) {
      const ext = path.extname(f);
      if (LANGUAGE_BY_EXT[ext]) {
        extCounts[LANGUAGE_BY_EXT[ext]] =
          (extCounts[LANGUAGE_BY_EXT[ext]] || 0) + 1;
      }
    }

    const sorted = Object.entries(extCounts).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0) {
      result.language = sorted[0][0];
    }
  }

  // Override: if tsconfig.json exists, it's typescript
  if (fs.existsSync(path.join(rootDir, "tsconfig.json"))) {
    if (result.language === "javascript") result.language = "typescript";
  }

  // 4. Detect folder structure
  const dirs = getAllDirs(rootDir, 3);
  const dirNames = dirs.map((d) => path.basename(d).toLowerCase());

  for (const [patternName, pattern] of Object.entries(STRUCTURE_PATTERNS)) {
    const allDirsToCheck = [...pattern.dirs, ...pattern.aliases];
    const matchCount = allDirsToCheck.filter((d) =>
      dirNames.includes(d),
    ).length;
    const ratio = matchCount / pattern.dirs.length;

    if (ratio >= 0.6) {
      result.structure = patternName;
      break;
    }
  }

  // 5. Find source directories
  result.sourceDirs = findSourceDirs(rootDir);

  // 6. Collect all source files
  const sourceExtensions = getSourceExtensions(
    result.language,
    result.framework,
  );
  const patterns = sourceExtensions.map((ext) => `**/*${ext}`);

  result.files = await glob(patterns, {
    cwd: rootDir,
    ignore: [
      "node_modules/**",
      ".koverai/**",
      "dist/**",
      "build/**",
      "coverage/**",
      "**/*.test.*",
      "**/*.spec.*",
      "**/__tests__/**",
      "**/test/**",
      "**/tests/**",
    ],
    nodir: true,
  });

  return result;
}

// Helpers

function getAllDirs(rootDir, depth, current = 0) {
  if (current >= depth) return [];
  const results = [];
  try {
    const entries = fs.readdirSync(rootDir, { withFileTypes: true });
    for (const entry of entries) {
      if (
        entry.isDirectory() &&
        !entry.name.startsWith(".") &&
        entry.name !== "node_modules" &&
        entry.name !== "dist" &&
        entry.name !== "build"
      ) {
        const fullPath = path.join(rootDir, entry.name);
        results.push(fullPath);
        results.push(...getAllDirs(fullPath, depth, current + 1));
      }
    }
  } catch (e) {
    // ignore permission errors
  }
  return results;
}

function findSourceDirs(rootDir) {
  const candidates = ["src", "lib", "app", "source", "packages", "modules"];
  const found = [];

  for (const dir of candidates) {
    const fullPath = path.join(rootDir, dir);
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory()) {
      found.push(dir);
    }
  }

  // Java-specific
  const javaSrc = path.join(rootDir, "src", "main", "java");
  if (fs.existsSync(javaSrc)) {
    found.push("src/main/java");
  }

  // Rails-specific
  const railsApp = path.join(rootDir, "app");
  if (fs.existsSync(railsApp)) {
    const railsDirs = ["controllers", "models", "services"];
    for (const rd of railsDirs) {
      if (fs.existsSync(path.join(railsApp, rd))) {
        found.push(`app/${rd}`);
      }
    }
  }
  return found.length > 0 ? found : ["."];
}

function getSourceExtensions(language, framework) {
  const extMap = {
    javascript: [".js", ".mjs", ".cjs", ".jsx"],
    typescript: [".ts", ".tsx"],
    java: [".java"],
    ruby: [".rb"],
    python: [".py"],
    go: [".go"],
    rust: [".rs"],
    php: [".php"],
    csharp: [".cs"],
    kotlin: [".kt"],
    swift: [".swift"],
  };

  const exts = [...(extMap[language] || [".js"])];

  // Add framework-specific extensions
  if (framework === "vue") exts.push(".vue");
  if (framework === "svelte") exts.push(".svelte");
  if (framework === "angular") exts.push(".ts");

  return [...new Set(exts)];
}

module.exports = { detectProject, FRAMEWORK_SIGNATURES, STRUCTURE_PATTERNS };
