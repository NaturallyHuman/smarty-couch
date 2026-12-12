# TV-test design refinements
- [x] Enlarge compact topic controls and Progress labels/actions while preserving TV geometry.
- [x] Show the actual topic and difficulty on topic results without adding a replay confirmation.
- [x] Verify 1280×720/1800 and 390/411px layouts, long topics and scrollable details, visible remote focus, save recovery, and 58 regression tests.

# Replay experience
- [x] Add accurate saved-target comparisons and safe score-save retry.
- [x] Add one-use direct topic replay with cancellation and request ownership.
- [x] Promote targets on Home/results and move details into Progress.
- [x] Verify 58 regression tests, replay/error races, long-category TV/phone layouts, and one real ten-question AI replay scoring 4,950.

# QA
- [x] Test topic completion, scoring, ranks, history, and replay (4,950-point topic run; two shortened bank games verify previous scores and three difficulty levels).
- [x] Test pause/quit, loading failures, retry, cancellation, direct-link recovery, and failed-score save retry.
- [x] Check desktop, TV-sized browser, phone, reduced motion, and published home/credits; verify real bank play and a deployed ten-question AI round.
- [x] Fix topic loading/cancellation focus and pause-menu remote navigation; rerun browser checks, 42 regression tests, and clean build checks.

# Release preflight
- [x] Resolve the three import review findings and verify live question cleanup (1,155 questions; older question IDs preserved).
- [x] Run automated checks and desktop, TV, and phone smoke checks (42 tests, clean build, changed-screen lint, real question scoring and remote credits scrolling).
- [x] Check security before release (basic scan reports no findings; deep code analysis not run).

# Player ranks
- [x] Add persistent completion, personal-best, and streak rank rules with tests.
- [x] Show unlocked ranks and next milestones on the final score screen with remote navigation.
- [x] Verify the completed-game flow, persistence, and TV layout.

# AI topic trivia
- [x] Add topic and difficulty entry, a generated ten-question round, and topic-round playback with replay on the same topic.
- [x] Avoid repeating questions already asked on a topic.
- [x] Verify a real generated round, scoring, replay and TV/phone layout.

# Question freshness
- [x] Serve unseen bank questions first, record only questions actually shown, and bring back the longest-ago questions first once the bank is used up.
- [x] Grow the bank from 100 to 200 questions per difficulty (600 total) and add Geography, Music and Technology categories.
- [x] Import a filtered public trivia batch, skip existing questions, and retain source/license attribution.
- [x] Verify expanded-bank gameplay and source credits (37 tests, imported-question scoring, remote navigation, and phone fit).

# Fluid motion
- [x] Add a moving starfield backdrop, eased screen changes, question and answer entrances, D-pad result and streak feedback, score count-up and staggered results.
- [x] Verify answers, scoring, fixed D-pad, TV/phone fit and reduced motion in real playthroughs.

# Gameplay animation
- [x] Add answer-selection reactions, correct-answer motion, and shared round-completion celebrations.
- [x] Verify real answer feedback, stable arrows, unchanged progression, and reduced-motion behavior.

# Approved design refinements
- [x] Verify existing cumulative score with known correct answers.
- [x] Add fixed-anchor responsive answers, longer feedback, direct replay, previous scores, and readable rank tracks.
- [x] Add preload retry and save-failure recovery.
- [x] Verify timing rules, result history, remote flow, long-text geometry, and reduced motion.
- [ ] Verify Android TV emulator and real remote/couch-distance readability. Blocked: no native emulator or physical TV is available in this workspace.

# Native Android TV branding
- [x] Generate uploaded-artwork launcher densities, adaptive icon and TV banner resources.
- [x] Install resources and merge TV launcher declarations automatically after Android sync without replacing local native configuration.
- [x] Verify native resource installation, manifest preservation and repeat-sync behavior (four passing tests with real hosted PNGs).

# Selected security fixes
- [x] Reject passwords found in known public leaks.
- [x] Replace unrestricted public question-table reads with limited server-side round selection and verify normal play.

# Design consultation refinements
- [x] Apply locally bundled heading/body fonts and distinct view, track, and focus styling.
- [x] Refine final-score alignment, rank summary hierarchy, and compact history timing notes without changing gameplay rules.
- [x] Verify real game results, remote navigation, history/rank states, TV/phone geometry and reduced motion (26 logic tests and hosted-question browser playthroughs).