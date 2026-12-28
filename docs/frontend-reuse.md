# Frontend reuse and source size

## Result of CORE-98830

The production frontend went from **58,550 to 42,786 lines**, a reduction of **15,764 lines (26.92%)**. Exceeding 30% would require a total of 40,984 lines or fewer. That leaves a gap of 1,802 lines.

Two commits dedicated to formatting account for 6,398 lines of the reduction. Grouping CSS declarations in `3f93fe2` saved 6,309 lines. Keeping short route definitions together in `7fb1461` saved 89. Neither changed the number of CSS declarations or TypeScript syntax nodes. The remaining commits saved **9,366 lines (16.00% of the baseline)**. This subtotal includes ordinary formatting within feature changes, bug fixes and removal of unused code.

| Measure | Before | After | Fewer | Reduction |
|---|---:|---:|---:|---:|
| Production lines | 58,550 | 42,786 | 15,764 | 26.92% |
| TypeScript and TSX lines | 41,794 | 36,203 | 5,591 | 13.38% |
| CSS lines | 16,756 | 6,583 | 10,173 | 60.71% |
| CSS declarations | 10,664 | 7,965 | 2,699 | 25.31% |
| TypeScript and TSX syntax nodes | 267,058 | 241,376 | 25,682 | 9.62% |
| Non-whitespace characters | 1,371,799 | 1,235,897 | 135,902 | 9.91% |

The last three measures help distinguish reformatting from changes in source content. They do not measure runtime performance or prove a percentage reduction in complexity.

## Reuse decisions

- The typed [CRUD client](../src/api/crud.ts), [paged request hook](../src/hooks/usePagedRows.ts) and [entity list](../src/components/table/EntityList.tsx) cover standard lists. Views supply their own fields, validation, routes and filters. Media players, spreadsheets and workout logging keep their specialized interactions.
- [Field](../src/components/fields/Field.tsx), [DynamicForm](../src/components/ui/DynamicForm.tsx) and [DynamicFormDialog](../src/components/ui/DynamicFormDialog.tsx) handle labels, choices, errors and submission. [Shared CSS classes](../src/styles/layout.module.css) cover recurring layout and typography. Each view retains its responsive sizing.
- [Budget entry editing](../src/pages/invest-track/components/BudgetEntryDialog.tsx) covers quick presets, full entries and attachments. [Valuation history](../src/pages/invest-track/components/SnapshotTable.tsx) shares editing, numeric sorting and paging across portfolios and assets. The chart receives the complete chronological series.
- [Interview saves](../src/pages/interview/sessionWriter.ts) run in order. Autosave reads current answers when it runs. A failed completion permits the next autosave. Ordinary drafts omit status and feedback. This handles requests from one open session. Concurrent edits in other tabs still rely on server behavior.
- Body & Health keeps the manual activity total in Diet. The regression scenario covers replacing zero with 153 kcal, adding activity later and reviewing corrections or deletion.

## Production source by area

All tracked `.ts`, `.tsx` and `.css` files under `src/` count, including new shared modules, comments and blank lines. Tests, scripts, documentation, assets, dependencies and build output are outside the measure. The baseline has 386 source files and the final revision has 397. Negative savings show growth. The `app` row covers files directly under `src/` and `pages` covers files directly under `src/pages/`. Module rows correspond to individual page directories.

| Area | Before | After | Lines saved |
|---|---:|---:|---:|
| `app` | 606 | 357 | 249 |
| `api` | 2,351 | 2,015 | 336 |
| `auth` | 135 | 126 | 9 |
| `common` | 474 | 488 | -14 |
| `components` | 6,271 | 3,759 | 2,512 |
| `diagnostics` | 88 | 88 | 0 |
| `hooks` | 337 | 302 | 35 |
| `pages` | 1,461 | 843 | 618 |
| `canvas` | 626 | 331 | 295 |
| `cook-book` | 9,149 | 7,527 | 1,622 |
| `ebook` | 463 | 237 | 226 |
| `files` | 2,585 | 2,128 | 457 |
| `interview` | 1,925 | 1,190 | 735 |
| `invest-track` | 8,821 | 5,869 | 2,952 |
| `language-learning` | 1,499 | 1,024 | 475 |
| `logs` | 873 | 588 | 285 |
| `music-streaming` | 7,382 | 5,733 | 1,649 |
| `photo-library` | 2,883 | 2,244 | 639 |
| `pocket` | 531 | 357 | 174 |
| `projects` | 1,618 | 1,150 | 468 |
| `remote` | 2,280 | 1,799 | 481 |
| `shopping` | 1,352 | 810 | 542 |
| `spreadsheet` | 848 | 499 | 349 |
| `streaming-platform` | 2,927 | 2,262 | 665 |
| `styles` | 822 | 850 | -28 |
| `types` | 10 | 0 | 10 |
| `utils` | 233 | 210 | 23 |
| **Total** | **58,550** | **42,786** | **15,764** |

## Verification

