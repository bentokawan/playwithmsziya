# Smooth Tracing, Dev Audio Fix, All-Device Compat — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make "Menulis Huruf" / "Menulis Hijaiyah" tracing feel smooth for kids, make audio play on `npm run dev`, and keep every screen usable on phone, tablet (on-screen keyboard), desktop and smart TV.

**Architecture:** Glyph strokes stay as coarse polylines in content files; `prepareGlyph` turns them into smooth dense paths (Catmull-Rom with corner detection). `TracingCanvas` feeds coalesced pointer events into the existing state machine and draws with smoothed paths. Audio fix is one effect removal in `AudioProvider`. Device work touches `index.html`, `Dialog`, and one new global D-pad focus hook.

**Tech Stack:** React 19, TypeScript, Vite 8, Vitest, CSS Modules. All commands run from `project/`.

**Spec:** User request 2026-11-29 (this thread):
1. Menulis huruf + menulis hijaiyah: tracing "terlalu kasar, tidak smooth" — make smooth; reshaping glyphs allowed.
2. Local (`npm run dev`) has no sound; deployed server has music/ambient/sfx.
3. Always compatible with all devices incl. smart TV and tablet; when the tablet on-screen keyboard opens, content must be scrollable so the field stays visible.

## Root causes found during planning

- **Tracing roughness:**
  - (a) Glyph curves are 5–9 point polylines, resampled linearly (`resamplePolyline`, step 2), so every curve is visibly angular.
  - (b) `onPointerMove` uses only the last event per frame; a fast finger jumps past `LOOKAHEAD_SAMPLES` and progress stalls, which feels like the ink "sticks".
- **No sound locally:** `src/main.tsx` wraps the app in `<StrictMode>`. In dev, React runs effect cleanups once after mount. `AudioProvider`'s cleanup effect calls `manager.dispose()` on the `useState` manager. That sets `disposed = true` forever, and every later `setScene`/`sfx`/`unlock` returns early. Production does no double-invoke, so the server has sound. The files themselves are fine: dev serves `/audio/music/home.mp3` with 200 and `audio/mpeg`, and range requests return 206.
- **Keyboard on tablet:**
  - `.dialog` has no `max-height` or `overflow`, so `ProfileEditor` (name input + avatar grid, inside `Dialog`) gets clipped under the keyboard with no scroll.
  - The viewport meta has no `interactive-widget`, so Android Chrome only resizes the visual viewport.

## Global Constraints

- Glyph coordinates stay in the logical 100×100 box; `glyphs.test.ts` bounds (10–90 for source points) must keep passing.
- Prepared (smoothed) samples must stay within 8–92 (Catmull-Rom overshoot allowance).
- Existing `tracing.test.ts` must pass unchanged, except constants that this plan renames.
- Respect `calmMotion`: no new animation runs when `calmMotion` is true.
- No new runtime dependencies.
- Every UI change must work on phone, tablet with on-screen keyboard, desktop, and smart TV (D-pad arrow keys + Enter).

## Review Focus

1. Intentional corners (L, M, N, A, E, k, digits 1/4/7) must stay sharp after smoothing, not turn into blobs. Test: corner point present in samples (Task 2).
2. Fast flick across a whole stroke on a tablet must still advance progress. Test: coalesced points advance further than the last point alone (Task 3).
3. Petualangan Labirin uses arrow keys. The D-pad hook must not steal them. Test: an event that is `defaultPrevented` or comes from inside `[data-arrow-keys]` is ignored (Task 6).
4. Dialog with the keyboard open: the focused input scrolls into view and the dialog itself scrolls. Test: `scrollIntoView` is called on `focusin` of an input (Task 5).
5. Dev StrictMode remount must not leave audio dead. Test: `dispose` is not called after a StrictMode mount (Task 1).

---

### Task 1: Audio works under StrictMode (dev)

**Files:**
- Modify: `project/src/app/providers/AudioProvider.tsx` (delete the `useEffect` that only calls `manager.dispose()`)
- Test: `project/src/app/providers/AudioProvider.test.tsx` (create)

**Interfaces:**
- Produces: nothing new. `AudioManager.dispose()` stays, for tests and manual teardown.

