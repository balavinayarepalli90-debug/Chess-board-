# MASTER BLUEPRINT — `Chess-board-` (Beginner Chess Trainer & Elo Coach)

> **Single Source of Truth:** Unified master specification merging the best of `context.md`, `README.md`, your updated Google Drive blueprints, all `/grill-me` design decisions, and high-impact beginner upgrades. Ready for end-to-end engineering and live Vercel deployment.

---

## 1. Product Vision & Target Player

- **Built For:** A **329 Elo** player aiming to climb steadily to **500 → 800 → 1000+ Elo** without getting buried in cryptic engine evaluations (`-3.4`, `Nf3?!`) or 8-move GM variations.
- **Core Philosophy:** Every screen teaches one of the **5 highest-ROI beginner habits** in plain English:
  1. **Stop 1-Move Blunders** (never leave pieces hanging/undefended).
  2. **Spot Free Opponent Pieces** (capture undefended enemy pieces immediately).
  3. **Convert Basic Checkmates** (Mate in 1, Mate in 2, back-rank, Queen+King, Rook ladder).
  4. **Play Solid Openings** (center control, minor piece development, early castling in moves 1–10).
  5. **See 1–2 Move Tactics** (Knight forks, Bishop pins, Rook skewers, discovered attacks).

### The Daily Improvement Loop
```text
5-Min Daily Warm-Up ──► Play Bot or Friend (Live Coach) ──► Post-Game Review ──► Auto-Generated Blunder Puzzles ──► Track Elo & Milestones
```

---

## 2. Visual Identity & Chess.com-Inspired Studio Layout

### Aesthetic & Color Tokens
A cleaner, sharper, zero-clutter **Chess.com-inspired dark studio**:
- **Sidebar Surface:** `#262421` (Deep Charcoal)
- **Main Canvas:** `#302E2B` (Warm Dark Slate)
- **Elevated Cards / Panels:** `#211F1C` with crisp `1px solid #3A3733` borders
- **Primary Accent:** `#81B64C` (Classic Chess Green — hover `#95C95F`)
- **Secondary Accent:** `#38BDF8` (Tactical Sky for hints & info)
- **Typography:** `Inter` / `Plus Jakarta Sans` (UI & coaching copy) + `JetBrains Mono` with `tabular-nums` (algebraic notation, clocks, and eval scores).

### Switchable Board Themes & Pieces
- **Classic Green (Default — Chess.com feel):** `#EEEED2` light / `#769656` dark
- **Modern Emerald/Slate:** `#E8EDF0` light / `#4F7668` dark
- **Classic Wood:** `#F0D9B5` light / `#B58863` dark
- **Dark Walnut:** `#C9B29B` light / `#6B4C3B` dark
- **High-Contrast Accessible (New):** `#F8FAFC` light / `#475569` dark (colorblind-friendly)
- **Piece Set:** Crisp vector **Neo Staunton** SVG pieces with smooth drag-and-drop, click-to-move, legal-move dots, capture rings, and corner move-grade badges.

### Cleaner Chess.com-Style Left Sidebar Menu
Fixed slim sidebar on desktop (bottom nav / drawer on mobile) with 7 focused destinations:
1. **`Play`** — Quick-start vs. Elo Bots, bot selector, color choice, time control (`Untimed`, `10+0`, `15+10`, `5+3`), and Coach/Focus toggle.
2. **`Puzzles`** — Auto-generated **Fix Your Mistakes** deck + 300–800 Elo Starter Packs + Puzzle Streak.
3. **`Review`** — Post-Game Examination + **Paste External PGN** (analyze your real Chess.com/Lichess games with our beginner coach!).
4. **`Warm-Up`** — **Daily 5-Minute Warm-Up Routine** (2 personal blunder puzzles → 3 themed tactics → 1 Coach Mode game).
5. **`Drills`** — **Endgame Drill Room** (Queen+King mate, Rook+King ladder mate, Pawn promotion).
6. **`Friends`** — Personal Friend Code, Friend List (head-to-head W/L/D), **Shareable WebRTC 1v1 Challenge Links**, and **Pass-and-Play**.
7. **`Progress`** — Estimated Elo chart, Bot Ladder trophies, **Mistake Pattern Tracker**, and **Elo Milestone Badges**.

---

## 3. Elo-Calibrated Bot Ladder (250 – 2000+ Elo)

Powered locally in-browser by **Stockfish WASM** inside a Web Worker with `Skill Level` caps, depth limits, `MultiPV` human-like candidate selection, and natural 400–900 ms thinking delays:

