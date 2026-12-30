---
name: react-component-size-refactoring
description: >-
  Plan, implement or review a React or TypeScript change in my-tools-react. Find reusable
  UI, list, form, API and state patterns before adding a feature or duplicating a flow.
  Split complex views early and enforce the file limit at 1000 lines.
---

# Reuse and boundaries in my-tools-react

## Before writing a second implementation

Search `src` for the user action, API path, entity name or state transition. Read the shared implementation and a real caller in another view. Check [existing reuse decisions](../../../docs/frontend-reuse.md#reuse-decisions) for examples. Pick the smallest component or hook that already owns the behavior.

| Need | Look here first |
|---|---|
| Action, navigation beside actions, mutually exclusive choices | `Button`, `ButtonLink` in `src/components/ui/Button.tsx`, `ChoiceButtons`. Keep actual links navigable. |
| Inputs, files, simple rename, edit dialog | `src/components/fields/` including `FilePickerButton`, then `NameDialog`, `DynamicFormDialog` and `InlineEditableField` in `src/components/ui/` |
| Configured entity list and editor | `src/components/table/EntityList.tsx`, `buildColumnsFromConfig` in `configColumns.tsx`, `DynamicForm`, `src/api/entityConfig.ts` |
| Special list or filters | `DataTable`, `EntityFilters`, `ImportExportBar`, `usePagedRows`, `useTableState`, `useTableActions`, `useEntityFilters` and `useColumnVisibility` |
| API call or failure message | Module API, `createCrudApi` and `toPage` in `src/api/crud.ts`, shared `client` and `apiError` |
| Navigation, layout, dates or media | `TabbedLayout` in `src/components/layout/TabNav.tsx`, `src/styles/layout.module.css`, `src/common/hooks/useIsMobile.ts`, `src/utils/` |

- Verify shape and semantics. For example, `EntityList` expects named records and its own save flow. A custom file upload can share the dialog and fields while keeping multipart submission local. Preserve the existing query mode, ordering, selection, filter keys and server totals.
- Use the existing extension point first. Extract identical behavior once, migrate matching callers in scope and remove superseded markup, CSS, effects and helpers. Keep module-specific rules alongside the feature. A shared module must not depend on a page. Avoid adding switches for unrelated flows or a wrapper that only renames props.
- Share spacing and states as well as JSX. Put dialog controls inside the padded form area and actions in the shared footer. Return the save promise to `Button` so its busy handling works. Preserve focus, keyboard controls, readable labels, tap targets and the narrow layout. Use design tokens for state colors and spacing.
- Keep one owner for draft data and side effects. Preserve keys when moving a subtree, reset only on the intended identity change and clean up timers and listeners. Check stale responses, double submission, failed saves and retry where relevant. Keep empty, zero and manual overrides distinct.

## Split by responsibility

Extract an independently changing editor, tab, complex row or toolbar into a nearby `components/` folder. Move a cohesive state lifecycle to `hooks/` and isolate pure calculations for unit tests. Leave orchestration in the page. A file can need this below the limit. A `.ts` or `.tsx` file reaching **1000 lines** must be split. Count new files too. Moving an unchanged duplicate into a second file does not remove it.

## Review the change

- Inspect the staged patch and run `bash .agents/skills/react-component-size-refactoring/scripts/review-staged.sh` from the frontend root. It checks staged TypeScript sizes and highlights possible local replacements for shared controls, styles or API calls. Read every finding in context. The script cannot detect semantic duplication.
- Exercise the shared behavior and a caller with different options. Use the test and E2E policy in [AGENTS.md](../../../AGENTS.md). Cover phone and desktop behavior for changed UI. Report any verification still pending.
- For a requested size comparison, run `node scripts/frontend-size.cjs HEAD` after staging new files. It reads tracked working files, including unstaged edits. For an isolated comparison pass two commit IDs. Count all shared production code, report formatting separately and preserve readable code even if a percentage target is missed.
