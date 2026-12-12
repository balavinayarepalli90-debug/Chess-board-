import { Chess, DEFAULT_POSITION, type Move } from 'chess.js';
import type { BotProfile, PieceColor, StoredGame } from '../../types/chess';
import { chooseBotMove } from '../../engine/botEngine';

export const portrait = (bot: BotProfile) => `${import.meta.env.BASE_URL}bots/${bot.id}.webp`;

interface Rival {
  // Signature starts as White, against e4 and against d4, respectively.
  book: [string, string, string];
  hello: string;
  luck: string;
  challenge: string;
  plan: string;
  check: string;
  checked: string;
  capture: string;
  captured: string;
  castle: string;
  thanks: string;
  finish: Record<StoredGame['result'], string>; // player's perspective
}

const rivals: Record<string, Rival> = {
  'pawn-pip': {
    book: ['b1c3', 'b8c6', 'g8f6'],
    hello: 'Hi! I’ve been practicing my knight hops. Want to see?',
    luck: 'You too! I’ve got both ears crossed for us.',
    challenge: 'Oh! Then I’d better count all my pieces again.',
    plan: 'I want to get a knight into the middle. So many places to hop!',
    check: 'Check! Did I say that loud enough?',
    checked: 'Eek! Can my king hide behind me?',
    capture: 'I got your {piece}! Is it okay if I keep it?',
    captured: 'Hey, my {piece}! We were just getting to know each other.',
    castle: 'A tiny house for the king! I love that move.',
    thanks: 'Really? I’m telling everyone at the burrow!',
    finish: { win: 'You won! Will you show me how you did that?', loss: 'I won?! Quick, somebody take a picture!', draw: 'Half a point each! Like sharing a carrot.' },
  },
  'rookie-ray': {
    book: ['e2e4', 'd7d5', 'c7c5'],
    hello: 'Think you can outfox me? I’ve got a new trick to try.',
    luck: 'Same to you! And if my trick flops, we never speak of it.',
    challenge: 'Big talk. I like it. Let’s see what your pieces have to say.',
    plan: 'I like a little chaos in the center. Easier to sneak a trick past you.',
    check: 'Psst. Your king’s looking this way.',
    checked: 'Check? Hey, that was supposed to be my line!',
    capture: 'One {piece} for my collection. Nothing up my sleeves.',
    captured: 'My {piece}? Let’s pretend that was bait.',
    castle: 'A castle, huh? Wonder if there’s a back door.',
    thanks: 'Thanks! Practiced that one in the mirror.',
    finish: { win: 'Outfoxed at my own table. Fair play!', loss: 'Got you this time! Best two out of three?', draw: 'A tie. Guess we’re both pretty sly.' },
  },
  'casual-cora': {
    book: ['g1f3', 'd7d6', 'e7e6'],
    hello: 'I saved you a seat. The one in the sun is mine.',
    luck: 'Mmm. Wake me when something interesting happens.',
    challenge: 'Bold of you to challenge a cat on a board full of things to knock over.',
    plan: 'Wait for a piece to wander off by itself. Pounce. Back to my nap.',
    check: 'Check. That got your attention.',
    checked: 'That check cost me a perfectly good nap.',
    capture: 'Couldn’t resist. Your {piece} was right there.',
    captured: 'Fine. I was done playing with that {piece} anyway.',
    castle: 'All tucked in. Room for a cat?',
    thanks: 'I’ll take the compliment. And the sunny seat.',
    finish: { win: 'You win. I was awake for most of it, too.', loss: 'That’s my point. Now, about that nap…', draw: 'A draw suits me. No need to get up.' },
  },
  'club-sam': {
    book: ['d2d4', 'e7e6', 'd7d5'],
    hello: 'Tea’s still warm. Pull up a chair and let’s play.',
    luck: 'You too, friend. Always glad to have company at the board.',
    challenge: 'Ha! Give it your best. I’ve built a pretty solid cabin.',
    plan: 'I like a strong roof over my king and a clear path for the rooks.',
    check: 'A little knock at your door. Check!',
    checked: 'Well now. That check rattled the windows.',
    capture: 'I’ll just set your {piece} here by the teapot.',
    captured: 'There goes my {piece}. Good eyes, friend.',
    castle: 'Now that’s a cozy spot for a king.',
    thanks: 'Kind of you to say. More tea?',
    finish: { win: 'A fine win, friend. You’ve earned the last biscuit.', loss: 'This one’s mine. Same table next time?', draw: 'An even game and good company. Can’t beat that.' },
  },
  'tactician-tara': {
    book: ['e2e4', 'c7c5', 'g8f6'],
    hello: 'Ready? I’ve been itching for a sharp game all night.',
    luck: 'You too! Here’s hoping we get fireworks.',
    challenge: 'That’s the spirit. Let’s see who blinks first.',
    plan: 'Two threats in one move. That’s the rush I play for.',
    check: 'Check! Keep up.',
    checked: 'A check! Now we’re talking.',
    capture: 'Your {piece} is off the board. What’s your counterpunch?',
    captured: 'Clean hit on my {piece}. I like your nerve.',
    castle: 'King’s in the corner. Time to turn up the heat.',
    thanks: 'Felt good to play it. Your turn to surprise me.',
    finish: { win: 'You beat me to the punch. Run it back!', loss: 'Victory! That’s the kind of game I came for.', draw: 'Dead even. One more round to settle it?' },
  },
  'steady-victor': {
    book: ['d2d4', 'c7c6', 'd7d5'],
    hello: 'Ah, my favorite hour for chess. Shall we begin?',
    luck: 'And to you. I’ll keep a record for the club archives.',
    challenge: 'A prediction! I’ll make a note of it in the margin.',
    plan: 'I keep a tally of wasted moves. A single tempo can decide a game.',
    check: 'Check. A rather pressing question for your king.',
    checked: 'An inconvenient check. I’ll have to revise my notes.',
    capture: 'Your {piece} leaves the ledger.',
    captured: 'One {piece} fewer for me. Duly noted.',
    castle: 'Castling. An entire chapter in my favorite book.',
    thanks: 'Much appreciated. I may save that position for the archive.',
    finish: { win: 'Your win goes in the record book. Congratulations.', loss: 'A point for me. Now for my favorite part: the review.', draw: 'Half a point apiece. The ledger balances.' },
  },
  'sharp-nadia': {
    book: ['e2e4', 'c7c5', 'c7c5'],
    hello: 'Just you, me and the moon. Let’s see who picks up the trail.',
    luck: 'Keep your eyes sharp. Mine are.',
    challenge: 'I like a rival who shows their teeth.',
    plan: 'My pieces hunt in pairs. See one coming? Look for the other.',
    check: 'Check. I’ve got the scent.',
    checked: 'You found my king. Can you stay on the trail?',
    capture: 'Caught your {piece}.',
    captured: 'You picked off my {piece}. Nicely tracked.',
    castle: 'A new trail for me to follow.',
    thanks: 'You saw it too, then. Sharp eyes.',
    finish: { win: 'You tracked me down. Respect.', loss: 'My night, this time. See you at the next full moon.', draw: 'Neither of us gave an inch. A worthy rival.' },
  },
  'master-aria': {
    book: ['c2c4', 'e7e6', 'g8f6'],
    hello: 'It’s so still tonight. Even a pawn move will echo.',
    luck: 'May we both find something beautiful on the board.',
    challenge: 'We’ll see. I’m happy to wait for the ending.',
    plan: 'I’m looking at the spaces between your pawns. That’s where paths open.',
    check: 'A small interruption. Check.',
    checked: 'That check broke the quiet beautifully.',
    capture: 'Without your {piece}, the board feels a little more open.',
    captured: 'My {piece} is gone. New paths appear.',
    castle: 'A sheltered king changes the shape of the game.',
    thanks: 'Thank you for noticing the little things.',
    finish: { win: 'A lovely finish. The point is yours.', loss: 'A win for me. I’ll remember this little dance.', draw: 'Everything settled into balance. A beautiful draw.' },
  },
  'grandmaster-rex': {
    book: ['g1f3', 'e7e5', 'g8f6'],
    hello: 'Welcome to the high table. Here, even a pawn may wear a crown.',
    luck: 'And to you, challenger. Let it be a game worth remembering.',
    challenge: 'Then come and claim the crown.',
    plan: 'I need very little. A single pawn can win a kingdom.',
    check: 'Check. Your king has an audience.',
    checked: 'You dare check the crown? Excellent.',
    capture: 'Your {piece} is relieved of duty.',
    captured: 'A salute to my fallen {piece}.',
    castle: 'The royal household has moved.',
    thanks: 'Gracious of you. There’s a place at court for such manners.',
    finish: { win: 'The crown bows to you. A well-earned victory.', loss: 'The crown stays here tonight. I await your return.', draw: 'We share the honors, challenger. Well fought.' },
  },
};

