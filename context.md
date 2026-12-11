# Project Context — Chess Trainer & Elo Coach (`Chess-board-`)

> **Purpose:** Complete product, UI/UX, and engineering specification for a beginner-first chess web application designed to guide players from **~329 Elo** to **800–1200+ Elo** through calibrated bots, plain-English live coaching, post-game analysis, personalized puzzles, endgame drills, and a peer-to-peer Friend System.

---

## 1. Vision & Target User

### Who This Is Built For
- **Starting Level:** ~329 Elo (early beginner) who knows how the pieces move and wants structured, encouraging coaching in plain English rather than intimidating engine numbers (`-3.4`, `Nf3?!`) and 8-move computer lines.
- **5 Core Habits Targeted (In Order of Rating Impact):**
  1. **Eliminating 1-Move Blunders:** Checking before and after every move so pieces are never left undefended ("hanging").
  2. **Spotting Free Opponent Pieces:** Capturing undefended enemy pieces immediately when offered.
  3. **Executing Basic Checkmates:** Finishing won games cleanly with Mate in 1, Mate in 2, back-rank mates, and ladder mates.
  4. **Opening Fundamentals:** Claiming the center, developing Knights & Bishops once each, and castling early (moves 1–10).
  5. **1–2 Move Tactical Patterns:** Recognizing Knight forks, Bishop pins, Rook skewers, and discovered attacks.

### Core Improvement Loop
```
Play Calibrated Bot / Friend ──► Live Move Coaching ──► Post-Match Review ──► Auto-Generated Puzzles ──► Daily 5-Min Warm-Up
```

---

## 2. Core Functions & Features

### 2.1 Elo-Calibrated Bot Ladder (250 – 2000+ Elo)
Fine-grained rungs around 329 Elo so the player always has a fair, winnable next challenge:

| Bot Name | Target Elo | Playstyle, Human Mistakes & What You Learn Beating Them |
| :--- | :---: | :--- |
| **Pawn Pip** | 250 | Total beginner; frequently leaves pieces undefended and misses obvious captures. |
| **Rookie Ray** | 350 | Peer match for a 329 Elo player; plays basic moves with occasional 1-move blunders. |
| **Casual Cora** | 500 | Develops minor pieces and grabs obvious free material, but misses forks and pins. |
| **Club Sam** | 650 | Castles consistently, punishes hanging pieces, and creates simple 1-move threats. |
| **Tactician Tara** | 800 | Spots 2-move combinations and defends cleanly—first major milestone boss. |
| **Steady Victor** | 1000 | Solid fundamentals; punishes opening drift and weak King safety. |
| **Sharp Nadia** | 1300 | Active piece coordination, strong tactical vision, and clean endgame conversion. |
| **Master Aria** | 1600 | Strategic planning, deep calculation, and very few inaccuracies. |
| **Grandmaster Rex** | 2000+ | Near full-strength Stockfish challenge for testing your upper ceiling. |

- **Human-Like Tuning:** Lower-rated bots combine Stockfish `Skill Level` caps, depth limits, `MultiPV` candidate selection (picking natural 2nd/3rd-best moves rather than playing perfectly and randomly dropping a Queen), and realistic thinking delays (400–900 ms).
- **Time Controls:** Untimed by default for stress-free learning, with optional `10+0` Rapid, `15+10` Beginner Rapid, and `5+3` Blitz presets.

### 2.2 Live Move-by-Move Grading & Plain-English Coach
After every move, a background Stockfish Web Worker compares pre-move and post-move evaluations (pawn loss & mate distance), while a rule-based tactical inspector (`src/coach/explainer.ts`) checks attack/defense maps to explain *why* the move succeeded or failed:

