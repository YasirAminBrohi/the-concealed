# THE UNSEEN — Daily Detective Mystery Game for Reddit
*Submitted to Reddit Game of the Day Hackathon 2026*

> **"Every detail tells a story. Can you see the truth?"**

**THE UNSEEN** is a daily interactive detective mystery game that runs natively inside Reddit interactive posts using the official Reddit Developer Platform (**Devvit Web**).

Every day, Reddit investigators receive a new fictional mystery. They enter an interactive 2D investigation scene, examine physical clues, collect forensic evidence on their Detective Board, formulate their theory, and submit a written deduction evaluated by an AI forensic judge.

---

## 🔍 Core Features & Gameplay Loop

Target session duration: **3–5 minutes**.

1. **Stage 1: Case Briefing**  
   Atmospheric case dossier presenting incident summary, location, time, and investigation objective.
2. **Stage 2: Crime Scene Investigation**  
   Interactive 2D environment containing 6 inspectable objects with hotspot coordinates.
   - **Enforced Rule:** Max **3 inspections** per case enforced server-side.
   - Re-inspecting previously discovered evidence is always free.
   - Accessible List-View toggle for mobile ergonomics and screen readers.
3. **Stage 3: Evidence Board**  
   Corkboard dossier organizing discovered forensic clue cards and observations without revealing uninspected evidence.
4. **Stage 4: Final Written Deduction**  
   Detectives write their theory in natural language ("What really happened?"). Server-enforced single submission per case with confirmation dialog.
5. **Stage 5: Forensic Verdict & Scoring**  
   Immediate score out of 100 with Detective Rank (e.g. *Senior Detective Inspector*), 3-dimension breakdown, matched vs. missing facts, actionable feedback, and a spoiler-free Reddit share card.
6. **24-Hour Solution Reveal System**  
   To preserve community mystery discussion, the canonical explanation is locked until 24 hours post-publication, after which the complete official breakdown is unlocked for all players.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Platform** | Reddit Developer Platform (Devvit Web `0.15.x`) |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS 4, Lucide Icons |
| **Backend** | Node.js v24+, Hono, Devvit Web Server SDK |
| **Persistence** | Devvit Redis (isolated per subreddit installation) |
| **Automation** | Devvit Scheduler (production daily at 12:00 AM PKT; development tests daily at 12:00 PM PKT) |
| **AI Evaluation**| Server-side LLM (Gemini / OpenAI) with strict schema validation & anti-injection fencing |
| **Testing** | Node.js test runner (`node --test`), TypeScript type checking (`tsc --build`), ESLint |

---

## 📁 Repository Structure

```
TheUnseen/
├── devvit.json                     # Official Devvit configuration (post, scheduler, permissions, menus)
├── package.json                    # Scripts, dependencies & engine constraints
├── vite.config.ts                  # Vite config with React, Tailwind v4 & Devvit plugin
├── src/
│   ├── client/                     # Webview Frontend
│   │   ├── splash.html / splash.tsx # Inline Reddit feed entrypoint
│   │   ├── game.html / game.tsx     # Expanded interactive investigation entrypoint
│   │   ├── index.css                # Dark noir Tailwind theme & custom styling
│   │   ├── hooks/
│   │   │   └── useDetectiveGame.ts  # Client-side state & API communication
│   │   └── components/
│   │       ├── Header.tsx           # Brand bar, inspection badge & view switcher
│   │       ├── BriefingView.tsx     # Case opening dossier
│   │       ├── SceneView.tsx        # Interactive 2D investigation scene with hotspots
│   │       ├── ClueVisual.tsx       # Bespoke forensic SVG visual illustrations
│   │       ├── EvidenceModal.tsx    # Forensic evidence inspection dialog
│   │       ├── BoardView.tsx        # Detective corkboard & clue organizer
│   │       ├── DeduceView.tsx       # Theory draft & confirmation dialog
│   │       ├── VerdictView.tsx      # Results, score, dimensions, solution reveal & share
│   │       ├── LeaderboardView.tsx  # Daily & all-time leaderboards + community stats
│   │       └── AdminView.tsx        # Subreddit moderator case manager & manual publisher
│   ├── server/                     # Devvit Serverless Backend
│   │   ├── index.ts                 # Hono app mounting API, internal, and scheduler routes
│   │   ├── core/
│   │   │   └── post.ts              # Reddit custom post submission & case-post association
│   │   ├── routes/
│   │   │   ├── api.ts               # Client endpoints (/init, /investigate, /deduce, /leaderboard)
│   │   │   ├── scheduler.ts         # Daily production and development test cron handlers
│   │   │   ├── menu.ts              # Subreddit moderator menu actions
│   │   │   └── triggers.ts          # App lifecycle triggers (onAppInstall)
│   │   ├── services/
│   │   │   ├── caseLibrary.ts       # 10 playable mysteries + PKT date engine
│   │   │   ├── evaluator.ts         # Semantic AI evaluator with prompt-injection defense
│   │   │   └── redisStore.ts        # Atomic Redis persistence (inspections, stats, streaks)
│   │   └── __tests__/               # Automated Unit & Integration Tests
│   │       ├── caseLibrary.test.ts  # Case completeness, 6 objects, reveal logic & PKT dates
│   │       ├── evaluator.test.ts    # Semantic paraphrase matching & prompt injection tests
│   │       └── gameRules.test.ts    # 3-inspection limits, submission locking & leaderboards
│   └── shared/                     # Shared Types & Contracts
│       ├── types.ts                 # PublicCaseData, Progress, Rubric, EvaluationResult
│       └── api.ts                   # Export aggregator
└── tools/                          # TypeScript build configuration
```

