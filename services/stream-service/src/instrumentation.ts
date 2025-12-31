// This file MUST be imported before any other modules
// to ensure OpenTelemetry auto-instrumentation works correctly
import { initTracer } from '@streamvault/telemetry';

// Initialize OpenTelemetry
const serviceName = process.env.OTEL_SERVICE_NAME || 'stream-service';
initTracer({ serviceName });

console.log(`[INSTRUMENTATION] OpenTelemetry initialized for ${serviceName}`);
