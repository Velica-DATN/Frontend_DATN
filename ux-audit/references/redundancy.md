# Redundancy and simplification

Compare intent, entity, outcome, permissions, context and side effects rather than names alone. Similar labels may hide distinct capabilities; different labels may lead to identical outcomes.

Classify each candidate:
- Exact duplicate: same intent, entity, outcome and role with no contextual benefit.
- Partial overlap: shared operations but different scope or workflow; identify shared core and distinct behavior.
- Information repetition: repeated metric or text with equivalent meaning and freshness.
- Intentional shortcut: repeated access reduces navigation cost or supports a different task context. Retain when useful.
- False positive: shared component appearance but distinct task, permissions or outcome.

Check navigation destinations, toolbar actions, settings, dashboards, search/filter controls, dialogs, duplicated forms, status indicators and repeated confirmations. Inspect handlers, route targets and service calls when source exists. Identical API calls alone do not prove duplicate UX.

For each candidate record both locations, equivalence evidence, differences, contextual value, decision and migration impact. Choose KEEP, REMOVE, MERGE, RELOCATE, RENAME, SIMPLIFY or REDESIGN. Do not remove shortcuts solely because another entry point exists. Preserve keyboard access, deep links, permissions and task completion. If merging controls, specify canonical location and transition plan. For ambiguous cases recommend user testing instead of deletion.
