export interface OpeningLine {
  id: string;
  name: string;
  side: 'w' | 'b';
  summary: string;
  movesUci: string[];
  notes: string[];
}

export const OPENING_LINES: OpeningLine[] = [
  {
    id: 'italian-game',
    name: 'Italian Game (White)',
    side: 'w',
    summary: 'Classical open game aiming at f7 with rapid development and early castling.',
    movesUci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1'],
    notes: [
      'Claim the center with e4.',
      'Black replies symmetrically with e5.',
      'Develop the Knight and attack the e5 pawn.',
      'Black defends e5 with Nc6.',
      'Develop the Bishop to c4, eyeing the weak f7 square.',
      'Black develops the Bishop to c5.',
      'Castle early to safeguard your King and activate the Rook.',
    ],
  },
  {
    id: 'london-system',
    name: 'London System (White)',
    side: 'w',
    summary: 'Rock-solid pyramid setup that works cleanly against almost any Black defense.',
    movesUci: ['d2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3', 'e7e6', 'g1f3'],
    notes: [
      'Control the center with d4.',
      'Black meets d4 in the center.',
      'Bring the dark-squared Bishop outside the pawn chain before playing e3.',
      'Black develops the Knight.',
      'Build the solid pawn triangle supporting d4.',
      'Black opens the dark-squared Bishop.',
      'Develop the Kingside Knight to f3.',
    ],
  },
  {
    id: 'queens-gambit',
    name: "Queen's Gambit (White)",
    side: 'w',
    summary: 'Challenge Black’s d5 pawn immediately to fight for full central control.',
    movesUci: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6'],
    notes: [
      'Stake a claim in the center with d4.',
      'Black anchors d5.',
      'Offer the c4 wing pawn to deflect Black’s central pawn.',
      'Black declines solidly with e6.',
      'Develop Nc3, adding pressure to d5.',
      'Black reinforces d5 with Nf6.',
    ],
  },
  {
    id: 'sicilian-basics',
    name: 'Sicilian Defense Basics (Black)',
    side: 'b',
    summary: 'Fight asymmetrically against 1. e4 by controlling d4 from the flank.',
    movesUci: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4'],
    notes: [
      'White opens with e4.',
      'Respond with c5 to contest d4 asymmetrically.',
      'White develops the Knight.',
      'Control e5 and open the light-squared Bishop.',
      'White opens the center with d4.',
      'Trade your flank c-pawn for White’s central d-pawn.',
    ],
  },
];
