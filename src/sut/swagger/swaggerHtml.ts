/**
 * Returns an interactive Swagger UI HTML page embedding the given OpenAPI spec.
 * Titles are HTML-escaped, embedded spec JSON escapes `<` as `\u003c`, and external
 * unpkg.com assets are pinned with Subresource Integrity (SRI) SHA-384 hashes.
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SWAGGER_CSS_SRI = 'sha384-rcbEi6xgdPk0iWkAQzT2F3FeBJXdG+ydrawGlfHAFIZG7wU6aKbQaRewysYpmrlW';
const SWAGGER_BUNDLE_SRI = 'sha384-NXtFPpN61oWCuN4D42K6Zd5Rt2+uxeIT36R7kpXBuY9tLnZorzrJ4ykpqwJfgjpZ';
const JS_YAML_SRI = 'sha384-+pxiN6T7yvpryuJmE1gM9PX7yQit15auDb+ZwwvJOd/4be2Cie5/IuVXgQb/S9du';

export function renderSwaggerUiHtml(specTitle: string, specYamlContent: string): string {
  const safeTitle = escapeHtml(specTitle);
  const jsonContent = JSON.stringify(specYamlContent)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle} — Interactive API Documentation</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui.css" integrity="${SWAGGER_CSS_SRI}" crossorigin="anonymous" />
  <style>
    body { margin: 0; background: #fafafa; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .topbar { display: none; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-bundle.js" integrity="${SWAGGER_BUNDLE_SRI}" crossorigin="anonymous"></script>
  <script src="https://unpkg.com/js-yaml@4.1.0/dist/js-yaml.min.js" integrity="${JS_YAML_SRI}" crossorigin="anonymous"></script>
  <script>
    window.onload = function() {
      const rawSpec = ${jsonContent};
      let parsedSpec;
      try {
        parsedSpec = jsyaml.load(rawSpec);
      } catch (e) {
        console.error('Failed to parse YAML spec', e);
      }

      window.ui = SwaggerUIBundle({
        spec: parsedSpec,
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIBundle.SwaggerUIStandalonePreset
        ],
        layout: "BaseLayout"
      });
    };
  </script>
</body>
</html>`;
}
