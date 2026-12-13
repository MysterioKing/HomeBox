import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';

const require = createRequire(import.meta.url);
const specPath = fileURLToPath(new URL('../openapi.json', import.meta.url));

export function docsRoutes() {
  const router = Router();

  router.get('/openapi.json', (_req, res) => { res.sendFile(specPath); });
  for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js']) {
    const path = require.resolve(`swagger-ui-dist/${file}`);
    router.get(`/docs/${file}`, (_req, res) => { res.sendFile(path); });
  }
  router.get('/docs', (_req, res) => {
    res.type('html').send(`<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>HomeBox API — Swagger UI</title>
  <link rel="stylesheet" href="/docs/swagger-ui.css">
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="/docs/swagger-ui-bundle.js"></script>
  <script>
    SwaggerUIBundle({
      url: '/openapi.json',
      dom_id: '#swagger-ui',
      validatorUrl: null,
      persistAuthorization: false,
      docExpansion: 'list'
    });
  </script>
</body>
</html>`);
  });
  return router;
}
