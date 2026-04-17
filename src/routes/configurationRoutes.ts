
/**
 * Configuration Routes
 * Implements Express route handlers for configuration CRUD operations
 * Provides endpoints for creating, retrieving, updating, deleting, and listing configurations
 */

import express, { Router, Request, Response, NextFunction } from 'express';
import { ConfigurationService } from '../services/configurationService';
import { CreateConfigurationRequest, UpdateConfigurationRequest, validateConfiguration } from '../models/configuration';

/**
 * Creates and configures Express Router with configuration endpoints
 * Implements all CRUD operations with proper validation and error handling
 *
 * @param configService - ConfigurationService instance for database operations
 * @returns Express Router instance with configured routes
 */
export function createConfigurationRoutes(configService: ConfigurationService): Router {
  const router = express.Router();

  /**
   * POST /api/configurations
   * Creates a new configuration
   * Validates request body and returns HTTP 201 on success or HTTP 400 on validation failure
   */
  router.post('/api/configurations', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const requestBody: CreateConfigurationRequest = req.body;

      // Validate the request
      const validationResult = validateConfiguration(requestBody);
      if (!validationResult.valid) {
        return res.status(400).json({
          error: 'Validation failed',
          details: validationResult.errors
        });
      }

      // Create configuration
      const configuration = await configService.createConfiguration(requestBody);
      return res.status(201).json(configuration);
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /api/configurations/:configId
   * Retrieves a configuration by ID
   * Returns HTTP 200 on success or HTTP 404 if not found
   */
  router.get('/api/configurations/:configId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { configId } = req.params;

      // Retrieve configuration
      const configuration = await configService.getConfiguration(configId);
      if (!configuration) {
        return res.status(404).json({
          error: 'Configuration not found',
          configId
        });
      }

      return res.status(200).json(configuration);
    } catch (error) {
      next(error);
    }
  });

  /**
   * PUT /api/configurations/:configId
   * Updates an existing configuration
   * Returns HTTP 200 on success or HTTP 404 if not found
   */
  router.put('/api/configurations/:configId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { configId } = req.params;
      const requestBody: UpdateConfigurationRequest = req.body;

      // Update configuration
      const updatedConfiguration = await configService.updateConfiguration(configId, requestBody);
      if (!updatedConfiguration) {
        return res.status(404).json({
          error: 'Configuration not found',
          configId
        });
      }

      return res.status(200).json(updatedConfiguration);
    } catch (error) {
      next(error);
    }
  });

  /**
   * DELETE /api/configurations/:configId
   * Deletes a configuration
   * Returns HTTP 204 on success, HTTP 404 if not found, or HTTP 409 if associated test runs exist
   */
  router.delete('/api/configurations/:configId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { configId } = req.params;

      // Attempt to delete configuration
      const deleted = await configService.deleteConfiguration(configId);
      if (!deleted) {
        return res.status(404).json({
          error: 'Configuration not found',
          configId
        });
      }

      return res.status(204).send();
    } catch (error: any) {
      // Check if error is due to associated test runs
      if (error.message && error.message.includes('associated test run')) {
        return res.status(409).json({
          error: 'Conflict: Cannot delete configuration with associated test runs',
          details: error.message
        });
      }
      next(error);
    }
  });

  /**
   * GET /api/configurations
   * Lists configurations with optional filtering
   * Supports query parameters: name, status, createdAfter, createdBefore
   * Returns HTTP 200 with array of configurations
   */
  router.get('/api/configurations', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, status, createdAfter, createdBefore } = req.query;

      // Build filters object
      const filters: any = {};
      if (name && typeof name === 'string') {
        filters.name = name;
      }
      if (status && typeof status === 'string') {
        filters.status = status;
      }
      if (createdAfter && typeof createdAfter === 'string') {
        filters.createdAfter = new Date(createdAfter);
      }
      if (createdBefore && typeof createdBefore === 'string') {
        filters.createdBefore = new Date(createdBefore);
      }

      // List configurations
      const configurations = await configService.listConfigurations(filters);
      return res.status(200).json(configurations);
    } catch (error) {
      next(error);
    }
  });

  /**
   * Error handling middleware
   * Catches exceptions from all routes and returns HTTP 500 with error message
   */
  router.use((error: Error, req: Request, res: Response, next: NextFunction) => {
    console.error('Configuration route error:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  });

  return router;
}

