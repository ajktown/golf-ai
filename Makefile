.DEFAULT_GOAL := help
.PHONY: help build run

help: ## List available commands
	@echo "Available commands"
	@awk -F ':.*## ' '/^[a-zA-Z0-9_-]+:.*## / { printf "  make %-7s %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

build: node_modules/.package-lock.json ## Check TypeScript and build the Next.js app
	npm run build

run: build ## Build and serve the app at http://localhost:3000
	npm run preview

node_modules/.package-lock.json: package.json package-lock.json
	npm ci --no-audit --no-fund
