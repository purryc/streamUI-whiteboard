# Excalidraw chart canvas · 2026-12-07

## Scope and design context
- Use the official open-source `@excalidraw/excalidraw` React package as an editable canvas for the eight confirmed chart component families.
- Preserve the parent SVG deliverables. Recreate component semantics with native editable Excalidraw elements; do not flatten them into image nodes.
- User-approved appearance: light, professional, fine lines, blue selection. Audience: interaction designers and system architects.
- Implement local add/edit/connect/delete/undo/redo, persistence, JSON import/export and SVG export. Include an illustrative example diagram.
- Approved 2026-12-07 expansion: implement independent flowchart / meeting modes, bottom Live composer, shared BrowserDictation transport and a server-only Gemini analysis endpoint. Credentials stay outside source and bundles. No deployment or Git push.
- Preserve existing diagram data. Each mode owns its scene, history, transcript and async edits; switching does not restart Live. Stable speech fragments keep their originating mode. Manual edits take precedence over stale model output.
- Meeting notes contain only user-grounded ideas, with source references and protected manual edits. Native editable elements, reversible batches, local versioned project export and prior scene import remain required.

## Harmony light UI revision · 2026-12-07
- Use restrained HarmonyOS light materials, existing HarmonyOS Sans UI fonts, blue selected states, and a consistent icon adapter. Preserve user-created element styling.
- Keep native basic drawing tools always visible below the mode switch; retain shortcuts, native selection and image insertion. No node_modules edits.
- Remove the permanent composer footer. Put transcript history in More, listening state in Live, busy state inline, and actionable errors/retry only when needed.
- Prefer official HarmonyOS Symbol/OpenHarmony resources with source notices; custom missing glyphs must be labeled as drawn to match, not official. Bundle only needed resources.
- Verify keyboard tools, icons, accessibility, menus, reduced motion and desktop/tablet/narrow layouts.

## Incremental speech canvas revision · 2026-12-07
- Match Web lite's continuous visible feedback: flow speech is previewed as source-grounded provisional cards while ASR is still changing. Keep previews outside authoritative scene/history/export; revised or cancelled speech must not leave duplicate objects.
- Dispatch finalized speech promptly in bounded incremental requests with recent transcript/edge context. Complete steps may be applied while unresolved fragments wait; never fabricate links or consensus.
- Preserve mode ownership, source references, manual edit/undo protections, and retryable text. User pan/zoom stops automatic follow until Live is restarted; automatic follow never changes an inactive mode's viewport.
- Verify interim-only speech, later ASR correction/finalization, repeated segments, multi-batch generation, model failures, mode changes and camera visibility. Keep simulated ASR and live-model timing separate from physical microphone acceptance.

## Decisions pipeline · approved implementation
- Supersedes local transcript preview cards: every automatic scene mutation must come from streamed extraction plus an actual Decisions answer. No local semantic fallback.
- Use Gemini streaming extraction for text/spans/fields, OpenAI /v1/decisions with gpt-6-luna for completeness, type, action, reference and grouping. Credentials are server-only OPENAI_API_KEY / OPENAI_KEY_FILE and existing Gemini configuration; .env.local is never packaged.
- Stream model-confirmed transactions to native editable Excalidraw elements. Preserve per-object manual versions, source revisions, duplicate suppression, mode ownership and undo tombstones.
- Meeting preset: topic plus idea/fact/question/risk/decision/action. Only explicitly stated task owners/dates; no external task execution. v3 persists semantic records and leaves v2 and legacy backups intact.
- Directory extensions: src/stream-*.js and src/speech-scheduler.js own transport/state; scripts/live-*.mjs and credentials.mjs own server integration; scripts/decisions-* own current validation; src/camera.js owns viewport following; QA uses decisions-* names. Retire obsolete preview implementation and update checks to the real protocol.
- Validate model/provider failures honestly. Distinguish mock protocol tests, real provider timing and physical microphone acceptance. No push/deployment.

## Directory contract
- `src/`: app, native component factories and styles.
- `public/`: local SVG previews and self-hosted Excalidraw fonts.
- `scripts/`: asset synchronization and meaningful browser verification.
- `qa/`: screenshots and validation receipts. Test local-storage data must not replace the user's browser state.
- `dist/`, `node_modules/`: generated; exclude from source ZIP.
- Root: package.json/lockfile, Vite entry/config, README and license notices.

## Behavior
- Native element IDs and `customData.componentId/componentType` identify diagram objects for later speech edits.
- Grouped shapes must remain editable. Connectors use native arrow bindings.
- Every explicit programmatic user action must be undoable as one update. Preserve user positioning and content when adding objects.
- Autosave only to a namespaced local browser key; report storage failure honestly.
- Import validates the file; preserve the current scene on failure. Export must include image files if users add any through the native editor.

## Checks
- Pin the released package and verify the installed API rather than assuming unreleased master docs.
- Build, then browser-check all 8 insertions, text edit, binding after drag, undo/redo, local persistence and exports.
- Record actual limitations separately from design intent.

## Decisions delivery conventions
- Source packaging is an explicit allowlist. Include current Decisions checks and receipts; retain older batch/preview QA in the workspace as historical evidence, excluded from the current package. Never package .env.local, credentials, node_modules or dist.
- Conditions corrected in a later revision may replace model-owned edges only in the same candidate transaction, with manual versions and source origin checked.
- Native Excalidraw undo history survives mode switches but is not serialized across reload. Persist source revisions, semantic scene, object protection and tombstones; document the distinction.

## Sticky-note and toolbar revision · 2026-12-07
- Place the mode switch at the far left, aligned to the title's left edge, on the native drawing toolbar row. Preserve accessible, scrollable drawing tools on narrow screens.
- Meeting notes follow the supplied Miro reference: flat saturated pastel square paper, centered editable content, small semantic type at the bottom right. Type labels are native grouped text, separate from the body.
- Migrate existing meeting note presentation without changing wording, IDs, provenance, manual positions or user-chosen styles. Label anchors must follow native drag/resize, undo and SVG export.
- Use existing src and scripts directories; current visual QA artifacts use sticky-* names. No voice/model changes, push or deployment.

## GitHub source handoff · 2026-12-08
- User explicitly authorizes publishing this canvas as the independent GitHub project `streamUI whiteboard` (`streamUI-whiteboard`). This supersedes earlier no-push rules only for this source handoff. Default visibility is private; do not deploy.
- Create a separate checkout with `canvas/`, `components/`, `catalog.json`, root README/AGENTS/.gitignore. Preserve the existing application directory and unrelated parent repository edits.
- Use the explicit source-package allowlist. Exclude .env.local, real credentials, browser storage, recordings, node_modules, dist, archives and unrelated project content. Include portable configuration examples and startup instructions; verify clean installation/build and remote commit.