- `npm run test:shared` passed 30 tests and `npm run test:fitness` passed 35. The shared suite also passed with the local timezone set to Europe/Warsaw and America/Los_Angeles.
- `node scripts/check-tv-diagnostics.cjs` passed its diagnostic queue and media buffer checks.
- `npm run build` passed. Vite warned about the 3,312.66 kB JavaScript chunk (939.87 kB gzip). Source line counts and delivered bundle size are separate measures.
- `npm run lint` reported zero errors and 26 warnings, comprising 17 hook dependency warnings and 9 Fast Refresh warnings. The lint scope excludes a separate linked worktree. No lint rules were disabled. All production TypeScript and TSX files are under 1,000 lines.
- TypeScript checked the test sources, including all 33 tracked E2E files. Playwright was not run locally. Browser behavior, backend integration and physical phone layouts still need validation in the appropriate test environment.

### Reproduce the comparison

Run the following from the frontend repository with its dependencies installed.

```sh
node scripts/frontend-size.cjs 0ff33b2 ca2b995
node scripts/frontend-size.cjs 0ff33b2 ca2b995 --json
node scripts/frontend-size.cjs 3f93fe2^ 3f93fe2
node scripts/frontend-size.cjs 7fb1461^ 7fb1461
```

Omit the second revision to measure tracked files on disk, including staged additions. The script reads source content directly. The baseline crossword file contains a NUL byte, so Git may omit that file from line-based diff statistics. Independent line counts from both Git archives matched the totals above.

## Change log

Each implementation task below has its own commit. CORE-98830 owns this report and the measurement script update.

| MCP task | Commit | Change |
|---|---|---|
| COOK-94116 | `48c10f5` | Use shared controls and clarify workout and nutrition layouts |
| CORE-98822 | `88d9f60` | Share layout primitives and track production source size |
| CORE-98823 | `55917b2` | Reuse typed CRUD clients and asset snapshots |
| CORE-98824 | `c26ad1d` | Share table bindings, fields and entity lists and retire unreachable widgets |
| CORE-98825 | `f85e6df` | Share mobile breakpoints, home shortcuts and paged loading |
| CORE-98826 | `2f65a27` | Use shared controls and name dialog in Canvas |
| CORE-98827 | `a14cdb2` | Share list creation and review dialogs in ebooks |
| FS-77356 | `dc5c9c9` | Share file icons, metadata and display formatting |
| INTER-0002 | `f9a6548` | Share interview question, configuration and coding lists |
| INVEST-93996 | `9685d87` | Consolidate wallet, property, vehicle and valuable asset lists |
| ENGLRN-94087 | `11c3dfd` | Share level selection in flashcards, quizzes and crosswords |
| LOGS-22579 | `253414a` | Reuse column visibility and field controls in logs |
| STRM-77523 | `c0d0633` | Share music metadata fields and playback clocks |
| PHOTO-0006 | `b2ce448` | Share album creation controls and photo placeholders |
| CORE-98828 | `a3fa58d` | Share Pocket lists and paged item requests |
| PWPO-5173 | `5460ff8` | Share project CRUD and task table filters |
| STRM-77524 | `ad55f51` | Share remote playback controls and seeking |
| PRSTAT-87210 | `661110c` | Share shopping configuration tables, forms and actions |
| CORE-98829 | `e4257bb` | Share spreadsheet creation, find dialog and grid mutations |
| STRM-77525 | `b8ed7ea` | Share streaming filter controls, poster uploads and playback time |
| CORE-98831 | `a106b0f` | Use one resource editor and shared paging bindings throughout |
| CORE-98832 | `ff031c9` | Share portfolio comparisons and snapshot history charts |
| CORE-98833 | `98be6b2` | Compose recurring text, panel and sizing styles across modules |
| CORE-98834 | `f39e9da` | Share login views and omit redundant control defaults |
| CORE-98835 | `b59c239` | Consolidate product search, media matching and selection updates |
| CORE-98836 | `3f93fe2` | Group related declarations in CSS modules |
| CORE-98838 | `6419fa8` | Fix mobile shortcuts, QR fields and shared dialog submission |
| CORE-98837 | `7fb1461` | Keep each short route definition together |
| CORE-98839 | `9efcbe3` | Reuse tabbed layouts and preserve accessible navigation |
| CORE-98840 | `eb4fe14` | Share field choices and range filters and retry failed metadata loads |
| FS-77357 | `ba6fae1` | Share upload and scan controls and retain confirmed receipt saves |
| INVEST-93997 | `f606517` | Share portfolio series, wallet charts and budget calculations |
| STRM-77526 | `bd21191` | Reuse playlist rows, metadata controls and audio transition cleanup |
| INTER-0003 | `7257792` | Save current interview drafts and serialize completion requests |
| INVEST-93998 | `3cf024e` | Share budget drafts and honor local dates for new entries |
| CORE-98841 | `bda75a1` | Lint the active checkout and clarify Playwright fixtures |
| INVEST-93999 | `1d101a9` | Share valuation editing and fix snapshot sorting and pagination |
| INTER-0004 | `ca2b995` | Share interview scoring controls and test recovery after failed completion |
