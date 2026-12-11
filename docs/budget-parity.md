# KakiBudget parity pass (step 7)

Old checks in `KakiBudget/tests/run.mjs`, one row per check site (121 rows; the layouts loop rows stand for many runs, 221 in all). Nothing was run against Google. Done by reading old and new code plus Vitest; UI items marked "frame" still need the iPhone 17 frame and the phone.

**Summary:** 121 rows: **89 covered**, **21 not applicable**, **11 gaps**: 8 rows fixed (5 fixes F1-F5), 3 rows left (1 gap, G5).

**Gaps fixed** (all in `web/src/budget/`; tests in `lib/more.test.ts` and `lib/store.test.ts`):
- F1 Opening with a saved Sheet connection (or waiting changes) but no local data showed the sample instead of loading the Sheet: `startsInSample`.
- F2 A save the browser refuses (storage full or blocked) looked saved and was queued for the Sheet; now nothing changes and the form stays open with an error: `tryWriteRecords`, `SAVE_FAILED`, `BudgetHome.refuses` (expenses and funds).
- F3 Pressing Save or Enter twice could add two records: `saved` guard in `EntrySheet` and `FundSheet` (UI only, no unit test; check in the frame).
- F4 Delete confirmations for expenses and funds say the Sheet copy is deleted too when connected: `deleteEntryMessage`, `deleteFundMessage`.
- F5 The line under the Add form says "Saved locally first, then sent to your Sheet." when connected: `entrySaveNote`.

**Gaps left:**
- G5 Old micro-animations not ported: tap ripple, save spark burst, new-row highlight, counting numbers. The on/off setting and reduced-motion rules are ported. Cosmetic and tied to the KakiMizu look (D2): decide before 1.2.0.
- Also: limit, QR and preference saves still use the "could not save" banner, not a refused-save form error, and a failed preference save is not rolled back.

