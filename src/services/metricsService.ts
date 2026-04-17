


/**
 * Metrics Service
 * Collects performance metrics and sends them to Datadog with resilience and automatic metric aggregation
 */

import axios from 'axios';
import * as os from 'os';
import { EventEmitter } from 'events';

/**
 * Interface representing a metric to be sent to Datadog
 * Contains metric name, value, timestamp, optional tags, and metric type
 */
export interface Metric {
  name: string;
  value: number;
  timestamp: number; // Unix milliseconds
  tags?: Record<string, string>;
  type: 'gauge' | 'counter' | 'histogram';
}

/**
 * Configuration object for MetricsService
 * Defines Datadog endpoint, API key, and buffer settings
 */
interface MetricsServiceConfig {
  datadogEndpoint: string;
  datadogApiKey: string;
  flushIntervalMs?: number; // Default: 10000
  metricsBufferSize?: number; // Default: 100
}

/**
 * MetricsService class
 * Extends EventEmitter to emit metrics lifecycle events
 * Manages metric collection, buffering, and Datadog transmission
 */
export class MetricsService extends EventEmitter {
  private datadogEndpoint: string;
  private datadogApiKey: string;
  private flushIntervalMs: number;
  private metricsBufferSize: number;
  private metricsBuffer: Metric[] = [];
  private flushIntervalHandle: NodeJS.Timeout | null = null;

  /**
   * Constructor accepting configuration object
   * @param config - MetricsServiceConfig with datadogEndpoint, datadogApiKey, flushIntervalMs, and metricsBufferSize
   */
  constructor(config: MetricsServiceConfig) {
    super();
    this.datadogEndpoint = config.datadogEndpoint;
    this.datadogApiKey = config.datadogApiKey;
    this.flushIntervalMs = config.flushIntervalMs || 10000;
    this.metricsBufferSize = config.metricsBufferSize || 100;
  }

  /**
   * Records a metric in the buffer
   * If buffer size exceeds metricsBufferSize, calls flush() to send metrics
   * Emits 'metric-recorded' event with the metric
   *
   * @param metric - Metric object to record
   * @returns void
   */
  recordMetric(metric: Metric): void {
    // Add metric to buffer
    this.metricsBuffer.push(metric);

    // Emit metric-recorded event
    this.emit('metric-recorded', metric);

    // Check if buffer exceeds size limit
    if (this.metricsBuffer.length > this.metricsBufferSize) {
      // Flush metrics to Datadog
      this.flush().catch((error) => {
        // Log error but don't throw
        console.error('Error flushing metrics:', error);
      });
    }
  }

  /**
   * Records API latency metric
   * Creates a gauge metric with endpoint, method, and statusCode tags
   *
   * @param endpoint - API endpoint path
   * @param method - HTTP method (GET, POST, etc.)
   * @param latencyMs - Latency in milliseconds
   * @param statusCode - HTTP status code
   * @returns void
   */
  recordApiLatency(endpoint: string, method: string, latencyMs: number, statusCode: number): void {
    const metric: Metric = {
      name: 'api.latency',
      value: latencyMs,
      timestamp: Date.now(),
      tags: {
        endpoint,
        method,
        statusCode: statusCode.toString()
      },
      type: 'gauge'
    };

    this.recordMetric(metric);
  }

  /**
   * Records API error rate metric
   * Calculates error rate as (errorCount / totalCount) * 100
   * Creates a gauge metric with endpoint and method tags
   *
   * @param endpoint - API endpoint path
   * @param method - HTTP method (GET, POST, etc.)
   * @param errorCount - Number of errors
   * @param totalCount - Total number of requests
   * @returns void
   */
  recordErrorRate(endpoint: string, method: string, errorCount: number, totalCount: number): void {
    // Calculate error rate percentage
    const errorRate = (errorCount / totalCount) * 100;

    const metric: Metric = {
      name: 'api.error_rate',
      value: errorRate,
      timestamp: Date.now(),
      tags: {
        endpoint,
        method
      },
      type: 'gauge'
    };

    this.recordMetric(metric);
  }

