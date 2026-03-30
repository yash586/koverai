# Contributing to Koverai

First off, thank you for considering contributing to Koverai! Every bug report, feature suggestion, and code contribution helps make this tool better for developers everywhere.

## How Can I Contribute?

### Reporting Bugs

Found something broken? Please open an issue using the **Bug Report** template. Include:

- What you expected to happen
- What actually happened
- Your framework/language and Node.js version
- The error message (run with `--verbose` for details)

### Suggesting Features

Have an idea for a new feature or improvement? Open an issue using the **Feature Request** template. We especially welcome:

- New framework or language support
- Better test generation strategies
- New AI provider integrations
- Improved detection for specific folder structures

### Contributing Code

Ready to write some code? Here's the process:

#### 1. Fork & Clone

```bash
git clone https://github.com/YOUR-USERNAME/koverai.git
cd koverai
npm install
```

#### 2. Create a Branch

```bash
git checkout -b feature/your-feature-name
# or
git checkout -b fix/your-bug-fix
```

Use these prefixes:

- `feature/` — for new features
- `fix/` — for bug fixes
- `docs/` — for documentation changes
- `refactor/` — for code refactoring

#### 3. Make Your Changes

The project structure:

```
koverai/
├── bin/              → CLI entry point
├── src/
│   ├── ai/           → AI provider abstraction & prompts
│   ├── cli/          → CLI commands (run, init, detect)
│   ├── core/         → Project detection & config loading
│   ├── generators/   → Test generation logic
│   ├── reporters/    → Coverage scoring & terminal output
│   └── utils/        → Constants, icons, shared utilities
├── scripts/          → Post-install and setup scripts
└── package.json
```

#### 4. Test Your Changes

```bash
# Link locally and test on a real project
npm link
cd /path/to/any/project
npx koverai detect
npx koverai run --dry-run
```

#### 5. Commit & Push

Write clear commit messages:

```bash
git commit -m "feat: add Python Flask detection support"
git commit -m "fix: handle Windows backslash paths in file scanner"
git commit -m "docs: update README with Groq setup instructions"
```

#### 6. Open a Pull Request

- Push your branch to your fork
- Open a PR against the `main` branch
- Fill in the PR template describing what you changed and why
- Wait for review — we'll get back to you as soon as possible

## Areas Where We Need Help

Here are some high-impact areas if you're looking for where to start:

- **New frameworks** — Add detection signatures for frameworks not yet supported (e.g., Koa, Hapi, Laravel, .NET)
- **Smarter prompts** — Improve the AI prompts to generate better tests for specific frameworks
- **Actual test execution** — Run the generated tests and report real coverage (not estimated)
- **Better Windows support** — Path handling, terminal rendering, edge cases
- **CI/CD integration** — GitHub Actions, GitLab CI, Jenkins integration guides
- **Rate limiting** — Smarter retry and queuing for free-tier API limits

## Code Style

- Use `const` and `let`, never `var`
- Use async/await over raw promises
- Keep functions small and focused
- Add comments for non-obvious logic
- Use the constants from `src/utils/constants.js` for icons and shared values

## Questions?

Not sure where to start? Open an issue with the **Question** label and we'll help you find the right place to contribute.

Thank you for helping make Koverai better!