| # | Bot Name | Target Elo | Playstyle & What You Learn Beating Them |
| :-: | :--- | :---: | :--- |
| 1 | **Pawn Pip** | `250` | Frequently leaves pieces undefended; builds free-capture instincts. |
| 2 | **Rookie Ray** | `350` | Starting peer match for 329 Elo; basic development with occasional 1-move blunders. |
| 3 | **Casual Cora** | `500` | Develops pieces and grabs free material, but misses forks & pins. |
| 4 | **Club Sam** | `650` | Castles reliably, punishes hanging pieces, creates simple 1-move threats. |
| 5 | **Tactician Tara** | `800` | Spots 2-move combinations & defends cleanly — first major boss milestone. |
| 6 | **Steady Victor** | `1000` | Solid fundamentals; punishes opening drift and exposed Kings. |
| 7 | **Sharp Nadia** | `1300` | Active piece coordination, strong tactical vision, clean endgames. |
| 8 | **Master Aria** | `1600` | Strategic planning, deep calculation, very few inaccuracies. |
| 9 | **Grandmaster Rex** | `2000+` | Near full-strength Stockfish challenge for testing your ceiling. |

---

## 4. Live Move Grading & Plain-English Coach Engine

Every move is evaluated in the background and paired with a rule-based tactical inspector (`src/coach/explainer.ts`) that checks attack/defense maps, hanging pieces, free captures, castling, center control, and mate threats:

| Grade | Badge | Color | Trigger Threshold | Example Plain-English Callout |
| :--- | :---: | :---: | :--- | :--- |
| **Brilliant** | `!!` | `#1BADA6` | Tactic/sacrifice winning material or mate | *"Brilliant! Sacrificing the Knight opens a winning fork on King and Queen!"* |
| **Best** | `★` | `#81B64C` | Top engine move (`≤ 0.15` pawn loss) | *"Best move! You captured the undefended Rook and kept your King safe."* |
| **Great** | `!` | `#5C9CE6` | Only strong move in a critical position | *"Great find! That was the only square that saves your Bishop."* |
| **Good** | `✓` | `#96BC4B` | `0.16 – 0.50` pawn loss | *"Good move! You developed your Knight toward the center."* |
| **Inaccuracy** | `?!` | `#F7C631` | `0.51 – 1.20` pawn loss | *"Playable, but castling early would keep your King much safer."* |
| **Mistake** | `?` | `#E58F2A` | `1.21 – 2.49` pawn loss | *"Mistake: This lets Black fork your King and Rook on c2."* |
| **Blunder** | `??` | `#CA3431` | `≥ 2.50` pawn loss or allows forced mate | *"Blunder: Your Queen on d4 is undefended—Black can take it for free!"* |

---

## 5. Signature Gimmicks & Beginner Training Aids

Default state in **Friendly Coach Mode** (every aid is toggleable, or hidden in **Focus Mode**):

1. **Blunder Guard *(ON by default)*:** Pauses on moves losing `≥ 2.50` pawns or allowing Mate in 1 with a friendly prompt: *"Hold on—that leaves your Rook on a1 hanging. Take it back or play anyway?"*
2. **Danger Radar *(ON by default)*:** Pulses a subtle red ring around your pieces that are currently attacked and undefended (plus optional green glint on hanging enemy pieces for 250–350 Elo training).
3. **2-Step Smart Hints:** Click 1 highlights *which piece* to think about + a verbal clue; Click 2 draws a glowing arrow to the exact best square.
4. **Opening Principles Meter:** Live 3-bar checklist during moves 1–10 (*Center Control*, *Minor Pieces Developed*, *King Castled*).
5. **Pre-Move "Checks, Captures, Threats" Bar:** Optional 3-icon scanning reminder to build disciplined move habits before clicking.
6. **Coach Mode vs. Focus Mode Toggle:** One-click switch between guided coaching and realistic, distraction-free test games.
7. **Tactile Audio & Keyboard Shortcuts *(New)*:** Crisp chess SFX (move, capture, check, castle, brilliant, blunder) + shortcuts (`←`/`→` step moves, `F` flip, `H` hint, `Z` takeback).

---

## 6. Post-Match Review, Puzzles, Drills & New Upgrades

### Post-Match Examination
- **Accuracy %** + **Estimated Game Elo** + Move Breakdown bar.
- **Clickable Evaluation Graph** across the entire match.
- **What You Did Well** (early castling, center control, free captures spotted, clean streaks).
- **What You Could Have Done Better** (top 3–5 turning points with dual red/green arrows + plain-English fixes).
- **Cross-Game Mistake Pattern Tracker:** Tallies *Hanging Pieces*, *Missed Free Captures*, *Missed Checkmate*, *King Safety*, and *Opening Drift* across all games and recommends your #1 drill pack.
- **External PGN Import *(New)*:** Paste any PGN from Chess.com or Lichess to run our beginner-friendly review and auto-generate puzzles from those games too.

### Puzzles, Endgame Drills & Daily Warm-Up
- **Fix Your Mistakes Deck:** Auto-extracted FEN + Stockfish solution from every blunder/missed win in your games, saved locally for spaced repetition.
- **300–800 Elo Starter Packs:** *Capture the Free Piece*, *Mate in 1*, *Mate in 2*, *Forks & Pins*, *Save Your Attacked Piece*, plus **Puzzle Streak**.
- **Endgame Drill Room:** Guided practice vs. the engine for *Queen + King Mate*, *Rook + King Ladder Mate*, and *Pawn Promotion*.
- **Daily 5-Minute Warm-Up:** Guided 3-step routine (2 personal blunder puzzles → 3 themed tactics → 1 Coach Mode match) with daily streak tracking.

