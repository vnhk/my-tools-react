# Working in my-tools-react

These rules apply across all React modules, including new features, bug fixes and code review. Write UI text, code, identifiers, comments, documentation and Git commits in English.

## Before changing a view

1. Use the [React reuse and modularization skill](.agents/skills/react-component-size-refactoring/SKILL.md) when adding or extending a view, form, client or hook. Search for the same action and data flow across modules. Read the shared implementation and a caller before building a variant.
2. Reuse an existing component, hook, API or utility when its behavior fits. Extend a shared component for a real common need. Keep feature-specific rules local. If similar code has different behavior, preserve the difference and explain the constraint in the review.
3. Keep the page responsible for composition. Extract independent views, dialogs, complex rows and toolbars into nearby `components/` and state lifecycles into `hooks/`. Split any `.ts` or `.tsx` file reaching **1000 lines**. Address repeated code and mixed responsibilities earlier.
4. Preserve behavior, saved data and API contracts unless the task explicitly changes them. Remove obsolete duplicates and unused styles in scope. Count shared files when measuring a reduction. Avoid forced percentage targets, compressed formatting and speculative abstractions.

## Shared frontend conventions

- React, TypeScript and Vite start at `src/main.tsx` and `src/App.tsx`. Use module clients in `src/api/` and the shared Axios client with the `/api` prefix. Its serializer drops empty or undefined values and repeats array parameters. Preserve meaningful zeros and distinguish an omitted value from a requested clear.
- `src/auth/AuthContext.tsx` fetches the current user at startup. The client attaches the bearer token from local storage and handles 401 by clearing it and redirecting to login. Reuse that behavior.
- Prefer `createCrudApi` and `EntityList` for standard lists. Configured entity tables use `buildColumnsFromConfig`, create and edit forms use `DynamicForm`. `src/api/entityConfig.ts` caches `GET /api/config`, prefetched in `main.tsx`. Check backend autoconfig and overrides before duplicating fields or validation.
- Use shared controls in `src/components/ui/` and `src/components/fields/`. Native controls belong inside shared primitives. Use `Button` for actions, `ButtonLink` for adjacent navigation, `ChoiceButtons` for choices and `DynamicFormDialog` for form dialogs. Reuse busy, disabled, error and keyboard behavior.
- Compose existing styles from `src/styles/layout.module.css` and tokens from `src/styles/variables.css` (including `--color-*` and `--space-*`). Keep module styles focused on layout differences. Check small phones and desktop for overflow, accessible labels, visible selection, focus and usable touch targets.

## Before committing

- Review the entire diff including new files. When staging production changes, run `bash .agents/skills/react-component-size-refactoring/scripts/review-staged.sh` from this repository. It reads the Git index. Investigate reuse hints and split oversized files. For requested source comparisons see [frontend reuse](docs/frontend-reuse.md).
- Add regression tests for changed logic. Run applicable suites (`npm run test:shared`, `npm run test:fitness`), `npm run lint` and `npm run build` for code changes. Verify representative callers after shared changes. For guidance-only changes validate the affected skills, commands and references.
- Write or update E2E coverage for changed user flows. New integration scenarios belong in `e2e/integration/<module>/` with the shared fixtures and real backend. **Do not run E2E locally** unless the user explicitly changes this instruction. This includes Playwright, `npm run test:integration` and Java E2E runners. Type-check changed specs separately because the production build excludes them. Distinguish type checks from browser or device verification.
- For tracked work follow the [MCP workflow](../my-tools/AGENTS.md#mcp-usage-and-availability). Set the task to `In Progress`, verify the change, commit only its files in each affected repository, add an English MCP comment with hashes, checks and limitations, then move it to `Testing` before the next task. Report any blocked step. Leave acceptance to the user or agreed CI checks.

## Local environment

- `npm install` installs dependencies. `npm run dev` uses `vite.config.ts` and proxies to `https://127.0.0.1:8091`. `npm run build` runs TypeScript project checks and Vite. `npm run preview` serves the build.
- The integration environment uses `vite.integration.config.ts` and `http://localhost:9091`. Its wrapper starts TestContainers and Playwright. Keep that execution in the designated test environment.
- Read [backend guidance](../my-tools/AGENTS.md) before changing Java code. The backend root and individual Maven modules have independent Git histories.