  /**
   * Records API request count metric
   * Creates a counter metric with endpoint and method tags
   *
   * @param endpoint - API endpoint path
   * @param method - HTTP method (GET, POST, etc.)
   * @param count - Number of requests
   * @returns void
   */
  recordRequestCount(endpoint: string, method: string, count: number): void {
    const metric: Metric = {
      name: 'api.request_count',
      value: count,
      timestamp: Date.now(),
      tags: {
        endpoint,
        method
      },
      type: 'counter'
    };

    this.recordMetric(metric);
  }

  /**
   * Records system resource usage metrics
   * Collects CPU usage and memory usage percentage
   * Creates gauge metrics for both CPU and memory
   *
   * @returns void
   */
  recordResourceUsage(): void {
    // Get CPU count
    const cpuCount = os.cpus().length;

    // Calculate memory usage percentage
    const freeMem = os.freemem();
    const totalMem = os.totalmem();
    const memoryUsagePercent = ((totalMem - freeMem) / totalMem) * 100;

    // Create CPU usage metric
    const cpuMetric: Metric = {
      name: 'system.cpu_usage',
      value: cpuCount,
      timestamp: Date.now(),
      type: 'gauge'
    };

    // Create memory usage metric
    const memoryMetric: Metric = {
      name: 'system.memory_usage',
      value: memoryUsagePercent,
      timestamp: Date.now(),
      type: 'gauge'
    };

    // Record both metrics
    this.recordMetric(cpuMetric);
    this.recordMetric(memoryMetric);
  }

  /**
   * Flushes all buffered metrics to Datadog
   * Sends POST request with DD-API-KEY header
   * On success, clears buffer and emits 'metrics-sent' event
   * On failure, emits 'metrics-send-failed' event
   *
   * @returns Promise<void>
   */
  async flush(): Promise<void> {
    // Return early if buffer is empty
    if (this.metricsBuffer.length === 0) {
      return;
    }

    try {
      // Create a copy of metrics to send
      const metricsToSend = [...this.metricsBuffer];
      const metricCount = metricsToSend.length;

      // Send POST request to Datadog
      await axios.post(this.datadogEndpoint, metricsToSend, {
        headers: {
          'DD-API-KEY': this.datadogApiKey,
          'Content-Type': 'application/json'
        }
      });

      // Clear buffer on success
      this.metricsBuffer = [];

      // Emit success event with metric count
      this.emit('metrics-sent', metricCount);
    } catch (error) {
      // Emit failure event with error
      this.emit('metrics-send-failed', error);
    }
  }

  /**
   * Starts periodic flushing of metrics
   * Sets interval using flushIntervalMs
   * Calls recordResourceUsage() before each flush
   * Emits 'periodic-flush-started' event
   *
   * @returns void
   */
  startPeriodicFlush(): void {
    // Set interval for periodic flushing
    this.flushIntervalHandle = setInterval(() => {
      // Record resource usage before flushing
      this.recordResourceUsage();

      // Flush metrics to Datadog
      this.flush().catch((error) => {
        // Log error but don't throw
        console.error('Error during periodic flush:', error);
      });
    }, this.flushIntervalMs);

    // Emit periodic-flush-started event
    this.emit('periodic-flush-started');
  }

  /**
   * Stops periodic flushing of metrics
   * Clears interval and sends remaining metrics
   * Emits 'periodic-flush-stopped' event
   *
   * @returns Promise<void>
   */
  async stopPeriodicFlush(): Promise<void> {
    // Clear interval if it exists
    if (this.flushIntervalHandle !== null) {
      clearInterval(this.flushIntervalHandle);
      this.flushIntervalHandle = null;
    }

    // Flush remaining metrics
    await this.flush();

    // Emit periodic-flush-stopped event
    this.emit('periodic-flush-stopped');
  }
}

