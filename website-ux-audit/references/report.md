# Report format

Write FINDINGS.md with the following sections. Include screenshots only when actually captured; use stable relative paths. For code evidence include file and line or symbol. For screenshot-only evidence identify image and region.

## Scope and evidence
Product, roles, goals, audit mode, available inputs, assumptions, constraints.

## Summary
Top root problems, severity counts, optional heuristic score and assessed dimensions. Distinguish observed findings from hypotheses.

## Coverage
| Route/screen | Role | Task/state | Evidence | Status | Gap |
Statuses: tested, static-only, blocked, excluded, pending. Report tested/identified routes and states separately. Do not claim exhaustive coverage when unknown routes remain.

## Cross-page overlap
| ID | Location A | Location B | Shared intent/outcome | Distinction/context | Decision | Evidence |
Include intentional shortcuts and false positives when they matter to removal decisions.

## Prioritized findings
| ID | Severity | Confidence | Location | Problem | User impact | Evidence | Action | Effort |
Effort is an estimate (S/M/L/unknown), not measured delivery time. Group repeated symptoms by root cause. For each P0/P1 and nontrivial merge, add reproduction, expected vs observed behavior, affected roles, concrete recommendation, dependencies, risks and acceptance criteria.

## Proposed information architecture and flows
When relevant, show current vs proposed navigation tree, canonical locations and task steps. Count steps only for clearly defined flows. State assumptions behind proposed counts. Preserve required role-specific behavior.

## Action plan
Order fixes by severity, confidence, dependencies and effort. Separate quick fixes from structural work. Specify what to keep as well as remove. List unanswered questions and recommended real-user validation. Await approval before editing.

## Example (illustrative, not evidence)
UX-001: Settings and profile expose identical account-edit forms. If same fields, permissions and outcomes are verified, MERGE into canonical account settings while retaining a contextual profile shortcut. Acceptance: both entry points reach the same form, permissions remain intact, and no duplicate form implementation remains.