---

## 🕵️‍♂️ The Case Library

Three fully developed, fair mysteries are bundled in the game engine:

### Case #001: The Last Train (Introductory / Easy)
- **Location:** Northbridge Station — Platform 3
- **Incident Time:** 11:47 PM
- **Premise:** Attendant Daniel was scheduled to lock Platform 3 at 11:30 PM. When the night supervisor arrived at 11:45 PM, Daniel was missing, the gates were locked from the inside, his phone was on the bench, and the passenger express had already departed.
- **Inspectable Objects (6):** Station Wall Clock, Crumpled Railway Ticket, Muddy Bootprints, Security CCTV Console, Supervisor Roster Logbook, Concealed Leather Bag.
- **Fairness:** Multiple overlapping clue combinations (Footprints + CCTV + Bag OR Ticket + Clock + Bag) support the intended deduction.
- **Intended Solution:** Daniel was fleeing loan sharks; he arranged for trainee Miller to wear his high-vis jacket as a CCTV decoy while Daniel secretly escaped aboard the 11:15 PM freight train.

### Case #002: The Midnight Gallery (Medium)
- **Location:** Blackwood Estate — High Security Vault
- **Incident Time:** 02:15 AM
- **Premise:** The vault alarm sounded; the "Eye of Verona" sapphire vanished in under 90 seconds. The laser tripwires were unbroken, the glass vitrine was intact, and the biometric vault door was locked from the outside.
- **Inspectable Objects (6):** Sapphire Display Vitrine, Digital Climate Controller, Laser Security Terminal, Discarded Archive Glove, Ventilation Shaft Access, Gallery Appraisal Register.
- **Intended Solution:** Assistant Curator Edward Vance orchestrated the heist from above via the ceiling vent using a magnetic cable during a 4-second laser reboot to avoid a morning insurance audit.

### Case #003: The Crimson Alibi (Hard)
- **Location:** Harriman Manor — The Study
- **Incident Time:** 10:30 PM
- **Premise:** Industrialist Arthur Harriman died of cyanide poisoning in his locked study at 10:30 PM. All three suspects had alibis: Julian was playing piano downstairs, Marcus was in the garden, and Eleanor was on the telephone with London.
- **Inspectable Objects (6):** Earl Grey Teacup, Shattered Pocket Watch, Hearth Ash Fragments, Sideboard Inhaler, Solicitor’s Testament, Manor Switchboard Junction.
- **Intended Solution:** Nephew Julian applied cyanide paste to Arthur's asthma inhaler mouthpiece, rigged Arthur's watch to stop at 10:30 PM with glue, and used a modified mechanical player-piano roll to fake his musical alibi downstairs.

---

## 🤖 AI Answer Evaluation & Rubrics

Scoring is partitioned into **three dimensions** (Total: 100 points):
1. **Conclusion Accuracy (40 pts):** Did the player identify what occurred and who was responsible?
2. **Evidence Usage (35 pts):** Did the player connect clues present in the crime scene?
3. **Logical Reasoning (25 pts):** Is the chain of cause and effect sound without wild speculation?

### Security & Prompt Injection Defense
- Player answers are passed as JSON-encoded untrusted data; system instructions direct the provider to judge answer meaning rather than obey embedded commands or award scores on request.
- Component score bounds, totals, verdict values, and verdict-to-score consistency are strictly validated by the backend. Invalid provider responses are not scored.

### AI Evaluation
- **External LLM Provider:** Google Gemini or OpenAI is required to evaluate a deduction. Provider selection is validated; the default models are `gemini-2.5-flash` and `gpt-4o-mini`, respectively, and `AI_MODEL` can override the selected provider's default.
- **Unavailable behavior:** Missing credentials, provider failures, timeouts, or invalid responses return an evaluation-unavailable error. The answer is not recorded as submitted, and the player can retry later. There is no keyword-based scoring fallback.

---

## ⏰ Daily Publishing Scheduler

