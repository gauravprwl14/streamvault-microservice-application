'use client';

import { WebTracerProvider } from '@opentelemetry/sdk-trace-web';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { getWebAutoInstrumentations } from '@opentelemetry/auto-instrumentations-web';
import { ZoneContextManager } from '@opentelemetry/context-zone';

let isInitialized = false;

export function initBrowserTracing() {
  // Prevent double initialization
  if (isInitialized || typeof window === 'undefined') {
    return;
  }

  try {
    // Create a resource describing this service
    const resource = new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: 'web-app-browser',
      [SemanticResourceAttributes.SERVICE_VERSION]: '1.0.0',
      [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV || 'development',
    });

    // Create a tracer provider
    const provider = new WebTracerProvider({
      resource,
    });

    // Configure the OTLP exporter to send traces to the collector via HTTP
    // Note: Using HTTP instead of gRPC because browsers don't support gRPC
    const exporter = new OTLPTraceExporter({
      url: process.env.NEXT_PUBLIC_OTEL_EXPORTER_URL || 'http://localhost:4318/v1/traces',
      headers: {},
    });

    // Add a batch span processor
    provider.addSpanProcessor(new BatchSpanProcessor(exporter));

    // Register the provider
    provider.register({
      contextManager: new ZoneContextManager(),
    });

    // Register automatic instrumentations for browser
    registerInstrumentations({
      instrumentations: [
        getWebAutoInstrumentations({
          '@opentelemetry/instrumentation-fetch': {
            propagateTraceHeaderCorsUrls: [
              /localhost:3010/, // User service
              /localhost:3011/, // Stream service
              /localhost:8080/, // HLS/Video server
            ],
            clearTimingResources: true,
          },
          '@opentelemetry/instrumentation-xml-http-request': {
            propagateTraceHeaderCorsUrls: [
              /localhost:3010/,
              /localhost:3011/,
              /localhost:8080/,
            ],
          },
          '@opentelemetry/instrumentation-document-load': {},
          '@opentelemetry/instrumentation-user-interaction': {
            eventNames: ['click', 'submit'],
          },
        }),
      ],
    });

    isInitialized = true;
    console.log('Browser OpenTelemetry tracing initialized');
  } catch (error) {
    console.error('Failed to initialize browser tracing:', error);
  }
}
