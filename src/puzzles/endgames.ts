export interface EndgameDrill {
  id: string;
  title: string;
  goal: string;
  tip: string;
  fen: string;
}

export const ENDGAME_DRILLS: EndgameDrill[] = [
  {
    id: 'kq-mate',
    title: 'Queen + King Checkmate',
    goal: 'Checkmate the lone Black King against Stockfish.',
    tip: 'Use your Queen to shrink the enemy King’s box, bring your King close, and watch out for stalemate!',
    fen: '4k3/8/8/8/8/8/3Q4/4K3 w - - 0 1',
  },
  {
    id: 'rook-ladder',
    title: 'Two-Rook Ladder Mate',
    goal: 'Push the Black King to the edge and deliver ladder checkmate.',
    tip: 'Alternate your Rooks rank by rank so the enemy King can never step back toward the center.',
    fen: '4k3/8/8/8/8/8/R7/1R2K3 w - - 0 1',
  },
  {
    id: 'pawn-promotion',
    title: 'King & Pawn Promotion',
    goal: 'Escort your e-pawn to e8 and checkmate Black.',
    tip: 'Lead with your King in front of the pawn to seize the key squares ahead of it.',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
  },
];