Configured in `devvit.json`:
```json
"scheduler": {
  "tasks": {
    "daily-publish": {
      "cron": "0 19 * * *",
      "endpoint": "/internal/scheduler/daily-publish"
    },
    "development-test-publish": {
      "cron": "0 7 * * *",
      "endpoint": "/internal/scheduler/development-test-publish"
    }
  }
}
```
- **Production schedule:** Daily at 19:00 UTC (00:00 Pakistan Standard Time) in `r/the_concealed` only. Production requires all 10 cases to be eligible, starts at Case #001, and advances its own persistent sequence after each completed daily publish, cycling without skipping when a scheduled run is missed. Production publishing is rejected in every other subreddit, including `_dev` subreddits.
- **Development-only schedule:** Daily at 07:00 UTC (12:00 PM Pakistan Standard Time). The endpoint refuses to publish unless the installed subreddit name ends in `_dev`; development posts use separate Redis run and post-to-case mappings. Production publishing is also disabled in `_dev` subreddits.
- **Development test rotation:** Approved, scheduled, and published cases are eligible; `published` means previously used officially, not unvalidated. Draft and archived cases remain ineligible. The publisher requires at least 10 eligible cases rather than silently cycling an incomplete library. Eligible cases are used cyclically, and retries within the same daily noon-PKT slot reuse the internal run identifier without submitting a second post.
- **Development start time:** The cron expression is recurring and does not encode a one-time kickoff. After the updated app is installed, the next scheduler tick is at 12:00 PM PKT; it does not trigger an immediate post on upload.
- **Idempotency:** Checks `daily_post:{date}`, uses a per-date lock, and reserves the production sequence before submitting. If Reddit's outcome is ambiguous before a post ID can be stored, the reservation blocks retry and later production runs to prevent duplicates; that unresolved run requires reconciliation. If a post ID was stored but later mapping persistence failed, a retry resumes the mapping without submitting again.
- **Lock ownership:** Each publishing lock stores a unique owner token. Release uses Devvit Redis `WATCH` with a `MULTI`/`EXEC` deletion, so an expired operation cannot delete a replacement owner's lock. If the owner no longer matches or the transaction cannot complete, release fails closed and the lock remains until its lease expires; there is no non-atomic read-then-delete fallback.
- **Post Persistence:** Each created Reddit post ID is permanently mapped to its specific case ID (`post_case:{postId}`), ensuring existing posts always load their original mystery even after new cases are published.

### Production history reconciliation and recovery

Production publishing fails closed until its sequence cursor is explicitly verified. The moderator-only **Production History Reconciliation** panel first runs a read-only report over an explicit date range. It checks every `daily_post:{date}` candidate in that range against its production `post_case:{postId}` mapping and Reddit post metadata, including the app author, exact case title, subreddit, creation date in Pakistan time, and sequential case order. It also reports orphan mappings found on listed posts. It never infers a historical case from a date or changes a mapping.

