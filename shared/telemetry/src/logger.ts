import pino from 'pino';
import { trace, context } from '@opentelemetry/api';

export interface LoggerConfig {
  serviceName: string;
  level?: string;
  otlpEndpoint?: string;
}

/**
 * Create a Pino logger with OpenTelemetry correlation
 *
 * Features:
 * - Automatic trace/span ID injection for log correlation
 * - OTLP transport to send logs to OTEL Collector → Loki
 * - Structured JSON logging
 * - Pretty printing in development
 */
export function createLogger(config: LoggerConfig) {
  const {
    serviceName,
    level = process.env.LOG_LEVEL || 'info',
    otlpEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://otel-collector:4318',
  } = config;

  const isDevelopment = process.env.NODE_ENV !== 'production';
  const logsUrl = `${otlpEndpoint}/v1/logs`;

  // Mixin to automatically add trace context to every log
  const traceMixin = () => {
    const span = trace.getActiveSpan();
    if (span) {
      const spanContext = span.spanContext();
      return {
        trace_id: spanContext.traceId,
        span_id: spanContext.spanId,
        trace_flags: spanContext.traceFlags,
      };
    }
    return {};
  };

  const baseConfig: pino.LoggerOptions = {
    name: serviceName,
    level,
    mixin: traceMixin,
  };

  // In production: send to OTLP, in development: pretty print to console
  if (isDevelopment) {
    return pino({
      ...baseConfig,
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      },
    });
  }

  // Production: send to OTLP Collector
  return pino({
    ...baseConfig,
    transport: {
      target: 'pino-opentelemetry-transport',
      options: {
        url: logsUrl,
        // Resource attributes (match tracer configuration)
        resourceAttributes: {
          'service.name': serviceName,
        },
      },
    },
  });
}

/**
 * Re-export pino types for consumers
 */
export type Logger = pino.Logger;
