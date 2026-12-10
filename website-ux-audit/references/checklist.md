# Full audit checklist
For every applicable item record evidence and status; do not mark pass without inspection.

| Area | Checks |
|---|---|
| Product fit | Clear purpose, role-specific goals, task relevance, onboarding, first-use guidance, feature discovery |
| Information architecture | Grouping, naming, hierarchy, taxonomy, depth, breadcrumbs, cross-page consistency, orphan pages |
| Navigation | Active state, back/forward, deep links, menu overflow, mobile menu, preserved context, predictable destinations |
| Redundancy | Duplicate actions, repeated metrics, overlapping modules, synonyms, duplicate filters, conflicting sources of truth, useful shortcuts |
| Cognitive load | Competing CTAs, excessive decisions, dense text, unnecessary fields, progressive disclosure, recognition over recall |
| Visual hierarchy | Primary action prominence, typography, spacing, alignment, contrast, grouping, scanability, consistent grid |
| Design system | Tokens, variants, button semantics, icons, forms, tables, dialogs, light/dark themes, consistency across roles |
| Interaction | Hover, focus, pressed, disabled, selected, keyboard, touch, drag alternatives, feedback, undo, cancellation |
| Forms | Labels, required fields, defaults, autocomplete, input types, validation timing, inline errors, preserved input, duplicate submission, confirmation |
| Search | Relevance, typo handling, no results, loading, query persistence, clear/reset, keyboard, filters and sorting |
| Data tables | Column clarity, units, sort indicators, pagination, selection scope, bulk actions, overflow, empty states, export expectations |
| Workflow | Task completion, prerequisites, needless steps, dead ends, backtracking, interruptions, draft recovery, handoffs |
| System states | Loading, skeleton, empty, partial data, error, offline, timeout, retry, success, permission denied, expired session, 404 |
| Accessibility | WCAG 2.2 AA applicable criteria, semantic structure, accessible names, contrast, keyboard, focus, reflow, zoom, screen reader, motion, target size |
| Responsive | Narrow and wide screens, orientation, touch, text scaling, overlays, sticky elements, virtual keyboard, horizontal overflow |
| Content | Plain language, consistent terminology, actionable errors, dates/time zones, currency, truncation, localization, pluralization |
| Trust | Transparent consequences, consent, privacy expectations, clear costs, cancellation, no deceptive defaults or obstructive patterns |
| Authentication | Login, signup, recovery, session expiration, redirect, accessible authentication, clear role restrictions |
| Performance | LCP, INP, CLS, loading feedback, slow network, long tasks, repeated requests, layout shifts, interaction delays |
| Reliability | Browser console errors affecting tasks, broken links, failed requests, stale data, concurrent updates, retry behavior |
| User control | Undo, cancel, escape, dismiss, editable settings, destructive confirmation, non-lossy navigation |
| Compatibility | Supported browsers, input modes, locale, assistive technology and device differences |
| Business rules | Trace task outcomes to SRS, permissions and state transitions; flag ambiguous requirements separately |

Apply Nielsen heuristics: status visibility, real-world language, control, consistency, error prevention, recognition, efficiency, minimalism, recovery and help. For each task ask whether users know the goal, notice the action, associate it with the goal and understand feedback. Do not infer actual confusion from visual density alone.
