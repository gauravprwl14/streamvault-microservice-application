import pino, { Logger as PinoLogger } from 'pino';
import { trace, context } from '@opentelemetry/api';

export interface LoggerConfig {
  serviceName: string;
  level?: 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  prettyPrint?: boolean;
}

export function createLogger(config: LoggerConfig): PinoLogger {
  const {
    serviceName,
    level = process.env.LOG_LEVEL || 'info',
    prettyPrint = process.env.NODE_ENV === 'development',
  } = config;

  const logger = pino({
    name: serviceName,
    level,
    ...(prettyPrint && {
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      },
    }),
    formatters: {
      level: (label) => {
        return { level: label.toUpperCase() };
      },
    },
    // Add trace context to all logs
    mixin() {
      const span = trace.getSpan(context.active());
      if (!span) return {};

      const spanContext = span.spanContext();
      return {
        trace_id: spanContext.traceId,
        span_id: spanContext.spanId,
        trace_flags: spanContext.traceFlags,
      };
    },
    // Redact sensitive fields
    redact: {
      paths: ['password', 'token', 'apiKey', 'secret', 'authorization', 'cookie'],
      censor: '***REDACTED***',
    },
    serializers: {
      req: pino.stdSerializers.req,
      res: pino.stdSerializers.res,
      err: pino.stdSerializers.err,
    },
  });

  return logger;
}

// Create a default logger instance
let defaultLogger: PinoLogger | null = null;

export function getLogger(serviceName?: string): PinoLogger {
  if (!defaultLogger) {
    defaultLogger = createLogger({
      serviceName: serviceName || process.env.SERVICE_NAME || 'streamvault',
    });
  }
  return defaultLogger;
}

// Export pino for advanced usage
export { pino };
