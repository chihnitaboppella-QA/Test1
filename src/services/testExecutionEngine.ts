
/**
 * Test Execution Engine Service
 * Manages test execution lifecycle with process isolation, timeout enforcement,
 * and integration with Playwright and Cucumber libraries
 */

import { EventEmitter } from 'events';
import { fork, ChildProcess } from 'child_process';
import { TestRun } from '../models/testRun';

/**
 * Configuration object for TestExecutionEngine
 * Defines timeout, Playwright, and Cucumber settings
 */
interface ExecutionEngineConfig {
  timeoutMs?: number; // Default timeout in milliseconds (default: 30000)
  playwrightConfig?: Record<string, unknown>; // Playwright configuration
  cucumberConfig?: Record<string, unknown>; // Cucumber configuration
}

/**
 * TestExecutionEngine class
 * Extends EventEmitter to emit execution lifecycle events
 * Manages test execution with process isolation and timeout enforcement
 */
export class TestExecutionEngine extends EventEmitter {
  private db: any;
  private config: ExecutionEngineConfig;
  private childProcesses: Map<string, ChildProcess> = new Map();
  private timeoutHandles: Map<string, NodeJS.Timeout> = new Map();

  /**
   * Constructor accepting database connection and configuration
   * @param db - Database connection object with query method
   * @param config - ExecutionEngineConfig with timeoutMs, playwrightConfig, and cucumberConfig
   */
  constructor(db: any, config: ExecutionEngineConfig = {}) {
    super();
    this.db = db;
    this.config = {
      timeoutMs: config.timeoutMs || 30000,
      playwrightConfig: config.playwrightConfig || {},
      cucumberConfig: config.cucumberConfig || {}
    };
  }

  /**
   * Executes a test with process isolation and timeout enforcement
   * Updates test run status to 'running', spawns child process, and starts timeout timer
   *
   * @param testRunId - UUID of the test run
   * @param configurationId - UUID of the configuration
   * @param configData - Configuration data containing test parameters
   * @returns Promise<void>
   */
  async executeTest(testRunId: string, configurationId: string, configData: Record<string, unknown>): Promise<void> {
    try {
      // Update test run status to 'running' and set startedAt timestamp
      const now = new Date();
      await this.db.query(
        `UPDATE test_runs SET status = $1, started_at = $2 WHERE id = $3`,
        ['running', now, testRunId]
      );

      // Spawn child process with isolated Node.js environment
      const childProcess = fork('./src/services/testWorker.ts', [], {
        stdio: 'pipe',
        env: { ...process.env }
      });

      // Store child process reference for later termination if needed
      this.childProcesses.set(testRunId, childProcess);

      // Send test data to child process
      childProcess.send({
        testRunId,
        configData,
        playwrightConfig: this.config.playwrightConfig,
        cucumberConfig: this.config.cucumberConfig
      });

      // Handle child process messages
      childProcess.on('message', async (message: any) => {
        if (message.type === 'completion') {
          await this.handleTestCompletion(testRunId, message.result);
        } else if (message.type === 'failure') {
          await this.handleTestFailure(testRunId, new Error(message.error));
        }
      });

      // Handle child process errors
      childProcess.on('error', async (error: Error) => {
        await this.handleTestFailure(testRunId, error);
      });

      // Start timeout timer
      const timeoutHandle = setTimeout(async () => {
        await this.handleTestTimeout(testRunId);
      }, this.config.timeoutMs);

      // Store timeout handle for cleanup
      this.timeoutHandles.set(testRunId, timeoutHandle);

      // Emit execution-started event
      this.emit('execution-started', testRunId);
    } catch (error) {
      // Handle any errors during test execution setup
      await this.handleTestFailure(testRunId, error instanceof Error ? error : new Error(String(error)));
    }
  }

