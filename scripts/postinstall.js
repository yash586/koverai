#!/usr/bin/env node

// This runs after npm install to guide the user

const hasChalk = (() => {
  try {
    require("chalk");
    return true;
  } catch {
    return false;
  }
})();

const c = hasChalk
  ? require("chalk")
  : {
      bold: { cyan: (s) => s, white: (s) => s, green: (s) => s },
      cyan: (s) => s,
      gray: (s) => s,
      white: (s) => s,
      green: (s) => s,
    };

console.log(`
${c.bold.cyan("┌──────────────────────────────────────────────┐")}
${c.bold.cyan("│")}  ${c.bold.white("🧪 Koverai installed successfully!")} ${c.bold.cyan("│")}
${c.bold.cyan("│")}  ${c.gray("AI-Powered Zero-Config Test Coverage")} ${c.bold.cyan("│")}
${c.bold.cyan("└──────────────────────────────────────────────┘")}

  ${c.bold.white("Quick Start:")}

  ${c.green("1.")} Add your AI key to ${c.cyan(".env")}:
     ${c.gray("ANTHROPIC_API_KEY=sk-ant-...")}
     ${c.gray("(or OPENAI_API_KEY or GEMINI_API_KEY)")}

  ${c.green("2.")} Run:
     ${c.cyan("npx koverai run")}

  ${c.gray("Optional: npx koverai init  →  create config file")}
  ${c.gray("npx koverai detect →  check auto-detection")}
`);
