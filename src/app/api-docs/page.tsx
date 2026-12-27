'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { FanaLogo } from '@/components/FanaLogo';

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
    <div className="min-h-screen bg-[#f4f8fb]">
      <div className="border-b border-sky-100 bg-white px-4 py-3.5 text-slate-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <FanaLogo size="sm" subtitle="OpenAPI 3.0.3 • BearerAuth" />
            <span className="hidden rounded-full border border-sky-200 bg-[#eff8ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#0284c7] sm:inline-block">
              /api-docs
            </span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/api/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-sky-200 bg-[#eff8ff] px-3 py-1.5 text-xs font-semibold text-[#0284c7] transition hover:bg-sky-100"
            >
              Raw OpenAPI JSON
            </a>
            <Link
              href="/"
              className="rounded-xl bg-[#0ea5e9] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0284c7]"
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