| Grade | Symbol | Badge Color | Pawn-Loss Trigger | Beginner-Friendly Framing |
| :--- | :---: | :---: | :--- | :--- |
| **Brilliant** | `!!` | `#1BADA6` (Teal/Cyan) | Tactic/sacrifice winning material or mate | Found a sharp tactic or sacrifice that wins material or forces checkmate. |
| **Best** | `★` | `#81B64C` (Chess Green) | Engine top choice (`≤ 0.15` pawn loss) | Strongest move in the position—captured free material or maximized activity. |
| **Great** | `!` | `#5C9CE6` (Blue) | Only strong move in a critical spot | Found the single defensive or attacking move that holds or wins. |
| **Good** | `✓` | `#96BC4B` (Soft Green) | `0.16 – 0.50` pawn loss | Solid, playable move that develops pieces or keeps your King safe. |
| **Inaccuracy** | `?!` | `#F7C631` (Amber) | `0.51 – 1.20` pawn loss | Playable, but slightly passive or delays castling and center control. |
| **Mistake** | `?` | `#E58F2A` (Orange) | `1.21 – 2.49` pawn loss | Gives away an advantage or lets the opponent launch a 2-move tactic. |
| **Blunder** | `??` | `#CA3431` (Red) | `≥ 2.50` pawn loss or allows forced mate | Leaves a piece undefended, misses a free capture, or allows checkmate. |

### 2.3 Post-Match Examination ("What You Did Well & What to Improve")
- **Summary Header:** Overall Accuracy % (0–100%), Estimated Game Elo, and a move-quality breakdown bar.
- **Interactive Evaluation Graph:** Clickable area timeline showing momentum shifts across the match; clicking any point jumps the board straight to that move.
- **What You Did Well:** Highlights best moves, early castling, center control, free pieces captured, and error-free streaks.
- **What You Could Have Done Better:** Walks through the top 3–5 turning points with **dual board arrows** (red = played move, green = best move) and plain-English explanations.
- **Mistake Pattern Tracker:** Aggregates recurring errors across all matches (*Hanging Pieces*, *Missed Free Captures*, *Missed Checkmate*, *King Safety*, *Opening Drift*) and links directly to the matching drill pack.
- **PGN Import/Export:** Export any game PGN or paste an external Chess.com/Lichess PGN to run the same beginner-friendly review on it.

### 2.4 Personalized Puzzles, Endgame Drills & Daily Warm-Up
1. **Auto-Generated "Fix Your Mistakes" Deck:** Automatically extracts the FEN position and Stockfish best-move line right before every blunder or missed win, saving it locally for spaced repetition.
2. **Curated 300–800 Elo Starter Packs:** *Capture the Free Piece*, *Mate in 1*, *Mate in 2*, *Forks & Pins*, *Save Your Attacked Piece*, plus an untimed/timed **Puzzle Streak** mode.
3. **Endgame Drill Room:** Interactive guided drills against the engine for **Queen + King checkmate**, **Rook + King ladder mate**, and **Pawn promotion**.
4. **Daily 5-Minute Warm-Up Routine:** Guided 3-step session—(1) 2 puzzles from your own past blunders, (2) 3 themed 300–800 Elo tactics, and (3) 1 Coach Mode game.

### 2.5 Friend System (Zero Paid-Server Friction)
- **Friend Code & Friend List:** Every player gets a local shareable Friend Code (`CHESS-XXXX`), can save friends with their username & Elo, and tracks head-to-head **Win / Loss / Draw** records.
- **Instant Shareable Challenge Links (Live 1v1):** Generate a room link / code to play live 1v1 over peer-to-peer WebRTC (no paid backend required), with optional post-match review afterward.
- **Pass-and-Play (2P Local):** Play a 2-player game on the same screen/device with automatic board flip option.

---

## 3. Signature Gimmicks & Training Aids

All training aids are **ON by default in Friendly Coach Mode** and individually toggleable—or hidden altogether in **Focus Mode**:

| Gimmick / Aid | Behavior & Purpose |
| :--- | :--- |
| **Blunder Guard** | Gently pauses on moves dropping `≥ 2.50` pawns or allowing Mate in 1 with a *"Take Back"* or *"Play Anyway"* choice. |
| **Danger Radar** | Subtle pulsing red ring around your pieces that are currently attacked and undefended (plus optional green glint on hanging enemy pieces at 250–350 Elo). |
| **2-Step Smart Hints** | Click 1 highlights *which piece* to consider with a verbal clue; Click 2 draws a glowing arrow to the exact target square. |
| **Opening Principles Meter** | Live 3-bar progress meter during moves 1–10 tracking *Center Control*, *Minor Pieces Developed*, and *King Castled*. |
| **Checks, Captures, Threats** | Optional 3-icon pre-move checklist bar reinforcing a disciplined scanning habit before every move. |
| **Coach vs. Focus Mode** | One-click toggle between live learning feedback (Coach Mode) and realistic test matches (Focus Mode). |
| **Tactile Audio & Visuals** | Smooth piece slides, legal-move dots, capture rings, corner move badges, SVG comparison arrows, and crisp chess sound effects. |

