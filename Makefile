# Convenience wrapper around the npm scripts. `make dev` is the one you want
# for local review: it installs dependencies on first run, then starts the
# Vite dev server at http://localhost:5173/sibr-lattice-demo/.

.PHONY: help dev build preview typecheck install clean

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  make %-12s %s\n", $$1, $$2}'

node_modules: package.json
	npm install

install: node_modules ## Install dependencies

dev: node_modules ## Start the Vite dev server (hot reload)
	npm run dev

typecheck: node_modules ## Type-check without emitting
	npm run typecheck

build: node_modules ## Type-check + production build into dist/
	npm run build

preview: build ## Build, then serve the production bundle locally
	npm run preview

clean: ## Remove build output and installed dependencies
	rm -rf dist node_modules
