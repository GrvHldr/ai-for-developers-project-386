# Frontend

Web client for the Call Booking Calendar service: React + Vite + TypeScript with shadcn/ui components.

Run from the repository root:

```bash
make dev-frontend
```

The typed API client lives in `src/api/gen` and is generated from the OpenAPI specification produced by the TypeSpec contract (`api/openapi.yaml`). Regenerate it with:

```bash
make generate-frontend
```

Project-wide documentation: see the [root README](../README.md).