- [ ] **Step 1: Write the failing test** `AudioProvider does not dispose the manager on StrictMode remount`.
  - Spy `vi.spyOn(AudioManager.prototype, 'dispose')`.
  - Render `<StrictMode><PreferencesProvider><ContentProvider><AudioProvider><div/></AudioProvider></ContentProvider></PreferencesProvider></StrictMode>` with `react-dom/client` `createRoot` + `act`. Use the same wrapper order as `src/app/App.tsx`; check that file for the real order.
  - Assert `expect(spy).not.toHaveBeenCalled()`.
- [ ] **Step 2:** Run `npx vitest run src/app/providers/AudioProvider.test.tsx`. Expected: FAIL (spy called once).
- [ ] **Step 3:** Delete the dispose effect. Add the comment `// App-lifetime singleton: disposing here kills audio under StrictMode's dev remount.`
- [ ] **Step 4:** Run the test. Expected: PASS. Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Manual check: `npm run dev`, click once on the splash. Home music plays and button taps make sfx.
- [ ] **Step 6:** Commit `fix(audio): keep AudioManager alive under StrictMode dev remount`.

### Task 2: Smooth glyph geometry

**Files:**
- Create: `project/src/games/engines/tracing/smooth.ts`
- Create: `project/src/games/engines/tracing/smooth.test.ts`
- Modify: `project/src/games/engines/tracing/tracing.ts` (`prepareGlyph`, constants)

**Interfaces:**
- Produces:
  - `smoothPolyline(points: readonly GlyphPoint[], cornerDeg?: number /* default 70 */, perSegment?: number /* default 10 */): Point[]`
  - `tracing.ts` exports `SAMPLE_STEP = 1` and `LOOKAHEAD_SAMPLES = 30`. That is the same 30-unit reach as the old 15 × step 2.
  - `prepareGlyph` output shape is unchanged.

Algorithm (not determined by tests):
- Split the polyline at interior points whose turn angle is ≥ `cornerDeg`. Turn angle = angle between the incoming and outgoing direction vectors.
- A section with 2 points stays a straight segment.
- A section with ≥3 points becomes a centripetal Catmull-Rom spline (alpha 0.5) through all its points, with phantom end points reflected (`P-1 = 2·P0 − P1`). Emit `perSegment` points per span.
- Join the sections without duplicating shared corner points. Then `resamplePolyline(..., SAMPLE_STEP)`.

- [ ] **Step 1: Write failing tests in `smooth.test.ts`:**
  - `keeps endpoints`: first and last output points equal the input endpoints (±0.01) for `c` from `LATIN_LOWER_GLYPHS`.
  - `keeps sharp corners`: for `[[28,14],[28,86],[74,86]]` (L), some output point is within 0.5 of `[28,86]`.
  - `smooths curves`: for the `c` stroke, after `resamplePolyline` at step 1, the max turn angle between consecutive segments is < 12°. The raw polyline has > 25°.
  - `stays in bounds`: for every stroke in latin upper, latin lower, hijaiyyah and digits, all smoothed points are within [8, 92].
