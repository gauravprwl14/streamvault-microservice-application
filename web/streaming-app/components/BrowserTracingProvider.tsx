'use client';

import { useEffect } from 'react';
import { initBrowserTracing } from '@/lib/tracing-browser';

export default function BrowserTracingProvider() {
  useEffect(() => {
    // Initialize browser tracing on mount
    initBrowserTracing();
  }, []);

  // This component doesn't render anything
  return null;
}
