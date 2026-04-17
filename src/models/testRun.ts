

/**
 * Test Run Data Models
 * Defines TypeScript interfaces and validation logic for test run objects
 */

/**
 * TestRun interface representing a test run record
 * Contains execution status, results, logs, and performance metrics
 */
export interface TestRun {
  id: string; // UUID
  configurationId: string; // UUID reference to configuration
  status: 'pending' | 'running' | 'completed' | 'failed';
  startedAt?: Date;
  completedAt?: Date;
  errorDetails?: string;
  resultSummary?: Record<string, unknown>;
  executionDuration?: number; // milliseconds
  createdAt: Date;
}

/**
 * TestRunLog interface representing individual test step results
 * Tracks assertions, errors, and stack traces for debugging
 */
export interface TestRunLog {
  id: string; // UUID
  testRunId: string; // UUID reference to test run
  stepName: string;
  assertion: string;
  status: 'passed' | 'failed';
  errorMessage?: string;
  stackTrace?: string;
  timestamp: Date;
}

/**
 * TestRunMetric interface representing performance metrics
 * Stores quantitative measurements from test execution
 */
export interface TestRunMetric {
  id: string; // UUID
  testRunId: string; // UUID reference to test run
  metricName: string;
  metricValue: number;
  unit: string;
  timestamp: Date;
}

/**
 * CreateTestRunRequest interface for creating new test runs
 * Used when submitting test run creation requests
 */
export interface CreateTestRunRequest {
  configurationId: string;
}

/**
 * Validation result interface
 * Contains validation status and error messages if validation fails
 */
interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates a CreateTestRunRequest object
 * Checks that configurationId is a non-empty string
 *
 * @param request - The test run request to validate
 * @returns ValidationResult with valid boolean and errors array
 */
export function validateTestRunRequest(request: CreateTestRunRequest): ValidationResult {
  const errors: string[] = [];

  // Validate configurationId field
  if (!request.configurationId || typeof request.configurationId !== 'string' || request.configurationId.trim() === '') {
    errors.push('ConfigurationId is required and must be a non-empty string');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

