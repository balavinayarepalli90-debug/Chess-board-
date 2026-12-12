# Knightfall — Chess trainer & Elo coach

Play against nine animal rivals, challenge a friend, or follow a 15-level puzzle trail through three chapters. The app runs on GitHub Pages and saves games, membership and progress in your browser. [Design plan](./Knightfall-plan.pdf) · [Issuing membership codes](./docs/membership.md)

## Getting started

Use Node 22.18+ and run `npm ci`, then `npm run dev`. Run `npm test` and `npm run build` before deploying. The Pages workflow publishes `dist` after a push to `main`.

- **Play Bots:** pick a portrait to play as White, or use **Change bot** to set a clock and side. Rivals respond to game events and quick replies using local, scripted dialogue. With sound on, the waveform button reads replies using your browser’s speech voices where available.
- **Progress:** new players start at 329 training Elo. Finished bot games use standard expected scores with K = 24 and a floor of 100. Club titles range from Squire to Legend. Practice, 1v1 and game reviews don’t affect ratings.
- **Share QR:** save a PNG for the current site, Puzzle Trail, or a friend invite. Use the published site for links that work on other devices.
- **Membership:** Free includes six rivals, unlimited trail and pack puzzles, coaching, three hints per game and three reviews per day. Plus, Pro and Royal add features and distinct themes. These are reusable local codes, not subscriptions billed by a payment service. Existing demo installs move to Free while retaining their history.

---

## Original project documentation

| Document | Contents & Purpose |
| :--- | :--- |
| **[`MASTER_BLUEPRINT.md`](./MASTER_BLUEPRINT.md)** | Unified master specification combining the best of `context.md`, `README.md`, Drive updates, `/grill-me` decisions, and bonus beginner upgrades. |
| **[`context.md`](./context.md)** | Full product vision, 9-bot ladder, 7-tier move-grading thresholds, coaching rules, Friend System, and technical architecture. |
| **[`Chess_Trainer_Blueprint.pdf`](./Chess_Trainer_Blueprint.pdf)** | Visual PDF blueprint with UI mockups, color palette, bot ladder, coaching callouts, and match review layout. |
| **[`README.md`](./README.md)** | Repository overview, feature summary, planned directory structure, and quickstart. |

---

## Core Features

- **Knightfall lobby:** Responsive desktop sidebar and mobile bottom navigation with a Moonlight board and switchable board themes.
- **Elo-Calibrated Bot Ladder (250 – 2000+ Elo):** Nine progressive bots (*Pawn Pip 250* through *Grandmaster Rex 2000+*) powered locally by **Stockfish WASM** in a Web Worker with human-like mistake tuning and optional time controls (`Untimed`, `10+0`, `15+10`, `5+3`).
- **Live Move-by-Move Grading & Plain-English Coach:** Every move is classified (**Brilliant `!!`**, **Best `★`**, **Great `!`**, **Good `✓`**, **Inaccuracy `?!`**, **Mistake `?`**, **Blunder `??`**) with on-board circular badges and clear explanations of hanging pieces, missed captures, castling safety, and checkmate threats.
- **Post-Match Review ("What You Did Well & What to Improve"):** Accuracy %, Estimated Game Elo, clickable Evaluation Graph, dual red/green comparison arrows, cross-game **Mistake Pattern Tracker**, and PGN import/export.
- **Auto-Generated Puzzles, Endgame Drills & Daily Warm-Up:** Automatically turns your game blunders into a spaced-repetition *Fix Your Mistakes* deck alongside 300–800 Elo skill packs, an **Endgame Drill Room** (Queen+King, Rook ladder, pawn promotion), and a **Daily 5-Minute Warm-Up Routine**.
- **Friend System & Shareable 1v1 Challenges:** Personal Friend Code, Friend List with head-to-head W/L/D stats, instant shareable WebRTC 1v1 challenge links (no paid server needed), and local Pass-and-Play.

---

## Signature Gimmicks & Training Aids

| Gimmick / Aid | How It Helps You Improve |
| :--- | :--- |
| **Blunder Guard** *(ON by default)* | Gently pauses on major blunders (`≥ 2.50` pawn loss or Mate in 1): *"That hangs your Rook—take it back or play anyway?"* |
| **Danger Radar** *(ON by default)* | Subtly rings your pieces that are currently attacked and undefended to build board vision. |
| **2-Step Smart Hints** | Click 1 highlights *which piece* to consider with a clue; Click 2 draws the best-move arrow. |
| **Opening Principles Meter** | Tracks *Center Control*, *Minor Pieces Developed*, and *King Castled* across moves 1–10. |
| **Checks, Captures, Threats** | Optional 3-icon pre-move checklist reinforcing a disciplined scanning habit before every move. |
| **Daily 5-Minute Warm-Up** | Guided daily routine pairing 2 personal blunder puzzles, 3 themed tactics, and 1 Coach Mode game. |
| **Coach vs. Focus Mode** | Toggle live feedback ON for learning games or OFF for realistic test matches. |

---

## Tech Stack & Project Structure

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS
- **Chess Rules:** `chess.js`
- **Engine:** Stockfish WASM (`stockfish.js`) in a Web Worker
- **Friends 1v1:** Peer-to-peer WebRTC shareable room links + Pass-and-Play
- **Storage:** Browser `localStorage` (`chess_coach_v1`)
- **Hosting:** GitHub Pages

```text
Chess-board-/
├── public/
│   └── stockfish/          # Stockfish WASM & worker binaries
├── src/
│   ├── components/         # Sidebar, Chessboard, EvalBar, CoachPanel, ReviewView, PuzzleStudio, WarmUp, Drills
│   ├── engine/             # Stockfish Web Worker bridge & 9 Elo bot tuning profiles
│   ├── coach/              # Move grader, plain-English explainer, Opening Meter & tactical detectors
│   ├── puzzles/            # Auto-blunder extractor, 300–800 starter packs & Endgame Drill Room
│   ├── friends/            # Friend list, Friend Code, WebRTC 1v1 challenge links & Pass-and-Play
│   └── storage/            # localStorage persistence (games, puzzles, friends, streaks, rating trends)
├── context.md
├── README.md
├── MASTER_BLUEPRINT.md
└── Chess_Trainer_Blueprint.pdf
```