- [ ] **Step 2:** Run `npx vitest run src/games/engines/tracing/smooth.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `smooth.ts`. Change `prepareGlyph` to `resamplePolyline(smoothPolyline(s.points), SAMPLE_STEP)`; `resamplePolyline` must accept `Point[]`. Set `LOOKAHEAD_SAMPLES = 30`.
- [ ] **Step 4:** Run `npx vitest run src/games/engines/tracing src/content/glyphs src/games/menulis-huruf src/games/tebalkan-hijaiyyah src/games/menulis-angka`. Expected: all PASS.
- [ ] **Step 5:** Commit `feat(tracing): smooth glyph strokes with corner-aware Catmull-Rom`.

### Task 3: Smooth input and rendering in TracingCanvas

**Files:**
- Modify: `project/src/games/engines/tracing/TracingCanvas.tsx`
- Modify: `project/src/games/engines/tracing/TracingCanvas.module.css` (only if needed)
- Create: `project/src/games/engines/tracing/pointer.ts` and `pointer.test.ts`

**Interfaces:**
- Consumes: `pointerMove` from `tracing.ts` (unchanged).
- Produces:
  - `movePoints(e: Pick<PointerEvent, 'clientX' | 'clientY'> & { getCoalescedEvents?: () => Pick<PointerEvent,'clientX'|'clientY'>[] }, rect: Pick<DOMRect,'left'|'top'|'width'|'height'>): Point[]`
  - Returns logical 0–100 points: all coalesced events in order, or `[e]` when there are none or the API is missing.

- [ ] **Step 1: Write failing tests in `pointer.test.ts`:**
  - Fallback without `getCoalescedEvents` returns 1 point. With rect `{left:0,top:0,width:200,height:200}`, `{clientX:100,clientY:50}` becomes `{x:50,y:25}`.
  - With 3 coalesced events, returns 3 points in order.
  - With an empty coalesced list, falls back to `[e]`.
  - Add a `tracing.test.ts` case `coalesced points advance past a single far jump`. On the prepared L stroke, feeding samples[10], [20] … [60] one by one reaches progress ≥ 60. Feeding only samples[60] leaves progress at 0, because it is beyond the lookahead.
- [ ] **Step 2:** Run `npx vitest run src/games/engines/tracing/pointer.test.ts src/games/engines/tracing/tracing.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `pointer.ts`. In `onPointerMove`, loop `movePoints(e.nativeEvent, rect)` through `pointerMove`. Stop the loop when a stroke completes (call `syncDotUi` and `handleFinishCheck` once), then schedule one paint. Replace `toLogical` with `movePoints(...)[last]` for `pointerDown`.
- [ ] **Step 4: Rendering polish in `paint`:**
  - Extract `strokePath(ctx, pts, scale)`, which draws through midpoints with `quadraticCurveTo`. Use it for the track, the dashed guide and the fill.
  - Track width: `tol * 2.2 * scale`.
  - Fill width: `tol * 1.5 * scale`.
  - Draw the fill tip as a round cap at the current sample, so the ink head looks like a pen tip.
  - Keep the existing colours.
- [ ] **Step 5:** Run `npm test`. Expected: PASS. Then run `npm run build`. Expected: no errors.
- [ ] **Step 6:** Manual check: `npm run dev`, then play Menulis Huruf and Menulis Hijaiyah on mouse and on touch (Chrome DevTools device mode, iPad). Strokes look round, ink follows a fast swipe, and corners on E/L/M stay crisp.
- [ ] **Step 7:** Commit `feat(tracing): coalesced pointer input and curve rendering`.

### Task 4: Glyph shape review (huruf + hijaiyah)

**Files:**
- Modify: `project/src/pages/Kit/KitPage.tsx` (add a "Glyph sheet" section; dev-only route `/_kit`)
- Modify: `project/src/content/glyphs/latin-upper.ts`, `latin-lower.ts`, `hijaiyyah.ts` (only the points of glyphs that look wrong)

**Interfaces:**
- Consumes: `prepareGlyph` (Task 2).

- [ ] **Step 1:** In KitPage, render every glyph from `LATIN_UPPER_GLYPHS`, `LATIN_LOWER_GLYPHS` and `HIJAIYYAH_GLYPHS` as a 96px SVG. Draw each prepared stroke as a `<polyline>` and each dot as a `<circle r=4>`. Mark the stroke start with a small green circle and label it with the stroke number.
- [ ] **Step 2:** Open `npm run dev` → `/_kit`. Hand the sheet to the user and ask which glyphs look wrong. Hijaiyah candidates to check first:
  - `jim`, `hha` and `kha`: the top bar into the bowl is a sharp >70° turn, so it is now treated as a corner.
  - `sin`, `syin`, `shad`, `dhad`, `ain`, `ghain`, `fa`, `qaf`, `kaf`, `mim`, `nun`, `waw`, `ha`, `ya`.
