# Verification record

Checked on 14 December 2026 using Node.js 26.15.0 and the published AI Connect packages 0.1.23. The upstream bug report separately reproduces current main at version 0.1.24, commit caa4a0df97bade43823c468c3da6c7fb9ca807e2.

## Automated checks

- `npm audit --audit-level=high`: passed, zero vulnerabilities reported.
- `npm run build`: passed TypeScript checking and the Vite production build. Vite warns that the main JS chunk exceeds 500 kB; the app includes the SDK's connection and chat UI. PDF and MCP support are emitted as separate lazy chunks by the SDK.
- `npm test`: seven tests passed, zero failed.

The SDK integration test uses the real published `runConversation` and a scripted `ProviderSession`: three tool calls read an incident, search the runbooks and read a runbook, then the final response streams. It asserts that tool results reach the subsequent session request. This verifies the application's contract with the SDK, not model quality or a live provider connection.

Other tests cover search ranking and empty results, missing records, malformed and extra arguments, aborted reads, immutable tool definitions, cross-record consistency, and deterministic Markdown brief contents.

## Live browser checks

On https://leanstix.github.io/incident-atlas/ in Brave:

- Loaded the production app and switched from INC-1042 to INC-1044.
- Opened the runbook tab and verified the PostgreSQL checks and recovery criteria.
- Searched for `websocket reconnect`: one runbook found, RB-003.
- Searched for an unmatched word: explicit empty state appeared. Clear search restored four runbooks.
- Clicked Investigate with my AI without a connected account: the question remained visible and the SDK showed AI Wallet installation and OpenRouter sign-in choices; it did not invent an answer.
- Opened and closed the Connect your AI dialog, and reset the queued question with New chat.
- Inspected the phone layout at 390 × 844: document width 375 CSS pixels (scrollbar excluded), no horizontal page overflow. Restored the normal viewport afterward.
- Clicked Export brief; no browser error was recorded. The test harness could not retrieve the download through its download-event API, so file transfer is not claimed as an independently verified browser result. Brief contents are covered by unit tests.
- Browser error-log inspection after these interactions returned no errors.

The first GitHub Actions verification job passed. Its initial deployment failed because Pages was not yet enabled. After selecting GitHub Actions in Pages settings, rerunning the failed deployment succeeded and the live page loaded.

## Remaining external steps

No live model round trip has been tested: the test browser has no connected AI Wallet or OpenRouter account. Use your own account to check the provider response and evidence citations before treating this as a fully verified AI demonstration.

The SDK fix for [issue #576](https://github.com/tensorpass/aiconnect/issues/576) was submitted upstream as [PR #593](https://github.com/tensorpass/aiconnect/pull/593) on 15 December 2026, with head commit 3a8e03ccc047542a86397021c388ef4e5f9d9379. The earlier fork-only draft was closed in favor of the upstream PR. Seven new regression tests fail against the original code; all 11 attachment tests and the full suite of 1,551 SDK tests pass with the fix. Lint, typecheck, build and the high-severity audit threshold pass. The SDK dependency tree has one low-severity minimatch advisory; the demo's separate dependency audit found none.

PR #593 is open and mergeable, with two independent peer approvals still required before maintainer consideration. The issue was not marked accepted at submission; this is stated in the PR. No acceptance, peer review or merge is claimed. The demo continues to use published AI Connect 0.1.23.
