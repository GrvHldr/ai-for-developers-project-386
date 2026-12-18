import { defineConfig } from '@hey-api/openapi-ts';

// Generates the typed API client from the OpenAPI specification
// produced by the TypeSpec contract (../api/openapi.yaml).
export default defineConfig({
  input: '../api/openapi.yaml',
  output: 'src/api/gen',
  plugins: [
    '@hey-api/typescript',
    '@hey-api/sdk',
    {
      name: '@hey-api/client-fetch',
      // The dev server proxies /api to the backend, so a relative
      // base URL keeps requests on the same origin.
      baseUrl: '/api',
    },
  ],
});
