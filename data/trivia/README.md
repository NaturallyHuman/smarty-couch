# Open Trivia Database import

The question data in `opentdb-2026-12.json`, including these adaptations, is licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/). This license statement applies to this question dataset, not to the application's code or other independently sourced questions.

- Original source: [Open Trivia Database and its contributors](https://opentdb.com/).
- Source license statement: https://opentdb.com/api_config.php
- Community-compiled snapshot: https://github.com/leakyhose/open-trivia-script-data
- Download URL: https://raw.githubusercontent.com/leakyhose/open-trivia-script-data/master/data/all_questions.json
- Retrieved: December 12, 2026.
- Download SHA-256: `40aae7eab2644d73e9f97b164499cc98ca4f8226e03a2991469e4a5bef7caaba`.

## Adaptations and selection

Decoded HTML entities, collapsed whitespace, shortened category labels, kept only four-distinct-choice questions with answers at most 30 characters and question text at most 130 characters, and omitted several ambiguous, outdated, or visibly questionable entries. Selection rotates across source categories for each difficulty. Correct answers are stored first; gameplay already reshuffles answer positions.

There were 561 curated candidates. Standalone, duplicate-safe data writes inserted 558 new records: 185 easy, 188 medium, and 185 hard. Three easy candidates matched existing question text after case and punctuation normalization and were skipped. Release review removed three imported semantic duplicates (two piano questions and one Celsius/Fahrenheit question), leaving 558 retained candidates and 555 imported live records. The bank now contains 1,155 records: 385 easy, 387 medium, 383 hard. The garbled G-sharp minor question was rewritten without changing its answer. Exact normalized-text duplicate groups: zero. Semantic near-duplicates are not automatically detected, and factual accuracy has not been independently verified for every entry.

This is a one-time import, not a scheduled refresh. Existing question IDs, player progress, and server-side access restrictions were preserved. This private repository copy supports provenance; it is not served by the app or used to expose the full bank. Players can view attribution at `/credits`.