'use client';

import { useEffect, useRef } from 'react';
import 'swagger-ui-dist/swagger-ui.css';

export default function SwaggerViewer() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isMounted = true;

    // import swagger ui bundle in browser
    import('swagger-ui-dist').then((dist) => {
      if (!isMounted || !containerRef.current) return;

      const { SwaggerUIBundle, SwaggerUIStandalonePreset } = dist;

      SwaggerUIBundle({
        domNode: containerRef.current,
        url: '/api/openapi.json',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIStandalonePreset,
        ],
        layout: 'StandaloneLayout',
        docExpansion: 'list',
        filter: true,
        persistAuthorization: true,
      });
    });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="swagger-container" style={{ backgroundColor: '#ffffff', minHeight: '100vh', padding: '10px 0' }}>
      <div ref={containerRef} />
    </div>
  );
}
