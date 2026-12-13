import { MoveGrade } from '../types/chess';

export interface BotDialoguePack {
  greeting: string;
  goodMove: string[];
  blunder: string[];
  capture: string[];
  check: string[];
  win: string;
  loss: string;
  draw: string;
  replies: Record<string, string>;
}

const DEFAULT_PACK: BotDialoguePack = {
  greeting: "Ready for a clean game? Take your time and watch the center.",
  goodMove: [
    'Solid move. You kept your pieces coordinated.',
    'Nice idea — I have to respect that square.',
  ],
  blunder: [
    'Careful — check if every piece is still defended.',
    'Hmm, that leaves a tactical opening I can use.',
  ],
  capture: [
    'Trading material already — let us see who benefits.',
    'Fair exchange. Staying sharp.',
  ],
  check: [
    'Check! Time to tuck the King somewhere safe.',
    'Putting pressure on the King — I like the energy.',
  ],
  win: 'Good fight! Review the turning point and run it back.',
  loss: 'Well played — you outcalculated me cleanly.',
  draw: 'Balanced finish. Neither side blinked.',
  replies: {
    'Good luck!': 'Thanks — same to you. Let us play a sharp one.',
    "I'll win!": 'Bold claim. Show me on the board.',
    'Nice move!': 'Appreciate it — I have been practicing that pattern.',
  },
};

export const BOT_DIALOGUE: Record<string, BotDialoguePack> = {
  'pawn-pip': {
    ...DEFAULT_PACK,
    greeting: "Hi! I'm Pip. I forget to guard my pawns sometimes — feel free to take them!",
    goodMove: ['Whoa, that looked super smart!', 'Nice move! I did not see that coming.'],
    blunder: ['Ooh, wait — is that piece free?', 'Hehe, I might have a trick here!'],
    win: 'Yay! Want a rematch? You almost had me!',
    loss: 'You got me! Your pieces were way too active.',
    replies: {
      'Good luck!': 'Good luck to you too! Let us have fun.',
      "I'll win!": 'Probably! Just go easy on my knights.',
      'Nice move!': 'Thanks! I was hoping it was legal.',
    },
  },
  'rookie-ray': {
    ...DEFAULT_PACK,
    greeting: "Hey, I'm Ray. Around 350 Elo — let's trade some tactics and see who hangs less.",
    goodMove: ['Clean move. You are definitely playing above 350.', 'Good eye — keeping everything guarded.'],
    blunder: ['Hold on, I think I can punish that.', 'Wait a second — did you leave that undefended?'],
    win: 'Close one! One tactic swung the whole game.',
    loss: 'Respect! You punished my slip without hesitating.',
    replies: {
      'Good luck!': 'Good luck! Let us keep our pieces protected.',
      "I'll win!": 'Bring it on — my rooks are ready.',
      'Nice move!': 'Thanks, trying to cut down on my blunders.',
    },
  },
  'casual-cora': {
    ...DEFAULT_PACK,
    greeting: "Coffee's poured, board's set. Let's play a relaxed, principled game.",
    goodMove: ['Very natural development.', 'Cleanly played — great piece harmony.'],
    blunder: ['Oh, that square looks a bit loose.', 'Let me test that move before you castle.'],
    win: 'Lovely game. Wanna swap colors and play again?',
    loss: 'Bravo! You kept the initiative from start to finish.',
  },
  'club-sam': {
    ...DEFAULT_PACK,
    greeting: 'Welcome to the club table. Develop fast, castle early, and watch the back rank.',
    goodMove: ['Textbook club chess. Solid.', 'Strong positional feel on that move.'],
    blunder: ['A club player never turns down a free tactic.', 'That weakens your King shelter.'],
    win: 'Good tussle. Check the endgame in review.',
    loss: 'Outplayed. You have outgrown the 650 bracket.',
  },
  'tactician-tara': {
    ...DEFAULT_PACK,
    greeting: "I'm Tara. Leave a fork or pin on the board and I'll find it in two moves.",
    goodMove: ['Sharp! You spotted the tactical nuance.', 'Nice defense — shut down my combo.'],
    blunder: ['Aha! Look closely at the geometry here.', 'Tactics time — you gave me a target.'],
    win: 'Tactics decide games! Ready for another round?',
    loss: 'Clean calculation! You beat the 800 milestone.',
  },
  'steady-victor': {
    ...DEFAULT_PACK,
    greeting: 'Victor here. No cheap tricks — just steady pressure until something cracks.',
    goodMove: ['Sound choice. No weaknesses created.', 'Disciplined. I respect that structure.'],
    blunder: ['A structural concession — I will press there.', 'That gives me a lasting edge.'],
    win: 'Patience paid off. Solid effort though.',
    loss: 'Impressive poise. You matched my structure and struck first.',
  },
  'sharp-nadia': {
    ...DEFAULT_PACK,
    greeting: 'Hope you like complications. Every tempo counts from move one.',
    goodMove: ['Concrete and accurate. Well found.', 'You calculated that line cleanly.'],
    blunder: ['Too slow — the initiative is mine now.', 'That drops a crucial tempo.'],
    win: 'Sharp game. One tempo separated us.',
    loss: 'Brilliant play — you survived the storm and counterpunched.',
  },
  'master-aria': {
    ...DEFAULT_PACK,
    greeting: 'Let us see how you handle long-term plans and quiet positional squeezes.',
    goodMove: ['Quietly strong. Excellent square control.', 'Master-level restraint.'],
    blunder: ['That weakens the dark squares permanently.', 'A small inaccuracy I can nurse into an endgame win.'],
    win: 'A rich strategic battle. Review the middlegame plan.',
    loss: 'Remarkable technique. You converted with real precision.',
  },
  'grandmaster-rex': {
    ...DEFAULT_PACK,
    greeting: 'Sit down. Every square has a purpose — show me your deepest calculation.',
    goodMove: ['Accurate. You found the only critical test.', 'Strong. The position remains balanced.'],
    blunder: ['Decisive slip. At this level there is no second chance.', 'Precision matters — I will convert from here.'],
    win: 'A worthy test. Study the critical position and return stronger.',
    loss: 'Extraordinary. You stood toe to toe and won.',
  },
};

export const QUICK_REPLIES = ['Good luck!', "I'll win!", 'Nice move!'] as const;

export function pickDialogueLine(
  botId: string,
  event: 'greeting' | 'win' | 'loss' | 'draw' | 'capture' | 'check' | MoveGrade
): string {
  const pack = BOT_DIALOGUE[botId] ?? DEFAULT_PACK;
  if (event === 'greeting') return pack.greeting;
  if (event === 'win') return pack.win;
  if (event === 'loss') return pack.loss;
  if (event === 'draw') return pack.draw;
  if (event === 'capture') return pack.capture[Math.floor(Math.random() * pack.capture.length)];
  if (event === 'check') return pack.check[Math.floor(Math.random() * pack.check.length)];
  if (event === 'blunder' || event === 'mistake') {
    return pack.blunder[Math.floor(Math.random() * pack.blunder.length)];
  }
  return pack.goodMove[Math.floor(Math.random() * pack.goodMove.length)];
}

export function getBotQuickReplyResponse(botId: string, chip: string): string {
  const pack = BOT_DIALOGUE[botId] ?? DEFAULT_PACK;
  return pack.replies[chip] ?? DEFAULT_PACK.replies[chip] ?? 'Let us see what happens on the board.';
}