  /**
   * Handles successful test completion
   * Updates test run status to 'completed', calculates execution duration, and stores results
   *
   * @param testRunId - UUID of the test run
   * @param result - Result object containing test execution results
   * @returns Promise<void>
   */
  async handleTestCompletion(testRunId: string, result: Record<string, unknown>): Promise<void> {
    try {
      // Clear timeout handle if exists
      const timeoutHandle = this.timeoutHandles.get(testRunId);
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
        this.timeoutHandles.delete(testRunId);
      }

      // Remove child process reference
      const childProcess = this.childProcesses.get(testRunId);
      if (childProcess) {
        childProcess.kill();
        this.childProcesses.delete(testRunId);
      }

      // Get the test run to retrieve startedAt timestamp
      const testRunResult = await this.db.query(
        `SELECT started_at as "startedAt" FROM test_runs WHERE id = $1`,
        [testRunId]
      );

      if (testRunResult.rows.length === 0) {
        throw new Error(`Test run ${testRunId} not found`);
      }

      const startedAt = new Date(testRunResult.rows[0].startedAt);
      const completedAt = new Date();
      const executionDuration = completedAt.getTime() - startedAt.getTime();

      // Update test run with completion details
      await this.db.query(
        `UPDATE test_runs SET status = $1, completed_at = $2, result_summary = $3, execution_duration = $4 WHERE id = $5`,
        ['completed', completedAt, JSON.stringify(result), executionDuration, testRunId]
      );

      // Emit execution-completed event
      this.emit('execution-completed', testRunId, result);
    } catch (error) {
      // Log error but don't throw to prevent cascading failures
      console.error(`Error handling test completion for ${testRunId}:`, error);
      this.emit('execution-error', testRunId, error);
    }
  }

  /**
   * Handles test execution timeout
   * Terminates child process and updates test run status to 'failed'
   *
   * @param testRunId - UUID of the test run
   * @returns Promise<void>
   */
  async handleTestTimeout(testRunId: string): Promise<void> {
    try {
      // Terminate child process
      const childProcess = this.childProcesses.get(testRunId);
      if (childProcess) {
        childProcess.kill('SIGTERM');
        this.childProcesses.delete(testRunId);
      }

      // Remove timeout handle
      const timeoutHandle = this.timeoutHandles.get(testRunId);
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
        this.timeoutHandles.delete(testRunId);
      }

      const completedAt = new Date();
      const errorDetails = 'Test execution exceeded timeout threshold';

      // Update test run with timeout failure
      await this.db.query(
        `UPDATE test_runs SET status = $1, error_details = $2, completed_at = $3 WHERE id = $4`,
        ['failed', errorDetails, completedAt, testRunId]
      );

      // Emit execution-timeout event
      this.emit('execution-timeout', testRunId);
    } catch (error) {
      // Log error but don't throw to prevent cascading failures
      console.error(`Error handling test timeout for ${testRunId}:`, error);
      this.emit('execution-error', testRunId, error);
    }
  }

  /**
   * Handles test execution failure
   * Updates test run status to 'failed' with error details and stack trace
   *
   * @param testRunId - UUID of the test run
   * @param error - Error object containing error message and stack trace
   * @returns Promise<void>
   */
  async handleTestFailure(testRunId: string, error: Error): Promise<void> {
    try {
      // Clear timeout handle if exists
      const timeoutHandle = this.timeoutHandles.get(testRunId);
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
        this.timeoutHandles.delete(testRunId);
      }

      // Terminate child process if exists
      const childProcess = this.childProcesses.get(testRunId);
      if (childProcess) {
        childProcess.kill('SIGTERM');
        this.childProcesses.delete(testRunId);
      }

      const completedAt = new Date();
      const errorDetails = `${error.message}\n${error.stack || ''}`;

      // Update test run with failure details
      await this.db.query(
        `UPDATE test_runs SET status = $1, error_details = $2, completed_at = $3 WHERE id = $4`,
        ['failed', errorDetails, completedAt, testRunId]
      );

      // Emit execution-failed event
      this.emit('execution-failed', testRunId, error);
    } catch (dbError) {
      // Log error but don't throw to prevent cascading failures
      console.error(`Error handling test failure for ${testRunId}:`, dbError);
      this.emit('execution-error', testRunId, dbError);
    }
  }

  /**
   * Executes Playwright test steps
   * Initializes browser, creates page, executes test steps, and captures results
   *
   * @param configData - Configuration data containing test parameters and steps
   * @returns Promise<Record<string, unknown>> - Result object with passed/failed counts and logs
   */
  private async executePlaywrightTest(configData: Record<string, unknown>): Promise<Record<string, unknown>> {
    const executionLogs: string[] = [];
    let passedCount = 0;
    let failedCount = 0;

    try {
      // Import Playwright dynamically to avoid hard dependency
      const { chromium } = await import('@playwright/test');

      // Initialize Playwright browser with configuration
      const browser = await chromium.launch(this.config.playwrightConfig as any);
      const page = await browser.newPage();

      executionLogs.push('Browser initialized successfully');

      // Extract test steps from configData
      const testSteps = (configData.testSteps as any[]) || [];

      // Execute each test step
      for (const step of testSteps) {
        try {
          const { action, target, value, assertion } = step;

          // Execute action based on step type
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
   * Initializes Cucumber, loads feature files and step definitions, executes scenarios
   *
   * @param configData - Configuration data containing feature files and step definitions
   * @returns Promise<Record<string, unknown>> - Result object with scenario counts and logs
   */
  private async executeCucumberTest(configData: Record<string, unknown>): Promise<Record<string, unknown>> {
    const executionLogs: string[] = [];
    let passedScenarios = 0;
    let failedScenarios = 0;

    try {
      // Import Cucumber dynamically to avoid hard dependency
      const { Cli, IConfiguration } = await import('@cucumber/cucumber');

      // Extract feature files and step definitions from configData
      const featureFiles = (configData.featureFiles as string[]) || [];
      const stepDefinitions = (configData.stepDefinitions as string[]) || [];

      executionLogs.push(`Loading ${featureFiles.length} feature files`);
      executionLogs.push(`Loading ${stepDefinitions.length} step definition files`);

      // Prepare Cucumber configuration
      const cucumberConfig: IConfiguration = {
        ...this.config.cucumberConfig,
        features: featureFiles,
        require: stepDefinitions,
        format: ['progress']
      } as any;

      // Initialize Cucumber CLI
      const cli = new Cli(cucumberConfig);

      // Execute Cucumber tests
      const result = await cli.run();

      // Parse Cucumber result
      // Note: Cucumber returns exit code (0 for success, non-zero for failure)
      if (result === 0) {
        passedScenarios = featureFiles.length; // Simplified: assume all scenarios passed
        executionLogs.push('All Cucumber scenarios executed successfully');
      } else {
        failedScenarios = featureFiles.length; // Simplified: assume all scenarios failed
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

  /**
   * Retrieves the execution status of a test run
   * Queries the testRuns table by testRunId and returns TestRun object
   *
   * @param testRunId - UUID of the test run
   * @returns Promise<TestRun | null> - TestRun object or null if not found
   */
  async getExecutionStatus(testRunId: string): Promise<TestRun | null> {
    try {
      const result = await this.db.query(
        `SELECT id, configuration_id as "configurationId", status, started_at as "startedAt",
                completed_at as "completedAt", error_details as "errorDetails",
                result_summary as "resultSummary", execution_duration as "executionDuration",
                created_at as "createdAt"
         FROM test_runs WHERE id = $1`,
        [testRunId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      return {
        id: row.id,
        configurationId: row.configurationId,
        status: row.status as 'pending' | 'running' | 'completed' | 'failed',
        startedAt: row.startedAt ? new Date(row.startedAt) : undefined,
        completedAt: row.completedAt ? new Date(row.completedAt) : undefined,
        errorDetails: row.errorDetails,
        resultSummary: typeof row.resultSummary === 'string' ? JSON.parse(row.resultSummary) : row.resultSummary,
        executionDuration: row.executionDuration,
        createdAt: new Date(row.createdAt)
      };
    } catch (error) {
      console.error(`Error retrieving execution status for ${testRunId}:`, error);
      return null;
    }
  }
}

