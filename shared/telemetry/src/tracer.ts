import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION, SEMRESATTRS_DEPLOYMENT_ENVIRONMENT } from '@opentelemetry/semantic-conventions';
import { trace, Span, SpanStatusCode } from '@opentelemetry/api';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';

// Re-export Span type for consumers
export { Span, SpanStatusCode } from '@opentelemetry/api';

export interface TracerConfig {
  serviceName: string;
  serviceVersion?: string;
  environment?: string;
  otlpEndpoint?: string;
}

let sdk: NodeSDK | null = null;

export function initTracer(config: TracerConfig): NodeSDK {
  if (sdk) {
    return sdk;
  }

  const {
    serviceName,
    serviceVersion = '1.0.0',
    environment = process.env.NODE_ENV || 'development',
    otlpEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://otel-collector:4318',
  } = config;

  // Create resource with service information
  const resource = resourceFromAttributes({
    [ATTR_SERVICE_NAME]: serviceName,
    [ATTR_SERVICE_VERSION]: serviceVersion,
    [SEMRESATTRS_DEPLOYMENT_ENVIRONMENT]: environment,
  });

  // Trace exporter (HTTP) - more reliable than gRPC
  const tracesUrl = `${otlpEndpoint}/v1/traces`;
  console.log(`[OTEL] Configuring HTTP trace exporter with endpoint: ${tracesUrl}`);
  const traceExporter = new OTLPTraceExporter({
    url: tracesUrl,
  });

  // Metrics exporter (HTTP)
  const metricsUrl = `${otlpEndpoint}/v1/metrics`;
  console.log(`[OTEL] Configuring HTTP metrics exporter with endpoint: ${metricsUrl}`);
  const metricReader = new PeriodicExportingMetricReader({
    exporter: new OTLPMetricExporter({
      url: metricsUrl,
    }),
    exportIntervalMillis: 15000, // Export every 15 seconds (match Prometheus scrape interval)
  });

  // Logs exporter (HTTP)
  const logsUrl = `${otlpEndpoint}/v1/logs`;
  console.log(`[OTEL] Configuring HTTP logs exporter with endpoint: ${logsUrl}`);
  const logExporter = new OTLPLogExporter({
    url: logsUrl,
  });

  // Initialize SDK with auto-instrumentation
  console.log(`[OTEL] Initializing NodeSDK for service: ${serviceName} (auto-instrumentation mode)`);

  sdk = new NodeSDK({
    resource,
    traceExporter,
    metricReader,
    logRecordProcessor: logExporter as any, // Type mismatch in SDK 2.0, but works at runtime
    instrumentations: [
      getNodeAutoInstrumentations({
        // Disable file system instrumentation (too noisy)
        '@opentelemetry/instrumentation-fs': { enabled: false },
        // Enable HTTP instrumentation
        '@opentelemetry/instrumentation-http': { enabled: true },
        // Enable Express instrumentation
        '@opentelemetry/instrumentation-express': { enabled: true },
        // Enable PostgreSQL instrumentation
        '@opentelemetry/instrumentation-pg': { enabled: true },
        // Enable Redis instrumentation
        '@opentelemetry/instrumentation-redis': { enabled: true },
        // Enable NestJS instrumentation
        '@opentelemetry/instrumentation-nestjs-core': { enabled: true },
        // Enable Pino instrumentation for log correlation
        '@opentelemetry/instrumentation-pino': { enabled: true },
      }),
    ],
  });

  // Start the SDK
  sdk.start();
  console.log(`[OTEL] NodeSDK started successfully`);

  // Graceful shutdown
  process.on('SIGTERM', () => {
    sdk
      ?.shutdown()
      .then(() => console.log('OpenTelemetry SDK shut down successfully'))
      .catch((error) => console.error('Error shutting down OpenTelemetry SDK', error))
      .finally(() => process.exit(0));
  });

  console.log(`OpenTelemetry initialized for service: ${serviceName}`);

  return sdk;
}

export function getTracer() {
  if (!sdk) {
    throw new Error('Tracer not initialized. Call initTracer() first.');
  }
  return sdk;
}

// Helper function to create and manage spans
export function createSpan(spanName: string, callback: (span: Span) => Promise<any> | any) {
  const tracer = trace.getTracer('default');
  const span = tracer.startSpan(spanName);

  const executeCallback = async () => {
    try {
      const result = await callback(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error instanceof Error ? error.message : String(error),
      });
      span.recordException(error as Error);
      throw error;
    } finally {
      span.end();
    }
  };

  return executeCallback();
}