// Favor each rival's own repertoire, while leaving room for surprises on rematches.
export async function playRival(chess: Chess, bot: BotProfile, history: Move[]) {
  const [white, againstE4, againstD4] = rivals[bot.id].book;
  const first = history[0];
  const signature = chess.fen() === DEFAULT_POSITION ? white
    : history.length !== 1 || first.before !== DEFAULT_POSITION ? null
    : first.san === 'e4' ? againstE4 : first.san === 'd4' ? againstD4 : null;
  const legal = chess.moves({ verbose: true });
  if (signature && Math.random() < 0.75 && legal.some(m => m.lan === signature)) {
    await new Promise(resolve => setTimeout(resolve, 360));
    return signature;
  }
  const chosen = await chooseBotMove(chess.fen(), bot);
  return legal.find(m => m.lan === chosen)?.lan ?? legal[0].lan;
}

const pieces = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

function comment(voice: Rival, move: Move, mine: boolean, count: number) {
  const { captured, promotion, san, to } = move;
  if (promotion) return `${mine ? 'My' : 'Your'} little pawn made it! A new ${pieces[promotion]} on ${to}.`;
  if (san.includes('+')) {
    if (count % 2) return mine ? `Check again, this time with ${san}.` : `${san}… You’ve got my king in check again.`;
    return mine ? voice.check : voice.checked;
  }
  if (san.startsWith('O-O')) return voice.castle;
  if (move.isEnPassant()) return mine ? 'En passant! I caught that pawn on the way past.' : 'En passant! You know the secret handshake.';
  if (captured) {
    if (count % 3 === 1) return mine ? `${san}. I’ll take that ${pieces[captured]}, thank you.` : `I was hoping you wouldn’t spot ${san}.`;
    if (count % 3 === 2) return mine ? `That’s your ${pieces[captured]} on ${to} gone.` : `You caught my ${pieces[captured]} on ${to}!`;
    return (mine ? voice.capture : voice.captured).replace('{piece}', pieces[captured]);
  }
}

