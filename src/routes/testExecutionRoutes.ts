

/**
 * Test Execution Routes
 * Implements Express route handlers for triggering test execution and retrieving test run status
 * Provides endpoints for executing tests and monitoring execution progress
 */

import express, { Router, Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import { TestExecutionEngine } from '../services/testExecutionEngine';
import { ConfigurationService } from '../services/configurationService';
import { CreateTestRunRequest, validateTestRunRequest } from '../models/testRun';

/**
 * Creates and configures Express Router with test execution endpoints
 * Implements test execution trigger and status retrieval with proper validation and error handling
 *
 * @param engine - TestExecutionEngine instance for managing test execution
 * @param configService - ConfigurationService instance for configuration validation
 * @returns Express Router instance with configured routes
 */
export function createTestExecutionRoutes(engine: TestExecutionEngine, configService: ConfigurationService): Router {
  const router = express.Router();

  /**
   * POST /api/tests/execute
   * Triggers test execution with the specified configuration
   * Validates configurationId, verifies configuration exists, creates test run record,
   * and initiates asynchronous test execution
   * Returns HTTP 202 on success, HTTP 400 on validation failure, HTTP 404 if configuration not found
   */
  router.post('/api/tests/execute', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const requestBody: CreateTestRunRequest = req.body;

      // Validate the request
      const validationResult = validateTestRunRequest(requestBody);
      if (!validationResult.valid) {
        return res.status(400).json({
          error: 'Validation failed',
          details: validationResult.errors
        });
      }

      // Verify configuration exists
      const configData = await configService.getConfiguration(requestBody.configurationId);
      if (!configData) {
        return res.status(404).json({
          error: 'Configuration not found',
          configurationId: requestBody.configurationId
        });
      }

      // Generate UUID for test run
      const testRunId = randomUUID();
      const now = new Date();

      // Create test run record in database with status 'pending'
      const db = (engine as any).db;
      await db.query(
        `INSERT INTO test_runs (id, configuration_id, status, created_at)
         VALUES ($1, $2, $3, $4)`,
        [testRunId, requestBody.configurationId, 'pending', now]
      );

      // Trigger asynchronous test execution without awaiting
      engine.executeTest(testRunId, requestBody.configurationId, configData as any).catch((error: Error) => {
        console.error(`Error executing test ${testRunId}:`, error);
      });

      // Return HTTP 202 Accepted with test run ID
      return res.status(202).json({
        testRunId,
        status: 'pending',
        message: 'Test execution initiated'
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /api/tests/:testRunId/status
   * Retrieves the execution status of a test run
   * Returns HTTP 200 with TestRun object including status, errorDetails, resultSummary, and executionDuration
   * Returns HTTP 404 if test run not found
   */
  router.get('/api/tests/:testRunId/status', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { testRunId } = req.params;

      // Query execution status
      const testRun = await engine.getExecutionStatus(testRunId);
      if (!testRun) {
        return res.status(404).json({
          error: 'Test run not found',
          testRunId
        });
      }

      // Return HTTP 200 with test run details
      return res.status(200).json(testRun);
    } catch (error) {
      next(error);
    }
  });

  /**
   * Error handling middleware
   * Catches exceptions from all routes and returns HTTP 500 with error message
   */
  router.use((error: Error, req: Request, res: Response, next: NextFunction) => {
    console.error('Test execution route error:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  });

  return router;
}


