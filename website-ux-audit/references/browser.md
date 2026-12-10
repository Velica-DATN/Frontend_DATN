# Browser protocol
- Prefer existing Playwright/browser tooling and test environment. If unavailable, inspect static evidence and label runtime checks blocked.
- Discover actual supported routes; avoid unbounded crawling and external links. Use representative IDs for dynamic routes. Record exact scope and exclusions.
- Default viewport samples: 360x800, 390x844, 768x1024, 1024x768, 1440x900; add 320 CSS px reflow and 200% text zoom checks where applicable. These are audit samples, not device market data.
- Test keyboard-only Tab/Shift+Tab, Enter, Space, Escape and appropriate arrow keys. Check focus order, visibility, trapping and restoration. Test touch and pointer separately when available.
- Inspect default, hover, focus, disabled, loading, empty, error, success, long text, large datasets, permissions and session expiry where relevant. Simulate failures only in authorized test environment.
- For each role, select primary tasks from requirements and available usage data. Record preconditions, steps, expected outcome, observed outcome, clicks/steps, backtracks, blockers, and evidence. Do not call agent timing human task time.
- Check direct links, refresh, browser history, multi-tab behavior and interrupted tasks. Stop before irreversible or external side effects unless authorized.
- Capture screenshots with route, role, viewport and state in filename; redact personal data, secrets and tokens. Save relevant console/network evidence without sensitive payloads.
- Compare screenshots and DOM with code paths; cite file and line where available. Record browser version and build. Retest failures to distinguish transient issues.
