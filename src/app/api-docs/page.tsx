'use client';

import Link from 'next/link';
import { useEffect } from 'react';

declare global {
  interface Window {
    SwaggerUIBundle?: (config: {
      url: string;
      dom_id: string;
      deepLinking?: boolean;
      persistAuthorization?: boolean;
    }) => void;
  }
}

export default function ApiDocsPage() {
  useEffect(() => {
    const cssId = 'swagger-ui-css';
    if (!document.getElementById(cssId)) {
      const link = document.createElement('link');
      link.id = cssId;
      link.rel = 'stylesheet';
      link.href = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css';
      document.head.appendChild(link);
    }

    const initSwagger = () => {
      if (window.SwaggerUIBundle) {
        window.SwaggerUIBundle({
          url: '/api/openapi.json',
          dom_id: '#swagger-ui-container',
          deepLinking: true,
          persistAuthorization: true,
        });
      }
    };

    const scriptId = 'swagger-ui-bundle-js';
    const existingScript = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (existingScript) {
      initSwagger();
      return;
    }

    const script = document.createElement('script');
    script.id = scriptId;
    script.src = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js';
    script.onload = initSwagger;
    document.body.appendChild(script);
  }, []);

  return (
    <div className="min-h-screen bg-white">
      <div className="border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold">
              FanaPOS Swagger UI (`/api-docs`)
            </h1>
            <p className="text-xs text-slate-300">
              OpenAPI 3.0.3 &bull; Mendukung Bearer Token Authorization &amp; Try it out
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/api/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Raw OpenAPI JSON
            </a>
            <Link
              href="/"
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Kembali ke Web App
            </Link>
          </div>
        </div>
      </div>

      <div id="swagger-ui-container" className="mx-auto max-w-6xl py-4" />
    </div>
  );
}
