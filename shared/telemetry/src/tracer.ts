import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';
import { trace, Span, SpanStatusCode } from '@opentelemetry/api';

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
  const resource = new Resource({
    [SemanticResourceAttributes.SERVICE_NAME]: serviceName,
    [SemanticResourceAttributes.SERVICE_VERSION]: serviceVersion,
    [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: environment,
  });

  // Trace exporter (HTTP) - more reliable than gRPC
  const tracesUrl = `${otlpEndpoint}/v1/traces`;
  console.log(`[OTEL] Configuring HTTP trace exporter with endpoint: ${tracesUrl}`);
  const traceExporter = new OTLPTraceExporter({
    url: tracesUrl,
  });

  // Initialize SDK (without auto-instrumentation - using manual spans)
  console.log(`[OTEL] Initializing NodeSDK for service: ${serviceName} (manual tracing mode)`);

  sdk = new NodeSDK({
    resource,
    traceExporter,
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