- [ ] **Step 3:** Adjust points for the glyphs the user flags. Use more points on bowls, about 8–12 per curve, and none closer than 6 units apart. Keep the stroke order and direction (Arabic right-to-left).
- [ ] **Step 4:** Run `npx vitest run src/content/glyphs src/games/engines/tracing`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(glyphs): refine letter shapes for smooth tracing`.

### Task 5: On-screen keyboard: dialogs scroll, focused field stays visible

**Files:**
- Modify: `project/index.html` (viewport meta)
- Modify: `project/src/components/Dialog/Dialog.module.css`
- Modify: `project/src/components/Dialog/Dialog.tsx`
- Test: `project/src/components/Dialog/Dialog.test.tsx` (create, or extend it if it exists)

**Interfaces:**
- Produces: no API change. `Dialog` handles `focusin` internally.

- [ ] **Step 1: Write failing test** `scrolls a focused text field into view`.
  - Render an open `Dialog` containing `<input>`.
  - Stub `HTMLElement.prototype.scrollIntoView = vi.fn()` and `HTMLDialogElement.prototype.showModal` (jsdom lacks both).
  - Fire `focusin` on the input.
  - Assert `scrollIntoView` was called with `{ block: 'center' }`.
- [ ] **Step 2:** Run `npx vitest run src/components/Dialog`. Expected: FAIL.
- [ ] **Step 3: Implement:**
  - Viewport meta: `width=device-width, initial-scale=1.0, viewport-fit=cover, interactive-widget=resizes-content`.
  - `.dialog`: `max-height: calc(100dvh - var(--space-6)); overflow-y: auto; overscroll-behavior: contain;`.
  - `Dialog.tsx`: add a `focusin` listener on the dialog. When the target is `input`, `textarea` or `[contenteditable]`, call `target.scrollIntoView({ block: 'center' })` after 300 ms, so the keyboard has finished opening. If `window.visualViewport` exists, also re-run it on the next `visualViewport` `resize` while that element is still focused. Clean up both listeners.
- [ ] **Step 4:** Run the test. Expected: PASS. Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Manual check in Chrome DevTools, iPad Mini landscape, with the virtual keyboard shown through "Show on-screen keyboard" or a narrow height (~400px):
  - Players → edit profile: the name input is visible and the avatar grid scrolls.
  - Parents → reset confirm input: same.
- [ ] **Step 6:** Commit `fix(dialog): scrollable dialogs and keep focused field visible above on-screen keyboard`.

### Task 6: Smart TV / D-pad navigation

**Files:**
- Create: `project/src/lib/device/spatialNav.ts` + `spatialNav.test.ts`
- Modify: `project/src/app/App.tsx` (install the listener once)
- Modify: `project/src/games/petualangan-labirin/PetualanganLabirinRound.tsx` (add `data-arrow-keys` on its root)
- Modify: `project/src/design/global.css` (only if `:focus-visible` is missing for `button` and `a`)

**Interfaces:**
- Produces:
  - `pickNext(from: Rect, candidates: readonly { id: T; rect: Rect }[], dir: 'up'|'down'|'left'|'right'): T | null`, where `Rect = { x: number; y: number; width: number; height: number }`.
  - `installSpatialNav(root: Document): () => void`. It returns the cleanup.

`pickNext` rule:
- Only candidates whose centre lies strictly in `dir` from `from`'s centre count.
- Score = primary-axis distance + 2 × cross-axis distance. Lowest score wins.

- [ ] **Step 1: Write failing tests:**
  - `pickNext`:
    - 3×2 grid of 100×100 tiles at 120px pitch. From (0,0), `right` gives (1,0), `down` gives (0,1), `left` gives `null`.
    - From (1,1), `up` gives (1,0), not (0,0) or (2,0).
  - `installSpatialNav`:
    - With jsdom, two buttons with stubbed `getBoundingClientRect` side by side. ArrowRight on the first focuses the second.
    - An event already `defaultPrevented` changes nothing.
    - A target inside `[data-arrow-keys]` changes nothing.
    - A target that is `input` or `textarea` changes nothing.
- [ ] **Step 2:** Run `npx vitest run src/lib/device/spatialNav.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Focusable selector: `button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"]), input, select, textarea`. Exclude elements with zero size.
  - Scope the candidates to the topmost open `dialog[open]` if there is one, otherwise `document`.
  - Call `preventDefault` only when focus actually moved.
  - In `App.tsx`: `useEffect(() => installSpatialNav(document), [])`.
- [ ] **Step 4:** Run `npm test` and `npm run build`. Expected: PASS.
- [ ] **Step 5:** Manual check: `npm run dev`, keyboard only. Arrows move between home game cards and the top nav, Enter opens a game, and arrows still move the player in Petualangan Labirin.
- [ ] **Step 6:** Commit `feat(a11y): D-pad spatial navigation for smart TV remotes`.

---

## Final verification

- [ ] `npm test`, `npm run lint` and `npm run build` are all green.
- [ ] `npx playwright test` is green, if e2e covers the touched pages.
- [ ] Manual pass in DevTools at three sizes: iPhone SE portrait, iPad landscape with the keyboard, and 1920×1080 keyboard-only (TV).