| Check | Status | Where / why |
|---|---|---|
| **** | | |
| app.js declares APP_VERSION | n/a | Old GitHub Pages cache guard; KakiMizu ships hashed Vite chunks and its own service worker |
| index.html version meta matches APP_VERSION | n/a | Old GitHub Pages cache guard; KakiMizu ships hashed Vite chunks and its own service worker |
| app.js URL carries the release version | n/a | Old GitHub Pages cache guard; KakiMizu ships hashed Vite chunks and its own service worker |
| style.css URL carries the release version | n/a | Old GitHub Pages cache guard; KakiMizu ships hashed Vite chunks and its own service worker |
| **** | | |
| New browser opens the labelled sample playground | covered | `startsInSample` + `.b-demo` banner in BudgetHome |
| Initial animations finish and release resources | n/a | No Budget animation layer (KakiMizu look, D2); see open gap G5 |
| Mobile home has no horizontal overflow | covered | budget.css phone layout; check in the iPhone 17 frame |
| Pointer press creates a contained ripple | gap, open | G5: ripple not ported |
| Button has a pressed scale | n/a | KakiMizu buttons (`cup`, `nav-btn`) replace Budget's |
| Add opens the native dialog | covered | `openAdd` opens `EntrySheet` (PanelSheet) |
| Sheet entrance is animated | covered | PanelSheet slide-in (shared KakiMizu sheet) |
| Dialog keeps its accessible name | covered | `PanelSheet label=` on every sheet |
| Category chip sets the category and pressed state | covered | `EntrySheet` QUICK chips, `aria-pressed` |
| Refund selection updates the save button | covered | `EntrySheet` `saveLabel` ('Save refund') |
| Sliding indicator stays inside its control | n/a | Segment control restyled (`b-seg`), no sliding indicator |
| Empty amount keeps the sheet open | covered | `EntrySheet.submit` validation error |
| Validation failure shows no success | covered | Returns before `onSave`; no toast |
| Commit updates the exact total immediately | covered | `budgetReducer` + `totals.test.ts` |
| Save locks after a successful commit | gap, fixed | F3: `saved` ref in `EntrySheet`/`FundSheet`, second submit ignored |
| Save closes the sheet | covered | `BudgetHome.save` `setSheet(false)` |
| Expense confirmation wording | covered | `BudgetHome.save` toast 'Expense added' |
| Success notification contains no amounts | covered | Toast text has no figures |
| Success uses the check treatment | n/a | Toast style is KakiMizu's (`b-toast`) |
| Celebration is the small six-accent burst | gap, open | G5: save spark burst not ported |
| Double submit + Enter adds exactly one record | gap, fixed | F3: same guard (each submit made a new id) |
| Sample edits never write real storage | covered | `demoDispatch` in memory; `refuses()` skips sample |
| Saved row is highlighted | gap, open | G5: no new-row highlight |
| Save feedback does not run indefinitely | covered | Nothing loops |
| Temporary animation elements are removed | n/a | No temporary animation elements exist |
| Editing keeps the record id | covered | `actions.putEntry` keeps `input.id`; `store.test.ts` |
| Edit recalculates the exact total | covered | Reducer upsert; `store.test.ts` |
| Edit confirmation wording | covered | 'Changes saved' |
| Cancelling delete keeps the form open | covered | `EntrySheet` 'Keep it' returns to the form |
| Confirmed delete updates totals | covered | `BudgetHome.remove`; `entry/del` |
| Delete offers Undo | covered | `remove` toast with Undo (7 s) |
| Undo restores the record | covered | `remove` undo re-puts the entry (re-queued for the Sheet) |
| Refund lowers net spending | covered | `totals.test.ts` (signed amounts) |
| Refund confirmation wording | covered | 'Refund recorded' |
| Budget saves the exact limit | covered | `plan.ts limitPatch` + `plan.test.ts` |
| Budget confirmation wording | covered | 'Plan saved' |
| Funds keep all-time arithmetic | covered | `totals.ts`, `PlanView` |
| Funds confirmation wording | covered | 'Funds recorded' |
| Funds do not change spending totals | covered | Funds kept apart from entries (`totals.test.ts`) |
| Privacy mode removes counting overlays immediately | n/a | No count-up animation exists |
| Privacy mode hides amounts | covered | `.amounts-hidden .sensitive` blur, eye button |
| Year-only record opens All-time Activity | covered | `BudgetHome.save` jumps to Activity, scope all |
| Search finds the year-only record | covered | `activity.test.ts` |
| No console errors (flows) | covered | Not run here; check in the frame |
| **** | | |
| In-app toggle disables motion | covered | `motionOn`, `.motion-off` (budget.css) |
| Toggle exposes its state | covered | MoreView motion toggle |
| reduceMotion saved in preferences, other fields kept | covered | `cleanPrefs` keeps unknown fields; `backup.test.ts` |
| reduceMotion stays out of expense records | covered | Own key `kakibudget.preferences.v2` |
| Disabling motion cancels animations | covered | `.motion-off *` animation: none (budget.css:345) |
| Motion setting survives reload | covered | Prefs saved by `useBudgetStore` |
| Motion off: sheet opens without animation | covered | budget.css:345 (if the sheet is portaled outside `.budget-app` this needs a frame check) |
| Motion off: save closes without waiting | covered | Save closes at once |
| Motion off: static confirmation still shows | covered | Toast shown regardless |
| Motion off: no particles or counters | n/a | None exist |
| OS reduced motion: no initial animations | covered | `systemReduced` via matchMedia |
| In-app toggle cannot override OS setting | covered | `motionLocked` |
| Setting explains the OS override | covered | `more.ts motionLabel` + `more.test.ts` |
| Live OS preference change is picked up | covered | matchMedia `change` listener in BudgetHome |
| Unknown preference fields are kept on save | covered | `cleanPrefs` |
| N opens Add | n/a | D3: keyboard shortcuts dropped |
| Phone: focus moves into the sheet without forcing the keyboard open | covered | PanelSheet; real keyboard behaviour only checkable on the phone |
| Turning on OS reduced motion cancels running effects | covered | `systemReduced` listener |
| Escape closes the sheet | n/a | D3: desktop keyboard |
| Focus returns to the page after closing | n/a | D3: desktop keyboard (PanelSheet shared) |
| / focuses search | n/a | D3: shortcut dropped |
| No console errors (preferences) | covered | Not run here |
| **** | | |
| Existing tracker does not open in sample mode | covered | `startsInSample` (`hasData`); `more.test.ts` |
| Storage failure keeps the form open | gap, fixed | F2: `BudgetHome.refuses` + `tryWriteRecords`; refused save returns an error to the sheet |
| Storage failure keeps the typed values | gap, fixed | F2: form is not closed or reset |
| Storage failure is explained | gap, fixed | F2: `SAVE_FAILED` text shown in the form |
| No success or celebration on failure | gap, fixed | F2: returns before dispatch, toast and queue |
| Failure rolls back data and totals | gap, fixed | F2: records written first; nothing dispatched if refused |
| Retry saves exactly one record | covered | Refused save does not set `saved`; retry saves once |
| Record survives reload | covered | `loadBudgetState`; `store.test.ts` |
| Reload keeps the record id | covered | Ids stored and reloaded |
| No console errors (persistence) | covered | Not run here |
| No Web Animations API: static fallback | n/a | No Web Animations use in Budget |
| Saving works without the animation API | n/a | Same |
| No console errors (no animation API) | n/a | Same |
| Saved connection without local data skips sample mode | gap, fixed | F1: `startsInSample` also checks saved connection and queue |
| Saved connection loads the Sheet copy on start | covered | `useSheetSync` flush on start; `sheet.test.ts` |
| **** | | |
| Start-up list request keeps the text/plain JSON contract | covered | `sheet.ts callSheet`; `sheet.test.ts` |
| put sends the original entry shape | covered | `opFromAction`; `sheet.test.ts` |
| Sheet copy received the new expense | covered | `queueAction` after dispatch |
| Save toast does not claim the Sheet was updated | covered | Toast detail is generic |
| Delete sends del with the id | covered | `opFromAction` entry/del |
| putFund sends the original fund shape | covered | `opFromAction` fund/put |
| Removing funds sends delFund | covered | `opFromAction` fund/del |
| Budgets are never sent to the Sheet | covered | Prefs actions give no op |
| Offline save is queued with the put shape | covered | `queueOperation`; `sheet.test.ts` |
| Offline save is local-first | covered | Store saves before queueing |
| Status shows changes waiting | covered | `statusLabel` 'N changes waiting' |
| Queue flushes when back online | covered | `online` listener in `useSheetSync` |
| Unreadable sheet rows are skipped and reported | covered | `normalise(lenient)`; 'Synced · N row skipped' |
| Skipped rows are not stored locally | covered | `applyRemote` uses cleaned rows |
| No console errors (sync) | covered | Not run here |
| Non-Apps-Script links are rejected without a request | covered | `configProblem` |
| Both copies non-empty: asks which copy to keep | covered | `inspect` 'choice'; `SyncSheet` |
| Choosing the Sheet copy loads it | covered | `finishConnect('sheet')` |
| Connection saved | covered | `SYNC_KEY` written first |
| No console errors (connect) | covered | Not run here |
| Sample records never reach the Sheet or the queue | covered | `disabled()` + `dispatch` skips sync in sample |
| **** | | |
| Old-format backup imports month-only, zero and refund rows | covered | `normalise`; `backup.test.ts` |
| Import sends replace to the Sheet | covered | `queueAfterReplace` |
| JSON backup has the data and no connection secrets | covered | `buildBackup` |
| CSV export includes all rows and no secrets | covered | `toCsv` |
| Search across all time works | covered | `filterActivity` |
| Category filter works | covered | `filterActivity` |
| No console errors (data) | covered | Not run here |
| **** | | |
| view fits at each width (5 views x 9 widths) | covered | Phone widths 320-430 by CSS, to check in the frame; 600+ is not a target (D3) |
| view content clears the bottom nav (5 x 9) | n/a | No bottom nav: page row is at the top; Add sits above the blur zone |
| Expense sheet fits at each width (9) | covered | PanelSheet scrolls; check in the frame |
| Save button reachable at each width (9) | covered | Same |
| Desktop uses the sidebar instead of the bottom nav | n/a | D3 |
| Insights reachable from the desktop sidebar | covered | Reached from More (`InsightsView`) |
| Mobile bottom nav is Home / Activity / Add / Plan / More | n/a | D1: top row Home / Activity / Plan / More, Add button above blur |
| No console errors (layouts) | covered | Not run here |
