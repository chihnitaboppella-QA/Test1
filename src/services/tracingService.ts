


/**
 * Tracing Service
 * Generates distributed traces for request tracking with trace ID, span ID, and context propagation
 * Integrates with Datadog for trace analysis and visualization
 */

import { randomUUID } from 'crypto';
import axios from 'axios';
import { EventEmitter } from 'events';

/**
 * Interface representing a span within a trace
 * Contains span identification, timing, status, and optional tags/error details
 */
export interface Span {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  operationName: string;
  startTime: number; // Unix milliseconds
  endTime?: number;
  duration?: number; // milliseconds
  status: 'success' | 'error';
  tags?: Record<string, string>;
  errorMessage?: string;
}

/**
 * Interface representing a complete trace
 * Contains trace identification and collection of spans
 */
export interface Trace {
  traceId: string;
  spans: Span[];
  startTime: number;
  endTime?: number;
  duration?: number; // milliseconds
}

/**
 * Configuration object for TracingService
 * Defines Datadog endpoint, API key, service name, and environment
 */
interface TracingServiceConfig {
  datadogEndpoint: string;
  datadogApiKey: string;
  serviceName: string;
  environment: string;
}

/**
 * TracingService class
 * Extends EventEmitter to emit tracing lifecycle events
 * Manages distributed trace generation, span tracking, and Datadog transmission
 */
export class TracingService extends EventEmitter {
  private datadogEndpoint: string;
  private datadogApiKey: string;
  private serviceName: string;
  private environment: string;
  private activeTraces: Map<string, Trace> = new Map();

  /**
   * Constructor accepting configuration object
   * @param config - TracingServiceConfig with datadogEndpoint, datadogApiKey, serviceName, and environment
   */
  constructor(config: TracingServiceConfig) {
    super();
    this.datadogEndpoint = config.datadogEndpoint;
    this.datadogApiKey = config.datadogApiKey;
    this.serviceName = config.serviceName;
    this.environment = config.environment;
  }

  /**
   * Starts a new trace for request tracking
   * Generates a unique trace ID and initializes trace object
   *
   * @param operationName - Name of the operation being traced
   * @returns string - The generated trace ID
   */
  startTrace(operationName: string): string {
    const traceId = randomUUID();
    const trace: Trace = {
      traceId,
      spans: [],
      startTime: Date.now()
    };
    this.activeTraces.set(traceId, trace);
    this.emit('trace-started', traceId);
    return traceId;
  }

  /**
   * Starts a new span within an existing trace
   * Generates a unique span ID and adds span to trace
   *
   * @param traceId - The trace ID this span belongs to
   * @param operationName - Name of the operation for this span
   * @param parentSpanId - Optional parent span ID for nested spans
   * @returns string - The generated span ID
   */
  startSpan(traceId: string, operationName: string, parentSpanId?: string): string {
    const spanId = randomUUID();
    const span: Span = {
      traceId,
      spanId,
      parentSpanId,
      operationName,
      startTime: Date.now(),
      status: 'success'
    };
    const trace = this.activeTraces.get(traceId);
    if (trace) {
      trace.spans.push(span);
    }
    this.emit('span-started', spanId);
    return spanId;
  }

  /**
   * Ends a span and records its completion status
   * Calculates duration and sets error details if applicable
   *
   * @param traceId - The trace ID containing this span
   * @param spanId - The span ID to end
   * @param status - The completion status ('success' or 'error')
   * @param errorMessage - Optional error message if status is 'error'
   * @returns void
   */
  endSpan(traceId: string, spanId: string, status: 'success' | 'error', errorMessage?: string): void {
    const trace = this.activeTraces.get(traceId);
    if (trace) {
      const span = trace.spans.find(s => s.spanId === spanId);
      if (span) {
        span.endTime = Date.now();
        span.duration = span.endTime - span.startTime;
        span.status = status;
        if (errorMessage) {
          span.errorMessage = errorMessage;
        }
      }
    }
    this.emit('span-ended', spanId);
  }

  /**
   * Ends a trace and sends it to Datadog
   * Calculates total duration and removes trace from active tracking
   *
   * @param traceId - The trace ID to end
   * @returns Promise<void>
   */
  async endTrace(traceId: string): Promise<void> {
    const trace = this.activeTraces.get(traceId);
    if (trace) {
      trace.endTime = Date.now();
      trace.duration = trace.endTime - trace.startTime;
      await this.sendTrace(trace);
      this.activeTraces.delete(traceId);
    }
    this.emit('trace-ended', traceId);
  }

  /**
   * Sends a trace to Datadog for analysis and visualization
   * On success, emits 'trace-sent' event
   * On failure, emits 'trace-send-failed' event
   *
   * @param trace - The Trace object to send
   * @returns Promise<void>
   */
  private async sendTrace(trace: Trace): Promise<void> {
    try {
      const payload = {
        ...trace,
        serviceName: this.serviceName,
        environment: this.environment
      };
      await axios.post(this.datadogEndpoint, payload, {
        headers: {
          'DD-API-KEY': this.datadogApiKey,
          'Content-Type': 'application/json'
        }
      });
      this.emit('trace-sent', trace.traceId);
    } catch (error) {
      this.emit('trace-send-failed', error);
    }
  }

  /**
   * Adds a tag to a specific span
   * Tags are key-value pairs for additional span metadata
   *
   * @param traceId - The trace ID containing the span
   * @param spanId - The span ID to tag
   * @param key - The tag key
   * @param value - The tag value
   * @returns void
   */
  addTagToSpan(traceId: string, spanId: string, key: string, value: string): void {
    const trace = this.activeTraces.get(traceId);
    if (trace) {
      const span = trace.spans.find(s => s.spanId === spanId);
      if (span) {
        if (!span.tags) {
          span.tags = {};
        }
        span.tags[key] = value;
      }
    }
  }

  /**
   * Gets trace context headers for propagating trace information to external services
   * Returns headers in format expected by Datadog and other tracing systems
   *
   * @param traceId - The trace ID to propagate
   * @returns Record<string, string> - Headers containing trace context
   */
  getTraceContext(traceId: string): Record<string, string> {
    return {
      'x-trace-id': traceId,
      'x-dd-trace-id': traceId
    };
  }
}

