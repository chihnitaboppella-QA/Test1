

/**
 * Logging Service
 * Generates structured JSON logs and sends them to Splunk with graceful failure handling and local buffering
 */

import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import { EventEmitter } from 'events';

/**
 * Interface representing a structured log entry
 * Contains request/response metadata and optional error details
 */
export interface StructuredLog {
  timestamp: string; // ISO 8601 format
  requestId: string;
  userId?: string;
  endpoint: string;
  method: string;
  statusCode: number;
  responseTime: number; // milliseconds
  errorDetails?: string;
  context?: Record<string, unknown>;
}

/**
 * Configuration object for LoggingService
 * Defines Splunk endpoint, authentication token, and buffer settings
 */
interface LoggingServiceConfig {
  splunkEndpoint: string;
  splunkToken: string;
  bufferDir?: string; // Default: '.ecg/logs'
  retryIntervalMs?: number; // Default: 5000
  maxBufferSize?: number; // Default: 1000
}

/**
 * LoggingService class
 * Extends EventEmitter to emit logging lifecycle events
 * Manages structured log generation, Splunk transmission, and local buffering on failure
 */
export class LoggingService extends EventEmitter {
  private splunkEndpoint: string;
  private splunkToken: string;
  private bufferDir: string;
  private retryIntervalMs: number;
  private maxBufferSize: number;
  private flushIntervalHandle: NodeJS.Timeout | null = null;

  /**
   * Constructor accepting configuration object
   * @param config - LoggingServiceConfig with splunkEndpoint, splunkToken, bufferDir, retryIntervalMs, and maxBufferSize
   */
  constructor(config: LoggingServiceConfig) {
    super();
    this.splunkEndpoint = config.splunkEndpoint;
    this.splunkToken = config.splunkToken;
    this.bufferDir = config.bufferDir || '.ecg/logs';
    this.retryIntervalMs = config.retryIntervalMs || 5000;
    this.maxBufferSize = config.maxBufferSize || 1000;
  }

  /**
   * Sends a structured log to Splunk
   * On success, emits 'log-sent' event
   * On failure, buffers log locally and emits 'log-buffered' event
   *
   * @param logData - StructuredLog object containing log details
   * @returns Promise<void>
   */
  async log(logData: StructuredLog): Promise<void> {
    try {
      // Send POST request to Splunk endpoint
      await axios.post(this.splunkEndpoint, logData, {
        headers: {
          'Authorization': `Splunk ${this.splunkToken}`,
          'Content-Type': 'application/json'
        }
      });

      // Emit success event
      this.emit('log-sent', logData);
    } catch (error) {
      // Buffer log locally on failure
      await this.bufferLogLocally(logData);
      // Emit buffered event
      this.emit('log-buffered', logData);
    }
  }

  /**
   * Buffers a log entry locally to file system
   * Creates buffer directory if it doesn't exist
   * Generates unique filename with timestamp and random suffix
   *
   * @param logData - StructuredLog object to buffer
   * @returns Promise<void>
   * @throws Error if file write operation fails
   */
  private async bufferLogLocally(logData: StructuredLog): Promise<void> {
    try {
      // Create buffer directory if it doesn't exist
      if (!fs.existsSync(this.bufferDir)) {
        fs.mkdirSync(this.bufferDir, { recursive: true });
      }

      // Generate unique filename with timestamp and random suffix
      const filename = `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}.json`;
      const filepath = path.join(this.bufferDir, filename);

      // Write log data as JSON to file
      fs.writeFileSync(filepath, JSON.stringify(logData, null, 2));
    } catch (error) {
      // Re-throw error if buffering fails
      throw new Error(`Failed to buffer log locally: ${(error as Error).message}`);
    }
  }

  /**
   * Flushes all buffered logs by attempting to send them to Splunk
   * Deletes successfully sent files from buffer directory
   * Leaves failed files for retry on next flush
   *
   * @returns Promise<void>
   */
  async flushBuffer(): Promise<void> {
    try {
      // Check if buffer directory exists
      if (!fs.existsSync(this.bufferDir)) {
        return;
      }

      // Read all files from buffer directory
      const files = fs.readdirSync(this.bufferDir);

      // Process each buffered log file
      for (const file of files) {
        const filepath = path.join(this.bufferDir, file);

        try {
          // Read log data from file
          const logContent = fs.readFileSync(filepath, 'utf-8');
          const logData: StructuredLog = JSON.parse(logContent);

          // Attempt to send log to Splunk
          await axios.post(this.splunkEndpoint, logData, {
            headers: {
              'Authorization': `Splunk ${this.splunkToken}`,
              'Content-Type': 'application/json'
            }
          });

          // Delete file on successful send
          fs.unlinkSync(filepath);
        } catch (error) {
          // Leave file for retry on failure
          // Continue processing other files
        }
      }
    } catch (error) {
      // Log flush error but don't throw to prevent breaking the interval
    }
  }

  /**
   * Starts periodic flushing of buffered logs
   * Sets interval using retryIntervalMs configuration
   * Emits 'flush-started' event when interval is set
   *
   * @returns void
   */
  startPeriodicFlush(): void {
    // Set interval to periodically flush buffer
    this.flushIntervalHandle = setInterval(() => {
      this.flushBuffer().catch((error) => {
        // Handle any errors from flushBuffer
      });
    }, this.retryIntervalMs);

    // Emit flush started event
    this.emit('flush-started');
  }

  /**
   * Stops periodic flushing of buffered logs
   * Clears the interval handle
   * Emits 'flush-stopped' event when interval is cleared
   *
   * @returns void
   */
  stopPeriodicFlush(): void {
    // Clear interval if it exists
    if (this.flushIntervalHandle !== null) {
      clearInterval(this.flushIntervalHandle);
      this.flushIntervalHandle = null;
    }

    // Emit flush stopped event
    this.emit('flush-stopped');
  }
}