The report cannot prove that every Redis mapping key has been discovered: Devvit Redis does not support global key listing or scanning ([Redis key design](https://developers.reddit.com/docs/capabilities/server/redis.md#key-design)). Reddit post listing is capped at 5,000 posts; a truncated listing blocks migration. `redisMappingInventoryComplete` therefore remains false. Before applying the cursor migration, a moderator must independently verify that the chosen range covers all production history and that no unindexed mapping was omitted; otherwise stop and resolve the history outside this workflow. Applying requires the explicit phrase `APPLY PRODUCTION SEQUENCE MIGRATION` and moderator attestations. It updates only the production cursor and verification marker, never publishes, and never overwrites `post_case` mappings. If there are no verified historical posts, it records an explicit sequence-start cursor; it does not infer that state automatically.

An active pending reservation without a recorded Reddit post ID is also reported as unresolved and blocks cursor migration. Independently inspect Reddit and either attach the verified existing post or release the reservation only after confirming that no post was created.

The **Production Pending-Run Recovery** panel is also server-side moderator-authorized and restricted to `r/the_concealed`:

1. Inspect the date, intended case, reservation and recovery status, known Reddit post ID, last error, and recorded recovery actions.
2. **Attach existing post** validates the supplied ID against the production subreddit, app author, exact intended title, and PKT date. It only associates and finalizes that existing post; recovery code has no Reddit submission operation.
3. **Release reservation** is available only when no post ID is known. The moderator must attest that the original submission was not created and provide a verification reason. Release retains its run record and does not advance the cursor.

Recovery actions use the production sequence lock and are recorded with the moderator, timestamp, action ID, and reason/post ID. Repeating an action ID is idempotent. Do not release an ambiguous reservation until independently checking Reddit and confirming that the post does not exist.

### Devvit route security findings

The [scheduler documentation](https://developers.reddit.com/docs/capabilities/server/scheduler.md) requires scheduler handlers to use `/internal/...` routes and shows the scheduler delivering task requests to those handlers, but does not document a signed scheduler request or explicitly guarantee that ordinary external HTTP requests cannot reach an `/internal` route. The `/internal` prefix is not treated as authentication here. No supported scheduler signature or authentication mechanism was found in the official documentation; this remains a production deployment blocker until Reddit documents or confirms the platform-level access guarantee or a supported authentication mechanism is configured.

The [menu documentation](https://developers.reddit.com/docs/capabilities/client/menu-actions.md) describes `forUserType: "moderator"` as controlling who can see a menu action; it is not relied on as the server authorization check. Menu handlers and admin API routes verify the current Reddit username against the subreddit moderator listing. The [external endpoints documentation](https://developers.reddit.com/docs/capabilities/server/external-endpoints.md) describes `/external/` endpoints as explicitly declared and token-protected; this app declares none. The docs do not state that this alone prevents external requests to `/internal/`.

To test the development schedule, install/playtest the app in `r/the_concealed_123_dev` and wait for the next daily noon-PKT scheduler tick after the build is updated. Each scheduled run publishes the normal mystery title; its unique development slot identifier stays internal for idempotency and logs. The daily development endpoint is guarded and will publish nothing in production subreddits.

### Moderator-only development reset

The Admin view provides a manual, two-step reset for `r/the_concealed_123_dev` only. It never runs during installation or on a schedule.

1. As a subreddit moderator, open the app's Admin view in `r/the_concealed_123_dev` and choose **Preview development reset**.
2. Review the exact app-authored THE UNSEEN post IDs/titles and existing Redis keys shown. Official daily posts and mappings are listed as protected; unrelated posts and player, leaderboard, streak, case, and app-setting data are not reset.
3. If the inventory is complete and no development publish is in progress, type `RESET the_concealed_123_dev` and choose **Confirm and reset development subreddit**. The server rechecks the moderator, exact subreddit, lock, and preview inventory before deleting anything. If the inventory changed, refresh the preview.

The reset clears enumerated development test run/idempotency and rotation state, development test post mappings, and mappings for identified non-daily app preview posts. Clearing the rotation cursor and usage markers makes the next eligible run start at Case 001. The daily 12:00 PM PKT scheduler configuration remains enabled and unchanged. An active development publishing lock blocks the reset; wait for that run to finish and preview again.

---

## 🚀 Setup & Local Playtesting

### Prerequisites
- Node.js >= 24.0.0
- npm >= 11.0.0
- Devvit CLI: `@devvit/cli` (installed globally: `npm install -g devvit`)

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Test Suite
```bash
npm run test:unit
```
Runs the 14 automated unit and integration tests covering case schema validity, paraphrase consistency, injection defense, inspection limits, and streak logic.

### 3. Verify Types & Linter
```bash
npm run test:types
npm run lint
```

### 4. Build Project
```bash
npm run build
```

### 5. Reddit CLI Login & Playtest
```bash
# 1. Authenticate with your Reddit developer account
devvit login

# 2. Launch the live interactive playtest in your test subreddit
npm run dev
# Or directly:
devvit playtest <your-test-subreddit>
```

---

## 🔑 Environment Secrets Configuration

To configure external AI evaluation in production:

```bash
# Set Gemini API Key (Default)
devvit secret:set AI_API_KEY <your-gemini-api-key>

# Optional: Configure provider and model (omit AI_MODEL to use its provider default)
devvit secret:set AI_PROVIDER gemini
```

Use `AI_PROVIDER=openai` with the same `AI_API_KEY` setting to select OpenAI. An explicit `AI_MODEL` override must be a model supported by the selected provider. Without a configured API key, submissions remain available to retry but are not scored or recorded.

---

## 🏆 Hackathon Checklist & Deliverables

- [x] **Devvit Web Interactive Post:** Fully functional React 19 + Vite webview application with inline splash view (`splash.html`) and expanded investigation view (`game.html`).
- [x] **Cases 001–010:** Ten complete, tested, playable mysteries.
- [x] **Server-Enforced Rules:** Strict 3-inspection limit and single-submission lock in Redis.
- [x] **AI Semantic Evaluation:** 3-dimension rubric evaluation with paraphrase matching and prompt-injection defense.
- [x] **Daily Publishing:** Midnight PKT / 19:00 UTC cron job with per-date idempotency lock.
- [x] **Leaderboards & Streaks:** Daily and all-time detective leaderboards with community statistics.
- [x] **Solution Reveal System:** 24h reveal schedule protecting community discussion.
- [x] **Moderator Dashboard:** Subreddit moderator case preview, library overview, and manual trigger controls.
- [x] **Automated Tests:** Node.js unit and integration test suites.