// React to a forcing player move even if our reply was immediate.
export function conversation(bot: BotProfile, color: PieceColor, moves: Move[], result?: StoredGame['result']) {
  const voice = rivals[bot.id];
  const last = moves.at(-1);
  const lastBot = last?.color === color ? moves.at(-2) : last;
  let message = result ? voice.finish[result] : voice.hello;

  if (!result && last) {
    const pair = last.color === color ? [last] : moves.slice(-2);
    const forcing = pair.find(m => m.promotion || m.san.includes('+')) ??
      pair.find(m => m.captured || m.san.startsWith('O-O'));
    if (forcing) {
      const prior = moves.slice(0, moves.length - pair.length).filter(m =>
        m.color === forcing.color && (forcing.san.includes('+') ? m.san.includes('+') : m.captured));
      message = comment(voice, forcing, forcing.color !== color, prior.length) ?? message;
    } else if (moves.length <= 2) {
      message = lastBot ? `${lastBot.san}. ${voice.plan}` : `${last.san}, huh? Let’s see…`;
    } else if (lastBot) message = quietMove(lastBot, moves);
  }

  const replies = result
    ? [['Good game!', voice.thanks], ['Your strategy?', voice.plan]]
    : lastBot
      ? [['Nice move!', voice.thanks], [`Why ${lastBot.san}?`, explainReply(lastBot)]]
      : [['Good luck!', voice.luck], ['I’ll win!', voice.challenge]];
  return { message, replies };
}

function quietMove(move: Move, moves: Move[]) {
  const { from, to, piece, san } = move;
  const earlier = moves.slice(0, moves.indexOf(move));
  const previous = earlier.at(-1);
  if (previous && previous.piece === piece && previous.to[0] === to[0] &&
      Number(previous.to[1]) + Number(to[1]) === 9) return `Your ${previous.san}, my ${san}. Like a mirror.`;
  if (previous?.piece === 'q' && earlier.length < 10) return 'Your queen’s out early. What are you up to?';
  if (earlier.at(-2)?.to === from) return `One more step for my ${pieces[piece]}. I had ${to} in mind.`;
  if (piece === 'p' && (move.color === 'w' ? to[1] === '7' : to[1] === '2')) return `My pawn on ${to} is one step from a crown!`;
  if (piece === 'n') return `My knight’s landed on ${to}. Now where will it go next?`;
  if (piece === 'b') return `I like the view down the diagonal from ${to}.`;
  if (piece === 'q') return `Queen to ${to}. Let’s see how you answer that.`;
  if (piece === 'r') return `I’ve got a rook on ${to} now. Mind that file.`;
  if (piece === 'k') return `I’ll bring my king to ${to}.`;
  return `I’m staking a claim on ${to}. Your move!`;
}

function explainReply(move: Move) {
  if (new Chess(move.before).inCheck()) return `I had to get out of check. ${move.san} keeps my king in play.`;
  if (move.san.includes('+')) return `I wanted to make you answer a check before you can carry on with your plan.`;
  if (move.captured) return `I saw a chance to take your ${pieces[move.captured]} with my ${pieces[move.piece]}.`;
  if (move.san.startsWith('O-O')) return 'My king gets shelter and my rook gets closer to the center.';
  const board = new Chess(move.after);
  const targets = board.board().flat().filter(p =>
    p && p.color !== move.color && board.attackers(p.square, move.color).includes(move.to));
  const target = targets.find(p => p?.type !== 'p') ?? targets[0];
  if (target) return `From ${move.to} I can put pressure on your ${pieces[target.type]} on ${target.square}.`;
  const center = (['e4', 'd4', 'e5', 'd5'] as const).find(square =>
    board.attackers(square, move.color).includes(move.to));
  if (center) return `From ${move.to} my ${pieces[move.piece]} helps control ${center}. I want a say in the center.`;
  if (move.piece === 'p') return `I’m making space behind my pawn on ${move.to}.`;
  return `I want to try a different route for my ${pieces[move.piece]}. Let’s see if it works.`;
}
