// Race-condition-free Stockfish WASM Web Worker wrapper

export interface EngineLine {
  multipv: number;
  depth: number;
  cp: number; // Always normalized to White's perspective
  mate: number | null; // Positive = White mates in N, Negative = Black mates in N
  pv: string[];
  firstMove: string;
}

export interface SearchResult {
  bestMove: string;
  lines: EngineLine[];
  cp: number;
  mate: number | null;
  requestId: number;
}

interface SearchRequest {
  requestId: number;
  fen: string;
  depth: number;
  multiPv: number;
  skillLevel: number;
  resolve: (result: SearchResult) => void;
  reject: (err: Error) => void;
}

const ENGINE_URL = `${import.meta.env.BASE_URL}engine/stockfish-17.1-lite-single-03e3232.js`;

export class StockfishClient {
  private worker: Worker | null = null;
  private ready = false;
  private readyResolvers: Array<() => void> = [];
  private requestCounter = 0;
  private activeRequest: SearchRequest | null = null;
  private queuedRequest: SearchRequest | null = null;
  private currentLines: Map<number, EngineLine> = new Map();
  private sideToMove: 'w' | 'b' = 'w';
  private failed = false;

  constructor() {
    this.init();
  }

  private init() {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      this.failed = true;
      return;
    }
    try {
      this.worker = new Worker(ENGINE_URL);
      this.worker.onmessage = (e: MessageEvent) => {
        const line = typeof e.data === 'string' ? e.data : String(e.data ?? '');
        this.handleMessage(line);
      };
      this.worker.onerror = () => {
        this.failed = true;
        if (this.activeRequest) {
          this.activeRequest.reject(new Error('Stockfish worker error'));
          this.activeRequest = null;
        }
      };
      this.worker.postMessage('uci');
    } catch {
      this.failed = true;
    }
  }

  private handleMessage(line: string) {
    if (line === 'uciok') {
      this.worker?.postMessage('isready');
      return;
    }
    if (line === 'readyok') {
      this.ready = true;
      const resolvers = this.readyResolvers.splice(0);
      resolvers.forEach((r) => r());
      if (!this.activeRequest && this.queuedRequest) {
        const next = this.queuedRequest;
        this.queuedRequest = null;
        this.startRequest(next);
      }
      return;
    }

    if (!this.activeRequest) return;

    if (line.startsWith('info ') && line.includes(' pv ')) {
      const depthMatch = line.match(/\bdepth (\d+)/);
      const multipvMatch = line.match(/\bmultipv (\d+)/);
      const cpMatch = line.match(/\bscore cp (-?\d+)/);
      const mateMatch = line.match(/\bscore mate (-?\d+)/);
      const pvMatch = line.match(/\bpv (.+)$/);
      if (!pvMatch) return;

      const pv = pvMatch[1].trim().split(/\s+/);
      const multipv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;
      const depth = depthMatch ? parseInt(depthMatch[1], 10) : 1;
      const sign = this.sideToMove === 'w' ? 1 : -1;

      let cp = 0;
      let mate: number | null = null;
      if (mateMatch) {
        mate = parseInt(mateMatch[1], 10) * sign;
        cp = mate > 0 ? 10000 - Math.abs(mate) * 10 : -10000 + Math.abs(mate) * 10;
      } else if (cpMatch) {
        cp = parseInt(cpMatch[1], 10) * sign;
      }

      this.currentLines.set(multipv, {
        multipv,
        depth,
        cp,
        mate,
        pv,
        firstMove: pv[0] ?? '',
      });
      return;
    }

    if (line.startsWith('bestmove ')) {
      const req = this.activeRequest;
      this.activeRequest = null;
      const parts = line.split(/\s+/);
      const bestMove = parts[1] && parts[1] !== '(none)' ? parts[1] : '';
      const sortedLines = Array.from(this.currentLines.values()).sort(
        (a, b) => a.multipv - b.multipv
      );
      const top = sortedLines[0];

      req.resolve({
        bestMove: bestMove || top?.firstMove || '',
        lines: sortedLines,
        cp: top?.cp ?? 0,
        mate: top?.mate ?? null,
        requestId: req.requestId,
      });

      if (this.queuedRequest) {
        const next = this.queuedRequest;
        this.queuedRequest = null;
        this.startRequest(next);
      }
    }
  }

  private startRequest(req: SearchRequest) {
    if (!this.worker || this.failed) {
      req.reject(new Error('Stockfish unavailable'));
      return;
    }
    this.activeRequest = req;
    this.currentLines.clear();
    const parts = req.fen.split(' ');
    this.sideToMove = parts[1] === 'b' ? 'b' : 'w';

    this.worker.postMessage(`setoption name Skill Level value ${req.skillLevel}`);
    this.worker.postMessage(`setoption name MultiPV value ${req.multiPv}`);
    this.worker.postMessage(`position fen ${req.fen}`);
    this.worker.postMessage(`go depth ${req.depth}`);
  }

  public waitUntilReady(): Promise<void> {
    if (this.ready) return Promise.resolve();
    if (this.failed) return Promise.reject(new Error('Stockfish failed to initialize'));
    return new Promise((resolve) => {
      this.readyResolvers.push(resolve);
    });
  }

  public search(
    fen: string,
    options: { depth?: number; multiPv?: number; skillLevel?: number } = {}
  ): Promise<SearchResult> {
    if (this.failed || !this.worker) {
      return Promise.reject(new Error('Stockfish unavailable'));
    }

    const requestId = ++this.requestCounter;
    const depth = options.depth ?? 10;
    const multiPv = options.multiPv ?? 1;
    const skillLevel = options.skillLevel ?? 20;

    return new Promise<SearchResult>((resolve, reject) => {
      const req: SearchRequest = {
        requestId,
        fen,
        depth,
        multiPv,
        skillLevel,
        resolve,
        reject,
      };

      // Supersede any queued request cleanly
      if (this.queuedRequest) {
        this.queuedRequest.reject(new Error('Superseded'));
        this.queuedRequest = null;
      }

      if (!this.ready) {
        this.queuedRequest = req;
        return;
      }

      if (this.activeRequest) {
        this.queuedRequest = req;
        this.worker?.postMessage('stop');
      } else {
        this.startRequest(req);
      }
    });
  }

  public stop() {
    if (this.queuedRequest) {
      this.queuedRequest.reject(new Error('Stopped'));
      this.queuedRequest = null;
    }
    if (this.activeRequest && this.worker) {
      this.worker.postMessage('stop');
    }
  }

  public destroy() {
    this.stop();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}

// Singleton workers: isolated Bot Worker and Coach/Analysis Worker
let botWorkerSingleton: StockfishClient | null = null;
let coachWorkerSingleton: StockfishClient | null = null;

export function getBotEngine(): StockfishClient {
  if (!botWorkerSingleton) {
    botWorkerSingleton = new StockfishClient();
  }
  return botWorkerSingleton;
}

export function getCoachEngine(): StockfishClient {
  if (!coachWorkerSingleton) {
    coachWorkerSingleton = new StockfishClient();
  }
  return coachWorkerSingleton;
}
