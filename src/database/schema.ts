
/**
 * Database Schema Definitions
 * Defines the structure for test configurations, test runs, logs, and metrics
 */

// Enum types for database constraints
export enum ConfigurationStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive'
}

export enum TestRunStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed'
}

export enum TestLogStatus {
  PASSED = 'passed',
  FAILED = 'failed'
}

// Type definitions for database tables
export interface Configuration {
  id: string; // UUID primary key
  name: string; // Unique identifier for configuration
  description?: string; // Optional description
  parameters: Record<string, unknown>; // JSON object for test parameters
  settings: Record<string, unknown>; // JSON object for configuration settings
  createdAt: Date; // Timestamp when configuration was created
  updatedAt: Date; // Timestamp when configuration was last updated
  status: ConfigurationStatus; // Status: active or inactive
}

export interface TestRun {
  id: string; // UUID primary key
  configurationId: string; // Foreign key to configurations table
  status: TestRunStatus; // Status: pending, running, completed, failed
  startedAt?: Date; // Timestamp when test run started
  completedAt?: Date; // Timestamp when test run completed
  errorDetails?: string; // Error message if test run failed
  resultSummary?: Record<string, unknown>; // JSON object with test results summary
  executionDuration?: number; // Duration in milliseconds
  createdAt: Date; // Timestamp when test run was created
}

export interface TestRunLog {
  id: string; // UUID primary key
  testRunId: string; // Foreign key to testRuns table
  stepName: string; // Name of the test step
  assertion: string; // Assertion that was tested
  status: TestLogStatus; // Status: passed or failed
  errorMessage?: string; // Error message if assertion failed
  stackTrace?: string; // Stack trace for debugging
  timestamp: Date; // Timestamp when log entry was created
}

export interface TestRunMetric {
  id: string; // UUID primary key
  testRunId: string; // Foreign key to testRuns table
  metricName: string; // Name of the metric
  metricValue: number; // Numeric value of the metric
  unit: string; // Unit of measurement (e.g., 'ms', 'count')
  timestamp: Date; // Timestamp when metric was recorded
}

/**
 * SQL Schema Definition
 * This schema can be executed against a PostgreSQL database
 */
export const databaseSchema = `
-- Create ENUM types
CREATE TYPE configuration_status AS ENUM ('active', 'inactive');
CREATE TYPE test_run_status AS ENUM ('pending', 'running', 'completed', 'failed');
CREATE TYPE test_log_status AS ENUM ('passed', 'failed');

-- Create configurations table
CREATE TABLE IF NOT EXISTS configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL UNIQUE,
  description TEXT,
  parameters JSONB NOT NULL DEFAULT '{}',
  settings JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status configuration_status NOT NULL DEFAULT 'active'
);

-- Create testRuns table
CREATE TABLE IF NOT EXISTS test_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  configuration_id UUID NOT NULL REFERENCES configurations(id) ON DELETE CASCADE,
  status test_run_status NOT NULL DEFAULT 'pending',
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  error_details TEXT,
  result_summary JSONB,
  execution_duration INTEGER,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create testRunLogs table
CREATE TABLE IF NOT EXISTS test_run_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_run_id UUID NOT NULL REFERENCES test_runs(id) ON DELETE CASCADE,
  step_name VARCHAR(255) NOT NULL,
  assertion TEXT NOT NULL,
  status test_log_status NOT NULL,
  error_message TEXT,
  stack_trace TEXT,
  timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create testRunMetrics table
CREATE TABLE IF NOT EXISTS test_run_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_run_id UUID NOT NULL REFERENCES test_runs(id) ON DELETE CASCADE,
  metric_name VARCHAR(255) NOT NULL,
  metric_value NUMERIC NOT NULL,
  unit VARCHAR(50) NOT NULL,
  timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for query performance
CREATE INDEX IF NOT EXISTS idx_configurations_name ON configurations(name);
CREATE INDEX IF NOT EXISTS idx_test_runs_configuration_id ON test_runs(configuration_id);
CREATE INDEX IF NOT EXISTS idx_test_runs_status ON test_runs(status);
CREATE INDEX IF NOT EXISTS idx_test_run_logs_test_run_id ON test_run_logs(test_run_id);
CREATE INDEX IF NOT EXISTS idx_test_run_metrics_test_run_id ON test_run_metrics(test_run_id);
`;

