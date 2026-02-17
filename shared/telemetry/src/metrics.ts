import { metrics, ValueType } from '@opentelemetry/api';
import type { Counter, Histogram, UpDownCounter, ObservableGauge, Meter } from '@opentelemetry/api';

export interface MetricsConfig {
  serviceName: string;
  version?: string;
}

/**
 * Create a Meter for a service
 * 
 * OpenTelemetry Meter is used to create and manage metrics instruments.
 * Unlike prom-client, OTEL metrics are automatically exported via the SDK.
 */
export function createMeter(config: MetricsConfig): Meter {
  const { serviceName, version = '1.0.0' } = config;
  return metrics.getMeter(serviceName, version);
}

/**
 * Create a Counter metric
 * 
 * Counter is a monotonically increasing value (never decreases).
 * Used for: request counts, error counts, events
 * 
 * Example: httpRequestsTotal, userRegistrationsTotal
 */
export function createCounter(
  meter: Meter,
  name: string,
  description: string,
  unit: string = '1'
): Counter {
  return meter.createCounter(name, {
    description,
    unit,
    valueType: ValueType.INT,
  });
}

/**
 * Create a Histogram metric
 * 
 * Histogram records distributions of values (e.g., latencies, sizes).
 * Automatically creates buckets for percentile calculations.
 * 
 * Example: httpRequestDuration, dbQueryDuration
 */
export function createHistogram(
  meter: Meter,
  name: string,
  description: string,
  unit: string = 'ms'
): Histogram {
  return meter.createHistogram(name, {
    description,
    unit,
    valueType: ValueType.DOUBLE,
  });
}

/**
 * Create an UpDownCounter (Gauge-like metric)
 * 
 * UpDownCounter can increase or decrease.
 * Used for: active connections, queue sizes, in-flight requests
 * 
 * Example: activeStreams, concurrentViewers, activeConnections
 * 
 * Note: OTEL doesn't have a direct "Gauge" equivalent. Use UpDownCounter
 * for values that go up and down, or ObservableGauge for callback-based values.
 */
export function createUpDownCounter(
  meter: Meter,
  name: string,
  description: string,
  unit: string = '1'
): UpDownCounter {
  return meter.createUpDownCounter(name, {
    description,
    unit,
    valueType: ValueType.INT,
  });
}

/**
 * Create an Observable Gauge (Callback-based metric)
 *
 * Observable Gauge is set via a callback function that's periodically invoked.
 * Use for: current memory usage, CPU percentage, queue depth
 *
 * Note: In OTEL, callback is registered separately via addBatchObservableCallback
 * or by passing it in the options. For simpler usage, use UpDownCounter instead.
 *
 * Example:
 * ```typescript
 * const gauge = createObservableGauge(meter, 'memory_usage_bytes', 'Current memory usage');
 * // Register callback separately if needed
 * ```
 */
export function createObservableGauge(
  meter: Meter,
  name: string,
  description: string,
  unit: string = '1'
): ObservableGauge {
  return meter.createObservableGauge(name, {
    description,
    unit,
    valueType: ValueType.DOUBLE,
  });
}

/**
 * Helper to record histogram with duration tracking
 * 
 * @param histogram The histogram metric
 * @param attributes Labels/tags for the metric
 * @param callback The function to measure
 * @returns The callback result
 */
export async function recordDuration<T>(
  histogram: Histogram,
  attributes: Record<string, string>,
  callback: () => Promise<T> | T
): Promise<T> {
  const startTime = Date.now();
  try {
    const result = await callback();
    const duration = Date.now() - startTime;
    histogram.record(duration, attributes);
    return result;
  } catch (error) {
    const duration = Date.now() - startTime;
    histogram.record(duration, { ...attributes, error: 'true' });
    throw error;
  }
}

/**
 * Re-export OTEL types for convenience
 */
export type { Counter, Histogram, UpDownCounter, ObservableGauge, Meter } from '@opentelemetry/api';