### Elo Milestone Badges *(New)*
Keeps motivation high as you climb from 329 Elo:
- *First Castled Win* • *Zero-Blunder Game* • *Free-Piece Hunter (10 captured)* • *Beat Rookie Ray (350)* • *500 Elo Club* • *800 Elo Tactician* • *5-Day Warm-Up Streak*.

---

## 7. Friend System (Zero Paid-Server Architecture)

- **Your Profile & Friend Code:** Local display name, current Elo estimate, and a shareable Friend Code (`CHESS-XXXX`).
- **Friend List & Head-to-Head Stats:** Add friends by name/code and track Wins / Losses / Draws and recent matches against each friend.
- **Instant Shareable 1v1 Challenge Links (Live Online):**
  - Host clicks **"Challenge Friend"** → chooses color & time control (`Untimed`, `10+0`, `15+10`, `5+3`) → gets a shareable URL (`https://<vercel-app>/?room=XXXXXX`).
  - Friend opens the link on any device → connects directly via **peer-to-peer WebRTC (PeerJS)** with live move sync, clocks, rematch button, and optional post-game Review!
- **Pass-and-Play (2P Local):** Instant 2-player mode on one screen with optional auto-flip after each turn.

---

## 8. Core Data Schema (`localStorage`: `chess_coach_v1`)

```ts
export interface ChessCoachStore {
  profile: {
    username: string;
    friendCode: string;       // e.g. "CHESS-7K4P"
    estimatedElo: number;     // starts at 329
    boardTheme: 'classic-green' | 'modern-emerald' | 'classic-wood' | 'dark-walnut' | 'high-contrast';
    soundEnabled: boolean;
    coachDefaults: {
      coachMode: boolean;     // true
      blunderGuard: boolean;  // true
      dangerRadar: boolean;   // true
      cctChecklist: boolean;  // false (opt-in)
    };
  };
  botProgress: Record<string, { wins: number; losses: number; draws: number }>;
  games: Array<{
    id: string;
    date: string;
    opponentName: string;
    opponentElo?: number;
    opponentType: 'bot' | 'friend-online' | 'friend-local' | 'pgn-import';
    playerColor: 'w' | 'b';
    result: 'win' | 'loss' | 'draw';
    accuracy: number;
    estimatedGameElo: number;
    pgn: string;
    mistakeCategories: Record<string, number>;
  }>;
  personalPuzzles: Array<{
    id: string;
    fen: string;
    solutionUci: string[];
    theme: string;
    sourceGameId: string;
    explanation: string;
    solvedCount: number;
    attempts: number;
  }>;
  friends: Array<{
    id: string;
    name: string;
    friendCode: string;
    elo: number;
    wins: number;
    losses: number;
    draws: number;
  }>;
  streaks: {
    warmUpStreak: number;
    lastWarmUpDate: string | null;
    bestPuzzleStreak: number;
    unlockedBadges: string[];
  };
}
```

---

## 9. Tech Stack, Directory Layout & Deployment

- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS, `chess.js`, Stockfish WASM (`stockfish.js` in Web Worker), PeerJS (WebRTC 1v1 friend rooms), `localStorage`.
- **Hosting:** Pushed to GitHub (`balavinayarepalli90-debug/Chess-board-`) and deployed live to **Vercel** so you can play and share live 1v1 friend links from any device.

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
│   └── storage/            # localStorage persistence (games, puzzles, friends, streaks, badges)
├── MASTER_BLUEPRINT.md
├── context.md
├── README.md
└── Chess_Trainer_Blueprint.pdf
```

---

## 10. 4-Phase Build Roadmap

1. **Phase 1 — Studio Shell, Board & Elo Bots:** Vite + React 19 + TS + Tailwind setup, Chess.com-style left sidebar, 8×8 board (Neo pieces, 5 themes, drag/click, sound), `chess.js`, Stockfish Web Worker, time controls, and all 9 Elo bots.
2. **Phase 2 — Friendly Live Coach & Gimmicks:** 7-tier move grading, plain-English explainer, Blunder Guard, Danger Radar, 2-Step Hints, Opening Principles Meter, "Checks, Captures, Threats" checklist, Coach/Focus toggle, and keyboard shortcuts.
3. **Phase 3 — Post-Game Review, Puzzles, Drills & Warm-Up:** Full-match review (Accuracy %, Estimated Elo, clickable Eval Graph, Strengths & Improvements, Mistake Pattern Tracker, PGN paste), auto-generated mistake puzzles, 300–800 starter packs, Endgame Drill Room, and Daily 5-Minute Warm-Up.
4. **Phase 4 — Friend System, Milestones & Live Vercel Deploy:** Friend Code, Friend List + W/L/D stats, WebRTC shareable 1v1 Challenge Links + Pass-and-Play, Progress & Milestone Badges dashboard, push to GitHub, and deploy live to Vercel.
