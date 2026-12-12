# Make the next score worth chasing

## Goal
Make the saved score to beat obvious and let players start another attempt with one deliberate action. Keep this a small replay improvement, not a new game mode or a redesign of gameplay.

## Product review

**Decision: hold scope.** The existing playtest group asked for another round to beat their shared score and could play independently. They have not yet been observed returning on another day without prompting. These changes strengthen the reported replay hook; they do not establish repeat demand.

Confirmed from code and browser inspection:
- Home offers Play and Pick a Topic, but does not display a saved score target.
- Results already show a personal-best comparison, below the rank and three detailed statistics.
- Regular Play Again creates a fresh game directly.
- Topic Play Again returns to the topic form with the topic and difficulty retained; Start Round requires another action.
- Scores and ranks use one shared best across regular and topic games, saved on the current device rather than under a named group account.

**Success:** players identify the target without opening Progress and replay without re-entering choices. Observe another-day play during the agreed two-week test without reminders.

## Design review

**Assessment:** 6/10 for the current replay hierarchy; target 9/10 for this proposal. These are design judgments, not measured user results. A 10 requires independent group observation and couch-distance checks on a physical TV.

Preserve the purple space identity, Sora/Manrope typography, centered 16:9 stage, 5% safe area, and fluid reduced-motion-safe decoration. Do not change the question screen or answer layout.

### Home
- When a best is saved, replace the generic tagline with a compact, prominent “Score to beat” value and a short “Best on this device” caption.
- Keep the current first-visit presentation when no score exists. A saved zero is still a real score, not an empty state.
- Keep Play focused on entry. Do not add instructions, extra icons, a new menu, or a group-name form.

### Final score
Put the replay decision ahead of detailed statistics:

```text
                  FINAL SCORE
                     4,800
             200 points to match your best
                Score to beat: 5,000

          [Play Again]   [Progress]   [Home]
```

Numbers are illustrative test fixtures, not actual player records.

- Below the previous best: show the exact gap to match it; “Score to beat” makes clear that beating the record requires exceeding it.
- Equal to the previous best: say “Best score matched,” not “0 points away” or “New best.”
- Above it: say “New best” and show the improvement against the pre-game best.
- First completed score: say “First score set,” including a zero score. Do not invent a previous target.
- The next target is the latest saved best. If saving fails, keep the result visible, retain Retry Save, and do not present the provisional result as a saved device record.
- Keep the earned rank as a small secondary line. Move the existing streak, bonus, and category breakdown to a Stats tab inside Progress; preserve Scores and Ranks.
- Keep Play Again focused; all actions must be reachable with arrows and Enter. Escape from Progress restores the final view and replay focus.
- Enlarge the tiny phone result labels observed at 411 × 770 while preserving the TV-safe stage and app-wide aspect-ratio rule.
- Let the score animation finish decoratively; buttons and accurate accessible score text must be available immediately. No automatic replay countdown.

### Topic replay
- Play Again means “write another fresh round using this topic and difficulty,” not “reopen setup.” Show the existing writing status immediately after activation.
- Provide Change Topic as a separate secondary action on topic results; it opens the editable form without starting generation.
- Reuse the existing Cancel, Try Again, and Home recovery controls. Cancel returns to an editable, prefilled form and must not automatically restart generation.
- Preserve existing topic exclusions, ten-question validation, scoring, ranks, and the 120-second topic clock.

## Engineering review

### Boundaries
- This is a frontend replay flow and presentation change. No new accounts, cloud tables, storage keys, leaderboard, score bucket, paid feature, or reminder system.
- Preserve the existing shared best for regular and topic games. Do not claim these are format-matched comparisons or authenticated group records.
- Do not change point awards, rank thresholds, bank selection, topic history semantics, AI prompts/models, or question timing.

### Implementation order
1. **Comparison and completion:** add a pure replay-summary utility, preserve pre-record/legacy comparisons, and make save retry reload current aggregates idempotently.
2. **Topic replay:** add a validated one-use replay token, synchronous request lock, and complete cancellation checks before connecting automatic entry.
3. **Results:** promote target/gap, add topic-only Change Topic, and move details into Progress → Stats. Preserve Scores/Ranks and completion deduplication.
4. **Home/layout:** display the saved target and adjust only Home/result styles, preserving focus.
5. **Verification:** run rule tests and browser checks, then review fresh build checks before considering publishing.

