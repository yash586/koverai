//Prompt Templates for Test Generation

function buildSystemPrompt(context) {
  return `You are Koverai, an expert test engineer. You generate high-quality, runnable test code.

PROJECT CONTEXT:
- Language: ${context.language}
- Framework: ${context.framework}
- Test Runner: ${context.testRunner}
- Structure: ${context.structure}

RULES:
1. Output ONLY valid test code. No explanations, no markdown fences.
2. Use the correct test runner syntax (${context.testRunner}).
3. Include proper imports/requires for the source file and test utilities.
4. Generate meaningful test names that describe behavior.
5. Cover happy paths, edge cases, and error scenarios.
6. Mock external dependencies (APIs, databases, file system).
7. For integration tests, test actual flows between components.
8. Use proper assertions - test return values, side effects, and error handling.
9. Make tests independent - no test should depend on another test's state.
10. Include setup/teardown where needed.`;
}

function buildUnitTestPrompt(fileContent, filePath, context) {
  const importPath = getImportPath(filePath, context);

  return `Generate unit tests for the following source file.

FILE: ${filePath}
IMPORT AS: ${importPath}

SOURCE CODE:
\`\`\`
${fileContent}
\`\`\`

Generate comprehensive unit tests that:
- Test each exported function/method/class individually
- Cover normal inputs, boundary values, and invalid inputs
- Mock all external dependencies
- Use ${context.testRunner} syntax
- Include at least one edge case test per function
- Test error handling paths

Output ONLY the test code, ready to run.`;
}

function buildIntegrationTestPrompt(files, context) {
  const fileDescriptions = files
    .map(
      (f) => `--- ${f.path} ---
${f.content.slice(0, 2000)}${f.content.length > 2000 ? "\n... (truncated)" : ""}`,
    )
    .join("\n\n");

  return `Generate integration tests for the following related files.

FILES:
${fileDescriptions}

PROJECT STRUCTURE: ${context.structure}
FRAMEWORK: ${context.framework}

Generate integration tests that:
- Test the interaction BETWEEN these components
- Test actual request/response flows (if applicable)
- Test data flow from one module to another
- Use real objects where possible, mock only external services
- Use ${context.testRunner} syntax
- Cover the main user-facing workflows

Output ONLY the test code, ready to run.`;
}

// Framework-Specific Prompt Enhancers

function enhancePromptForFramework(basePrompt, framework) {
  const additions = {
    react: `\nADDITIONAL REACT RULES:
- Use @testing-library/react for component tests
- Test component rendering, user interactions, and state changes
- Use screen queries (getByText, getByRole, etc.)
- Test custom hooks with renderHook
- Mock useEffect, fetch calls, and context providers`,

    vue: `\nADDITIONAL VUE RULES:
- Use @vue/test-utils for component tests
- Test component mounting, props, emitted events
- Use wrapper.find(), wrapper.trigger()
- Test computed properties and watchers
- Mock Vuex store if present`,

    angular: `\nADDITIONAL ANGULAR RULES:
- Use TestBed for component/service setup
- Configure testing modules with proper providers
- Test dependency injection
- Use fixture.detectChanges() after state changes
- Test observables with subscribe/async patterns`,

    svelte: `\nADDITIONAL SVELTE RULES:
- Use @testing-library/svelte
- Test component rendering and reactivity
- Test event dispatching
- Test store subscriptions
- Use cleanup after each test`,

    express: `\nADDITIONAL EXPRESS RULES:
- Use supertest for HTTP endpoint testing
- Test middleware chains
- Test request validation
- Test error handling middleware
- Mock database connections`,

    nestjs: `\nADDITIONAL NESTJS RULES:
- Use @nestjs/testing Test.createTestingModule
- Test controllers, services, guards, and pipes
- Test dependency injection
- Use proper module setup with overrideProvider`,

    "spring-boot": `\nADDITIONAL SPRING BOOT RULES:
- Use @SpringBootTest for integration tests
- Use @MockBean for mocking dependencies
- Use MockMvc for controller tests
- Test @Autowired beans
- Use @Transactional for database test isolation`,

    "ruby-on-rails": `\nADDITIONAL RAILS RULES:
- Use RSpec describe/it blocks
- Use FactoryBot for test data
- Use let/before blocks for setup
- Test ActiveRecord validations and associations
- Use request specs for controller testing`,

    django: `\nADDITIONAL DJANGO RULES:
- Use django.test.TestCase
- Use Client() for view testing
- Test models, views, forms, and serializers
- Use setUp/tearDown methods
- Mock external API calls`,
  };

  return basePrompt + (additions[framework] || "");
}

// Helpers

function getImportPath(filePath, context) {
  // Convert file path to import path based on language
  const noExt = filePath.replace(/\.[^.]+$/, "");

  if (["javascript", "typescript"].includes(context.language)) {
    return `./${noExt}`;
  }
  if (context.language === "java") {
    return filePath.replace(/\//g, ".").replace(".java", "");
  }
  if (context.language === "python") {
    return noExt.replace(/\//g, ".");
  }
  if (context.language === "ruby") {
    return noExt;
  }
  return `./${noExt}`;
}

module.exports = {
  buildSystemPrompt,
  buildUnitTestPrompt,
  buildIntegrationTestPrompt,
  enhancePromptForFramework,
};
