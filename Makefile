# Application lifecycle commands for the Call Booking Calendar project.
# Run `make help` to list available targets.

.DEFAULT_GOAL := help
.PHONY: help install dev dev-backend dev-frontend generate generate-api generate-backend generate-frontend lint lint-backend lint-go-mod-tidy lint-frontend lint-typecheck test test-backend test-frontend check check-commits verify-generated secrets govulncheck osv build

help: ## Show available commands
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "\033[36m%-18s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install dependencies for all parts of the project
	npm ci
	cd api && npm ci
	cd backend && go mod download
	cd frontend && npm ci

dev: ## Run backend and frontend dev servers together
	$(MAKE) -j2 dev-backend dev-frontend

dev-backend: ## Run the backend dev server on :8080
	cd backend && go run ./cmd/server

dev-frontend: ## Run the frontend dev server on :5173
	cd frontend && npm run dev

generate: generate-api generate-backend generate-frontend ## Regenerate all API artifacts (OpenAPI, Go stubs, TS SDK)

generate-api: ## Compile the TypeSpec contract into an OpenAPI specification
	cd api && npm run generate

generate-backend: ## Generate Go server stubs from the OpenAPI specification
	cd backend && go tool oapi-codegen -config=oapi-codegen.yaml ../api/openapi.yaml

generate-frontend: ## Generate the TypeScript SDK from the OpenAPI specification
	cd frontend && npm run generate:api

lint: lint-backend lint-go-mod-tidy lint-frontend lint-typecheck ## Run all linters

lint-backend: ## Lint the backend with golangci-lint
	cd backend && golangci-lint run ./...

lint-go-mod-tidy: ## Fail if go.mod or go.sum are not tidy
	cd backend && go mod tidy -diff

lint-frontend: ## Lint the frontend with oxlint
	cd frontend && npm run lint

lint-typecheck: ## Type-check the frontend with tsc (strictness of the existing tsconfig)
	cd frontend && npm run typecheck

test: test-backend test-frontend ## Run backend and frontend tests

test-backend: ## Run backend tests
	cd backend && go test ./...

test-frontend: ## Run frontend tests
	cd frontend && npm run test

check: lint test ## Run all checks (lint + tests)

build: ## Build production artifacts
	cd backend && go build -o bin/server ./cmd/server
	cd frontend && npm run build