### Technical details
Relevant existing files:
- `src/pages/Home.tsx`: saved target presentation.
- `src/pages/GameOver.tsx`: result comparison, Progress views, action choices.
- `src/pages/TopicRound.tsx`: explicit replay entry and generation/cancellation lifecycle.
- `src/utils/gameSession.ts` and `src/utils/topicRound.ts`: existing fresh-game initialization; reuse rather than fork.
- `src/utils/lifetimeStats.ts`, `src/utils/scoreHistory.ts`, and `src/types/game.ts`: existing score snapshot, legacy compatibility, and records.
- `src/index.css`: narrowly scoped Home/result styling.
- Existing Bun tests beside the score/game/topic utilities: add comparison and replay rule coverage there.

Use recorded `previousBest` for reopened games, not updated `highestScore`; never re-record for copy. Cache original comparisons in memory by game ID. Persistence keeps eleven records and lacks prior-score-existence metadata: use neutral feedback when an older comparison cannot be reconstructed. No format expansion or numeric sentinel.

Separate original comparison, durable target, and pending result. Recognize valid records/recent scores/completed-game evidence or a positive legacy best, not legacy round counts alone. Retry Save must reload current statistics through a game-ID-aware completion operation, preserving intervening games and ranks.

Map a short-lived in-memory replay token to normalized topic/difficulty. Atomically consume it on entry and replace history state with ordinary prefill. Missing/invalid/consumed/reload-lost tokens show the form without generating. No new route or storage key. Change Topic and gameplay recovery remain form-only.

Reuse one generation function with explicit parameters and a synchronous lock. Check request ownership after every await, including error-body parsing, before status changes, freshness writes, or navigation. Old requests cannot unlock newer ones. Cancel/unmount invalidate ownership; Cancel releases its lock and focuses Topic. Retry is deliberate and needs no replay token. Preserve accepted-batch topic history.

## Acceptance checks

### Pure-rule tests
- First score of 0 and first score above 0 have no fabricated previous best.
- With a previous best of 5,000, a result of 4,800 has a 200-point gap to match; 5,000 is a tie; 5,200 is a 200-point improvement.
- Zero-score history and legacy positive bests remain recognizable.
- Reopening preserves available comparisons without duplicate completion; missing historical snapshots produce neutral feedback.
- Failed saves do not claim a saved best; retry saves once without overwriting a newer game.
- Regular replay and topic replay each create a fresh identity and zero score; preserve their current round counts and topic settings.
- Invalid replay input falls back to the editable form without sending a request.
- A replay token is usable once only; consumed or reload-lost tokens cannot start generation.

### Browser checks
- Home with no scores, a saved zero, and an existing record; Play retains focus.
- First, below-record, tied, new-record, and failed-save result screens; immediate Play Again access even while the score animates.
- Progress → Stats/Scores/Ranks navigation, Escape, and return focus.
- Regular replay, including preload failure and Retry.
- Topic replay sends exactly one request with the same cleaned topic, difficulty, and existing exclusions; Change Topic sends none.
- Cancel/retry, rapid activation, late success/parsed errors, and Back/Forward cannot duplicate requests or apply stale freshness/navigation. Cancel focuses Topic; failure focuses Try Again.
- A completed topic replay still contributes to shared scores and ranks.
- At 1280 × 720, 1280 × 1800, and 411 × 770: no clipping, clear focus, long Stats categories, and reduced motion.
- Use simulated edge cases plus one live topic replay; label their evidence separately.

Physical-TV and real-remote testing remains a separate manual check; it is not available in this workspace. The replay experiment remains the evidence test for another-day demand.

## Out of scope
Live in-game target tracking, new scoring rules, separate mode records, online group accounts, leaderboards, sharing, notifications, new question imports, pricing, full question fact-checking, and a global mobile-layout redesign.
