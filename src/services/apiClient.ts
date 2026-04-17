
/**
 * API Client Service
 * Handles HTTP requests to backend endpoints with error handling, request/response formatting, and token management
 */

import { Configuration, CreateConfigurationRequest, UpdateConfigurationRequest } from '../models/configuration';
import { TestRun, CreateTestRunRequest } from '../models/testRun';

/**
 * ApiClient class
 * Provides methods for communicating with backend configuration and test execution endpoints
 * Handles authentication tokens, request headers, and error responses
 */
export class ApiClient {
  private baseUrl: string;

  /**
   * Constructor accepting baseUrl parameter
   * @param baseUrl - Base URL for API endpoints (e.g., 'http://localhost:3000')
   */
  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  /**
   * Retrieves authentication token from localStorage
   * @returns Token string or null if not found
   */
  private getAuthToken(): string | null {
    if (typeof window === 'undefined') {
      return null;
    }
    return localStorage.getItem('authToken');
  }

  /**
   * Builds headers object with Content-Type and Authorization headers
   * @returns Record<string, string> with headers
   */
  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    const token = this.getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  /**
   * Creates a new configuration
   * Sends POST request to /api/configurations with request body
   *
   * @param data - CreateConfigurationRequest object
   * @returns Promise<Configuration> - Created configuration
   * @throws Error with status code and message on failure
   */
  async createConfiguration(data: CreateConfigurationRequest): Promise<Configuration> {
    const response = await fetch(`${this.baseUrl}/api/configurations`, {
      method: 'POST',
      headers: this.buildHeaders(),
      body: JSON.stringify(data)
    });

    if (response.status === 201) {
      return response.json();
    }

    const errorBody = await response.text();
    throw new Error(`HTTP ${response.status}: ${errorBody}`);
  }

  /**
   * Retrieves a configuration by ID
   * Sends GET request to /api/configurations/{configId}
   *
   * @param configId - Configuration ID
   * @returns Promise<Configuration> - Configuration object
   * @throws Error with status code and message on failure
   */
  async getConfiguration(configId: string): Promise<Configuration> {
    const response = await fetch(`${this.baseUrl}/api/configurations/${configId}`, {
      method: 'GET',
      headers: this.buildHeaders()
    });

    if (response.status === 200) {
      return response.json();
    }

    const errorBody = await response.text();
    throw new Error(`HTTP ${response.status}: ${errorBody}`);
  }

  /**
   * Updates an existing configuration
   * Sends PUT request to /api/configurations/{configId} with request body
   *
   * @param configId - Configuration ID
   * @param data - UpdateConfigurationRequest object
   * @returns Promise<Configuration> - Updated configuration
   * @throws Error with status code and message on failure
   */
  async updateConfiguration(configId: string, data: UpdateConfigurationRequest): Promise<Configuration> {
    const response = await fetch(`${this.baseUrl}/api/configurations/${configId}`, {
      method: 'PUT',
      headers: this.buildHeaders(),
      body: JSON.stringify(data)
    });

    if (response.status === 200) {
      return response.json();
    }

    const errorBody = await response.text();
    throw new Error(`HTTP ${response.status}: ${errorBody}`);
  }

  /**
   * Deletes a configuration
   * Sends DELETE request to /api/configurations/{configId}
   *
   * @param configId - Configuration ID
   * @returns Promise<void>
   * @throws Error with status code and message on failure
   */
  async deleteConfiguration(configId: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/configurations/${configId}`, {
      method: 'DELETE',
      headers: this.buildHeaders()
    });

    if (response.status === 204) {
      return;
    }

    const errorBody = await response.text();
    throw new Error(`HTTP ${response.status}: ${errorBody}`);
  }

  /**
   * Lists configurations with optional filtering
   * Sends GET request to /api/configurations with query parameters
   *
   * @param filters - Optional filter object with query parameters
   * @returns Promise<Configuration[]> - Array of configurations
   * @throws Error on failure
   */
  async listConfigurations(filters?: Record<string, unknown>): Promise<Configuration[]> {
    let url = `${this.baseUrl}/api/configurations`;

    if (filters && Object.keys(filters).length > 0) {
      const queryParams = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) {
        if (value !== null && value !== undefined) {
          queryParams.append(key, String(value));
        }
      }
      url += `?${queryParams.toString()}`;
    }

    const response = await fetch(url, {
      method: 'GET',
      headers: this.buildHeaders()
    });

    if (response.status === 200) {
      return response.json();
    }

    const errorBody = await response.text();
    throw new Error(`HTTP ${response.status}: ${errorBody}`);
  }

  /**
   * Executes a test for a given configuration
   * Sends POST request to /api/tests/execute with configurationId
   *
   * @param configurationId - Configuration ID to execute tests for
   * @returns Promise<{ testRunId: string }> - Test run ID
   * @throws Error on failure
   */
  async executeTest(configurationId: string): Promise<{ testRunId: string }> {
    const response = await fetch(`${this.baseUrl}/api/tests/execute`, {
      method: 'POST',
      headers: this.buildHeaders(),
      body: JSON.stringify({ configurationId })
    });

    if (response.status === 202) {
      return response.json();
    }

    const errorBody = await response.text();
    throw new Error(`HTTP ${response.status}: ${errorBody}`);
  }

  /**
   * Lists test runs for a given configuration
   * Sends GET request to /api/tests/runs with configurationId query parameter
   *
   * @param configurationId - Configuration ID to fetch test runs for
   * @returns Promise<TestRun[]> - Array of test runs
   * @throws Error on failure
   */
  async listTestRuns(configurationId: string): Promise<TestRun[]> {
    const url = `${this.baseUrl}/api/tests/runs?configurationId=${encodeURIComponent(configurationId)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: this.buildHeaders()
    });

    if (response.status === 200) {
      return response.json();
    }

    const errorBody = await response.text();
    throw new Error(`HTTP ${response.status}: ${errorBody}`);
  }

  /**
   * Retrieves test run status
   * Sends GET request to /api/tests/{testRunId}/status
   *
   * @param testRunId - Test run ID
   * @returns Promise<TestRun> - Test run object with status and results
   * @throws Error on failure
   */
  async getTestStatus(testRunId: string): Promise<TestRun> {
    const response = await fetch(`${this.baseUrl}/api/tests/${testRunId}/status`, {
      method: 'GET',
      headers: this.buildHeaders()
    });

    if (response.status === 200) {
      return response.json();
    }

    const errorBody = await response.text();
    throw new Error(`HTTP ${response.status}: ${errorBody}`);
  }

  /**
   * Stores authentication token in localStorage
   * @param token - Authentication token string
   */
  setAuthToken(token: string): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('authToken', token);
    }
  }

  /**
   * Removes authentication token from localStorage
   */
  clearAuthToken(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('authToken');
    }
  }
}