---

## 4. Visual Design & Chess.com-Inspired Layout

### Aesthetic Direction
- **Theme:** Refined **Chess.com-style dark studio**—cleaner, sharper, and less cluttered (`#262421` sidebar, `#302E2B` canvas, `#211F1C` elevated cards, `#81B64C` primary Chess Green, `#38BDF8` Tactical Sky).
- **Default Board & Switchable Themes:**
  - **Classic Green (Default):** `#EEEED2` light / `#769656` dark (Chess.com feel)
  - **Modern Emerald/Slate:** `#E8EDF0` light / `#4F7668` dark
  - **Classic Wood:** `#F0D9B5` light / `#B58863` dark
  - **Dark Walnut:** `#C9B29B` light / `#6B4C3B` dark
- **Pieces & Typography:** Crisp Neo Staunton vector SVG pieces; `Inter` / `Plus Jakarta Sans` for UI and `JetBrains Mono` (tabular numerals) for algebraic notation and eval numbers.

### Navigation & Screen Architecture
- **Chess.com-Style Left Sidebar Menu (Collapsible on Mobile):**
  - `Play` (Bots & Quick Match)
  - `Puzzles` (My Mistakes Deck + 300–800 Starter Packs)
  - `Review` (Post-Game Analysis & PGN Paste)
  - `Warm-Up` (Daily 5-Minute Routine)
  - `Drills` (Endgame Drill Room)
  - `Friends` (Friend List, Friend Code, 1v1 Challenge Links, Pass-and-Play)
  - `Progress` (Elo Estimate, Bot Ladder Trophies, Mistake Pattern Tracker, Milestones)
- **Play Screen:** Left vertical Evaluation Bar, centered 8×8 interactive board with bot/player banners and captured material, right-hand Live Coach Panel (badge + plain-English callout, Opening Meter, Training Aid toggles, color-coded move list, action footer).

---

## 5. Planned Technical Architecture & Directory Structure

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS
- **Chess Rules:** `chess.js` (legal moves, FEN/PGN, checkmate/stalemate/threefold/50-move rules)
- **Engine:** Stockfish WASM (`stockfish.js`) in a dedicated Web Worker
- **Multiplayer (Friends 1v1):** Peer-to-peer WebRTC room links (e.g., PeerJS / signaling-free SDP or lightweight free PeerJS broker) + local Pass-and-Play fallback
- **Persistence:** Browser `localStorage` (`chess_coach_v1`) storing profile, match history, personal blunder puzzles, bot progress, friends list, and daily warm-up streaks
- **Deployment:** GitHub repository (`balavinayarepalli90-debug/Chess-board-`) deployed live to **Vercel**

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

---

## 6. 4-Phase Build Roadmap

1. **Phase 1 — Core Playable Studio & Elo Bots:** Vite + React 19 + TS + Tailwind scaffold, Chess.com-style left sidebar, responsive 8×8 board (drag-and-drop + click-to-move, Neo pieces, 4 board themes), `chess.js`, Stockfish Web Worker, and all 9 Elo bots.
2. **Phase 2 — Live Coach & Training Gimmicks:** Real-time 7-tier move grading, plain-English explainer, Blunder Guard, Danger Radar, 2-Step Hints, Opening Principles Meter, "Checks, Captures, Threats" bar, sound effects, and Coach/Focus mode toggle.
3. **Phase 3 — Post-Game Review & Personalized Puzzles:** Full-match evaluation pass, Accuracy %, Estimated Elo, clickable Eval Graph, "What You Did Well" vs. "What You Could Have Done Better", Mistake Pattern Tracker, PGN import/export, auto-extracted mistake puzzles, starter packs, Endgame Drill Room, and Daily 5-Minute Warm-Up.
4. **Phase 4 — Friend System, Progress & Live Deployment:** Friend List + Friend Code + head-to-head stats, shareable WebRTC 1v1 Challenge Links + Pass-and-Play, Progress & Milestone dashboard, push to GitHub, and deploy live to Vercel.
