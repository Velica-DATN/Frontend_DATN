---
name: visual-ui-review
description: Review existing website or application screens for visual clarity, scanability, professional polish, dense tables, visual grouping, hierarchy, meaningful color, typography, spacing, alignment, contrast and component consistency. Use for quick visual critiques of screenshots, rendered pages or frontend components, especially cluttered dashboards, admin panels, forms and data-heavy interfaces. Keep the review lightweight and separate from full business or functional audits.
---
# Visual UI Review

## Workflow
1. Identify the target screen, its primary task and audience from available context. Review screenshots or rendered pages first; inspect relevant CSS/components only to locate causes. If only source is available, mark visual findings as provisional. Never claim to have seen an unavailable screen.
2. Inspect the whole screen at normal zoom, then individual regions. Ask whether a reader can identify the page purpose, primary action, important data and current state within a brief glance. Treat this as a heuristic, not a measured user study.
3. Review the checklist below. For multiple pages, compare shared patterns; report repeated issues once with affected locations. Default to a quick review of requested screens, not a full route crawl. If available, check one narrow viewport and both supported themes.
4. Rank the most impactful findings first. Prefer small, targeted adjustments that preserve functionality, established design tokens and information needed for the task. Do not redesign or edit code unless requested.

## Checklist
- Hierarchy: distinguish page title, section headings, primary actions, key values, secondary metadata and helper text. Avoid making every element equally prominent.
- Grouping: use proximity, whitespace, alignment, subtle surfaces or separators to make related information apparent. Avoid nested cards and unnecessary borders.
- Density: retain useful information for expert workflows; reduce repetition, oversized headers, unnecessary labels and competing controls. Do not confuse compactness with clutter.
- Typography: inspect readable sizes, line heights, weight hierarchy, wrapping, truncation and consistent numeric formatting.
- Color: reserve accent colors for meaningful emphasis and semantic states. Use consistent status mapping and text labels; never rely on color alone. Neutral surfaces are valid when hierarchy is clear. Avoid arbitrary rainbow badges.
- Spacing and alignment: inspect consistent gutters, padding, baselines, column alignment and section rhythm. Prefer existing spacing tokens.
- Components: compare buttons, inputs, badges, cards, menus and states for consistent shape, size, emphasis and interaction affordance. Avoid excessive shadows, gradients, pills and decorative icons.
- Professional finish: look for clipping, awkward wrapping, uneven spacing, inconsistent labels, placeholder content, misaligned controls and unfinished loading/empty/error states. Judge task fit rather than aesthetic trends.
- Contrast: check readable text and meaningful controls in each available theme. When measurable, use WCAG AA contrast targets: 4.5:1 normal text, 3:1 large text and applicable non-text UI boundaries. Do not claim compliance from appearance alone.
- Responsive: inspect overflow, clipped actions, cramped controls and reading order. Preserve access to necessary information.

## Dense data tables (priority)
- Default to a narrow first data column labeled STT (Vietnamese) or No. (English) for administrative record lists, especially paginated or dense tables. Place selection checkboxes before it when needed. Use muted, readable tabular numerals and consistent alignment. Omit row numbers for small summary tables, matrices or lists where they add no value; explain the exception.
- Number rows by their position in the current filtered and sorted result, not by database ID. For one-based page numbers and zero-based row indexes, compute `(page - 1) * pageSize + index + 1`; for offset pagination, use `offset + index + 1`. For cursor pagination, use a known cumulative offset or explicitly label page-local numbering; never invent global positions. Recompute after sorting, filtering or page-size changes. Verify page 2 of a 20-row page starts at 21. Do not use row numbers as stable identifiers or selection keys.
- Identify the key identifier column, primary values, secondary metadata, statuses and row actions. Establish a readable left-to-right order for the locale and task.
- Differentiate header from body with weight, subtle background or divider. Keep headers aligned with values; right-align comparable numeric values and use tabular numerals where appropriate.
- Check whether readers can track rows across wide tables. Consider subtle zebra striping OR horizontal separators, plus hover/focus/selection states where useful. Do not require both or add heavy gridlines everywhere.
- Group related columns using spacing or restrained separators. Use sticky headers or key columns only where long/wide tables justify them; verify they do not obscure content.
- Show status with consistent text and restrained semantic badges when scanning benefits. Do not color every cell. Keep primary identifiers prominent and secondary metadata quieter without sacrificing contrast.
- Keep row height consistent where practical. Preserve access to truncated values via accessible detail or expansion. Avoid hiding task-critical fields.
- Reduce repeated row actions by grouping low-frequency actions, while keeping frequent actions discoverable. Preserve keyboard access and visible focus.
- Check toolbar alignment, filters, sort indicators, selection, pagination and empty/loading/error states. Distinguish selected, hovered and disabled rows.
- Example: a 12-column admin table with identical text weights and no row separation may benefit from a tinted header, subtle row dividers, bold identifiers, quieter metadata and labeled status badges. Confirm against the actual screen; lack of color alone is not a defect.

## Output
Return a concise report in the user's language:
- Overall assessment: clear / needs refinement / visually cluttered, with evidence and scope.
- Findings table: location | observed issue | user impact | priority (high/medium/low) | specific fix.
- Top three improvements, ordered by impact.
- Untested areas and evidence limitations.

If requested, provide a heuristic score out of 100 using hierarchy/grouping 25, scanability/density 25, typography/spacing/alignment 20, color/contrast 15, consistency/polish 15. Score only observed categories; report coverage and avoid implying measured user satisfaction. No score when evidence is inadequate.

Do not perform a full SRS, backend, performance or accessibility compliance audit by default. Do not invent screenshots, measurements, user feedback or findings. Preserve product behavior; recommend visual changes first.
