
/**
 * Test Worker Process
 * Isolated child process that executes tests and communicates results back to parent
 */

import { parentPort } from 'worker_threads';

/**
 * Message handler for receiving test execution requests from parent process
 * Executes tests and sends results back via IPC
 */
if (process.send) {
  process.on('message', async (message: any) => {
    try {
      const { testRunId, configData, playwrightConfig, cucumberConfig } = message;

      // Determine which test framework to use based on configData
      let result: Record<string, unknown>;

      if (configData.testFramework === 'playwright' || configData.testSteps) {
        // Execute Playwright test
        result = await executePlaywrightTest(configData, playwrightConfig);
      } else if (configData.testFramework === 'cucumber' || configData.featureFiles) {
        // Execute Cucumber test
        result = await executeCucumberTest(configData, cucumberConfig);
      } else {
        throw new Error('No valid test framework specified in configData');
      }

      // Send completion message to parent process
      process.send!({
        type: 'completion',
        testRunId,
        result
      });
    } catch (error) {
      // Send failure message to parent process
      process.send!({
        type: 'failure',
        testRunId: message.testRunId,
        error: (error as Error).message
      });
    }
  });
}

/**
 * Executes Playwright test steps
 * @param configData - Configuration data containing test parameters
 * @param playwrightConfig - Playwright configuration
 * @returns Result object with test execution results
 */
async function executePlaywrightTest(
  configData: Record<string, unknown>,
  playwrightConfig: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const executionLogs: string[] = [];
  let passedCount = 0;
  let failedCount = 0;

  try {
    // Import Playwright dynamically
    const { chromium } = await import('@playwright/test');

    // Initialize browser
    const browser = await chromium.launch(playwrightConfig as any);
    const page = await browser.newPage();

    executionLogs.push('Browser initialized successfully');

    // Extract test steps
    const testSteps = (configData.testSteps as any[]) || [];

    // Execute each test step
    for (const step of testSteps) {
      try {
        const { action, target, value, assertion } = step;

        // Execute action
        if (action === 'navigate') {
          await page.goto(target as string);
          executionLogs.push(`Navigated to ${target}`);
        } else if (action === 'click') {
          await page.click(target as string);
          executionLogs.push(`Clicked element: ${target}`);
        } else if (action === 'fill') {
          await page.fill(target as string, value as string);
          executionLogs.push(`Filled element ${target} with value`);
        } else if (action === 'screenshot') {
          await page.screenshot({ path: target as string });
          executionLogs.push(`Screenshot saved to ${target}`);
        }

        // Execute assertion if provided
        if (assertion) {
          const { type, selector, expectedValue } = assertion;
          let assertionPassed = false;

          if (type === 'visible') {
            assertionPassed = await page.isVisible(selector as string);
          } else if (type === 'text') {
            const text = await page.textContent(selector as string);
            assertionPassed = text === expectedValue;
          } else if (type === 'value') {
            const value = await page.inputValue(selector as string);
            assertionPassed = value === expectedValue;
          }

          if (assertionPassed) {
            passedCount++;
            executionLogs.push(`Assertion passed: ${type} on ${selector}`);
          } else {
            failedCount++;
            executionLogs.push(`Assertion failed: ${type} on ${selector}`);
          }
        } else {
          passedCount++;
        }
      } catch (stepError) {
        failedCount++;
        executionLogs.push(`Step failed: ${(stepError as Error).message}`);
      }
    }

    // Close browser
    await page.close();
    await browser.close();
    executionLogs.push('Browser closed successfully');

    return {
      passedCount,
      failedCount,
      executionLogs,
      totalSteps: testSteps.length
    };
  } catch (error) {
    executionLogs.push(`Playwright execution error: ${(error as Error).message}`);
    return {
      passedCount,
      failedCount,
      executionLogs,
      error: (error as Error).message
    };
  }
}

/**
 * Executes Cucumber test scenarios
 * @param configData - Configuration data containing feature files
 * @param cucumberConfig - Cucumber configuration
 * @returns Result object with test execution results
 */
async function executeCucumberTest(
  configData: Record<string, unknown>,
  cucumberConfig: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const executionLogs: string[] = [];
  let passedScenarios = 0;
  let failedScenarios = 0;

  try {
    // Import Cucumber dynamically
    const { Cli, IConfiguration } = await import('@cucumber/cucumber');

    // Extract feature files
    const featureFiles = (configData.featureFiles as string[]) || [];
    const stepDefinitions = (configData.stepDefinitions as string[]) || [];

    executionLogs.push(`Loading ${featureFiles.length} feature files`);
    executionLogs.push(`Loading ${stepDefinitions.length} step definition files`);

    // Prepare Cucumber configuration
    const config: IConfiguration = {
      ...cucumberConfig,
      features: featureFiles,
      require: stepDefinitions,
      format: ['progress']
    } as any;

    // Initialize and run Cucumber
    const cli = new Cli(config);
    const result = await cli.run();

    // Parse result
    if (result === 0) {
      passedScenarios = featureFiles.length;
      executionLogs.push('All Cucumber scenarios executed successfully');
    } else {
      failedScenarios = featureFiles.length;
      executionLogs.push(`Cucumber execution failed with exit code: ${result}`);
    }

    return {
      passedScenarios,
      failedScenarios,
      executionLogs,
      totalScenarios: featureFiles.length,
      exitCode: result
    };
  } catch (error) {
    executionLogs.push(`Cucumber execution error: ${(error as Error).message}`);
    return {
      passedScenarios,
      failedScenarios,
      executionLogs,
      error: (error as Error).message
    };
  }
}

