
/**
 * Configuration Data Models
 * Defines TypeScript interfaces and validation logic for test configuration objects
 */

/**
 * Configuration interface representing a test configuration object
 * Contains test parameters, settings, and metadata
 */
export interface Configuration {
  id: string; // UUID
  name: string;
  description?: string;
  parameters: Record<string, unknown>;
  settings: Record<string, unknown>;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

/**
 * CreateConfigurationRequest interface for creating new configurations
 * Used when submitting configuration creation requests
 */
export interface CreateConfigurationRequest {
  name: string;
  description?: string;
  parameters: Record<string, unknown>;
  settings: Record<string, unknown>;
}

/**
 * UpdateConfigurationRequest interface for updating existing configurations
 * All fields are optional to allow partial updates
 */
export interface UpdateConfigurationRequest {
  name?: string;
  description?: string;
  parameters?: Record<string, unknown>;
  settings?: Record<string, unknown>;
  status?: 'active' | 'inactive';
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
 * Validates a CreateConfigurationRequest object
 * Checks that required fields are present and have correct types
 *
 * @param config - The configuration request to validate
 * @returns ValidationResult with valid boolean and errors array
 */
export function validateConfiguration(config: CreateConfigurationRequest): ValidationResult {
  const errors: string[] = [];

  // Validate name field
  if (!config.name || typeof config.name !== 'string' || config.name.trim() === '') {
    errors.push('Name is required and must be a non-empty string');
  }

  // Validate parameters field
  if (typeof config.parameters !== 'object' || config.parameters === null || Array.isArray(config.parameters)) {
    errors.push('Parameters must be an object');
  }

  // Validate settings field
  if (typeof config.settings !== 'object' || config.settings === null || Array.isArray(config.settings)) {
    errors.push('Settings must be an object');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

