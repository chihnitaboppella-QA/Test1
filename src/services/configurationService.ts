
/**
 * Configuration Service
 * Handles CRUD operations for test configurations with validation and database persistence
 */

import { randomUUID } from 'crypto';
import { Configuration, CreateConfigurationRequest, UpdateConfigurationRequest, validateConfiguration } from '../models/configuration';

/**
 * ConfigurationService class
 * Manages configuration lifecycle including creation, retrieval, updates, and deletion
 */
export class ConfigurationService {
  /**
   * Constructor accepting database connection parameter
   * @param db - Database connection object with query method
   */
  constructor(private db: any) {}

  /**
   * Creates a new configuration with validation and database persistence
   * Validates request, generates UUID, sets timestamps, and inserts into database
   *
   * @param request - CreateConfigurationRequest object with configuration details
   * @returns Promise<Configuration> - Created configuration object
   * @throws Error if validation fails
   */
  async createConfiguration(request: CreateConfigurationRequest): Promise<Configuration> {
    // Validate the request
    const validationResult = validateConfiguration(request);
    if (!validationResult.valid) {
      throw new Error(`Validation failed: ${validationResult.errors.join(', ')}`);
    }

    // Generate UUID and timestamps
    const id = randomUUID();
    const now = new Date();

    // Create configuration object
    const configuration: Configuration = {
      id,
      name: request.name,
      description: request.description,
      parameters: request.parameters,
      settings: request.settings,
      status: 'active',
      createdAt: now,
      updatedAt: now
    };

    // Insert into database
    await this.db.query(
      `INSERT INTO configurations (id, name, description, parameters, settings, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        configuration.id,
        configuration.name,
        configuration.description || null,
        JSON.stringify(configuration.parameters),
        JSON.stringify(configuration.settings),
        configuration.status,
        configuration.createdAt,
        configuration.updatedAt
      ]
    );

    return configuration;
  }

  /**
   * Retrieves a configuration by ID from the database
   *
   * @param configId - UUID of the configuration to retrieve
   * @returns Promise<Configuration | null> - Configuration object or null if not found
   */
  async getConfiguration(configId: string): Promise<Configuration | null> {
    const result = await this.db.query(
      `SELECT id, name, description, parameters, settings, status, created_at as "createdAt", updated_at as "updatedAt"
       FROM configurations WHERE id = $1`,
      [configId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      parameters: typeof row.parameters === 'string' ? JSON.parse(row.parameters) : row.parameters,
      settings: typeof row.settings === 'string' ? JSON.parse(row.settings) : row.settings,
      status: row.status as 'active' | 'inactive',
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt)
    };
  }

  /**
   * Updates an existing configuration with validation
   * Only updates provided fields and sets updatedAt timestamp
   *
   * @param configId - UUID of the configuration to update
   * @param request - UpdateConfigurationRequest with fields to update
   * @returns Promise<Configuration | null> - Updated configuration or null if not found
   * @throws Error if validation fails
   */
  async updateConfiguration(configId: string, request: UpdateConfigurationRequest): Promise<Configuration | null> {
    // Retrieve existing configuration
    const existing = await this.getConfiguration(configId);
    if (!existing) {
      return null;
    }

    // Prepare update fields
    const updateFields: string[] = [];
    const updateValues: any[] = [];
    let paramIndex = 1;

    if (request.name !== undefined) {
      updateFields.push(`name = $${paramIndex}`);
      updateValues.push(request.name);
      paramIndex++;
    }

    if (request.description !== undefined) {
      updateFields.push(`description = $${paramIndex}`);
      updateValues.push(request.description || null);
      paramIndex++;
    }

    if (request.parameters !== undefined) {
      updateFields.push(`parameters = $${paramIndex}`);
      updateValues.push(JSON.stringify(request.parameters));
      paramIndex++;
    }

    if (request.settings !== undefined) {
      updateFields.push(`settings = $${paramIndex}`);
      updateValues.push(JSON.stringify(request.settings));
      paramIndex++;
    }

    if (request.status !== undefined) {
      updateFields.push(`status = $${paramIndex}`);
      updateValues.push(request.status);
      paramIndex++;
    }

    // Always update the updatedAt timestamp
    updateFields.push(`updated_at = $${paramIndex}`);
    updateValues.push(new Date());
    paramIndex++;

    // Add configId as the last parameter
    updateValues.push(configId);

    // Execute update
    await this.db.query(
      `UPDATE configurations SET ${updateFields.join(', ')} WHERE id = $${paramIndex}`,
      updateValues
    );

    // Retrieve and return updated configuration
    return this.getConfiguration(configId);
  }

  /**
   * Deletes a configuration from the database
   * Checks for associated test runs before deletion
   *
   * @param configId - UUID of the configuration to delete
   * @returns Promise<boolean> - True if deletion was successful
   * @throws Error if associated test runs exist
   */
  async deleteConfiguration(configId: string): Promise<boolean> {
    // Check for associated test runs
    const testRunsResult = await this.db.query(
      `SELECT COUNT(*) as count FROM test_runs WHERE configuration_id = $1`,
      [configId]
    );

    const testRunCount = parseInt(testRunsResult.rows[0].count, 10);
    if (testRunCount > 0) {
      throw new Error(`Cannot delete configuration with ${testRunCount} associated test run(s)`);
    }

    // Delete the configuration
    const result = await this.db.query(
      `DELETE FROM configurations WHERE id = $1`,
      [configId]
    );

    return result.rowCount > 0;
  }

  /**
   * Lists configurations with optional filtering
   * Supports filtering by name (case-insensitive substring), status, and creation date range
   *
   * @param filters - Optional filter object with name, status, createdAfter, createdBefore
   * @returns Promise<Configuration[]> - Array of configurations matching filters
   */
  async listConfigurations(filters?: {
    name?: string;
    status?: string;
    createdAfter?: Date;
    createdBefore?: Date;
  }): Promise<Configuration[]> {
    let query = `SELECT id, name, description, parameters, settings, status, created_at as "createdAt", updated_at as "updatedAt"
                 FROM configurations WHERE 1=1`;
    const values: any[] = [];
    let paramIndex = 1;

    // Apply name filter (case-insensitive substring match)
    if (filters?.name) {
      query += ` AND LOWER(name) LIKE LOWER($${paramIndex})`;
      values.push(`%${filters.name}%`);
      paramIndex++;
    }

    // Apply status filter (exact match)
    if (filters?.status) {
      query += ` AND status = $${paramIndex}`;
      values.push(filters.status);
      paramIndex++;
    }

    // Apply createdAfter filter
    if (filters?.createdAfter) {
      query += ` AND created_at >= $${paramIndex}`;
      values.push(filters.createdAfter);
      paramIndex++;
    }

    // Apply createdBefore filter
    if (filters?.createdBefore) {
      query += ` AND created_at <= $${paramIndex}`;
      values.push(filters.createdBefore);
      paramIndex++;
    }

    // Add ordering
    query += ` ORDER BY created_at DESC`;

    const result = await this.db.query(query, values);

    // Transform database rows to Configuration objects
    return result.rows.map(row => ({
      id: row.id,
      name: row.name,
      description: row.description,
      parameters: typeof row.parameters === 'string' ? JSON.parse(row.parameters) : row.parameters,
      settings: typeof row.settings === 'string' ? JSON.parse(row.settings) : row.settings,
      status: row.status as 'active' | 'inactive',
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt)
    }));
  }
}

