import { describe, it, expect } from 'vitest';
import {
  CHESS_TITLES,
  RATING_FLOOR,
  STARTING_ELO,
  calculateEloUpdate,
  getExpectedScore,
  getKFactor,
  getNextTitleProgress,
  getTitleForElo,
} from '../../src/rating/elo';

describe('Elo rating engine', () => {
  it('exports expected starting Elo and rating floor constants', () => {
    expect(STARTING_ELO).toBe(329);
    expect(RATING_FLOOR).toBe(100);
    expect(CHESS_TITLES).toHaveLength(12);
  });

  it('computes symmetric expected scores', () => {
    expect(getExpectedScore(1200, 1200)).toBeCloseTo(0.5, 6);

    const eA = getExpectedScore(329, 500);
    const eB = getExpectedScore(500, 329);
    expect(eA + eB).toBeCloseTo(1, 10);
    expect(eA).toBeLessThan(0.5);
    expect(eB).toBeGreaterThan(0.5);

    // 400 Elo difference => ~1/11 vs ~10/11
    expect(getExpectedScore(1000, 1400)).toBeCloseTo(1 / 11, 6);
    expect(getExpectedScore(1400, 1000)).toBeCloseTo(10 / 11, 6);
  });

  it('applies dynamic K-factor thresholds accurately', () => {
    // Provisional (< 30 rated games) => K = 40 regardless of Elo
    expect(getKFactor(329, 0)).toBe(40);
    expect(getKFactor(1500, 29)).toBe(40);
    expect(getKFactor(2400, 10)).toBe(40);

    // Developing (>= 30 games, Elo < 1200) => K = 32
    expect(getKFactor(329, 30)).toBe(32);
    expect(getKFactor(1199, 50)).toBe(32);

    // Club (>= 30 games, 1200 <= Elo < 2000) => K = 24
    expect(getKFactor(1200, 30)).toBe(24);
    expect(getKFactor(1999, 100)).toBe(24);

    // Master (>= 30 games, Elo >= 2000) => K = 16
    expect(getKFactor(2000, 30)).toBe(16);
    expect(getKFactor(2550, 200)).toBe(16);
  });

  it('matches blueprint worked examples for a 329 Elo provisional player', () => {
    // Beat Rookie Ray (350) with K=40 => +21 => 350
    const vsRay = calculateEloUpdate(329, 350, 1, 0);
    expect(vsRay.kFactor).toBe(40);
    expect(vsRay.delta).toBe(21);
    expect(vsRay.newElo).toBe(350);
    expect(vsRay.promoted).toBe(false);

    // Beat Casual Cora (500) with K=40 => +29 => 358
    const vsCora = calculateEloUpdate(329, 500, 1, 5);
    expect(vsCora.kFactor).toBe(40);
    expect(vsCora.delta).toBe(29);
    expect(vsCora.newElo).toBe(358);
    expect(vsCora.promoted).toBe(false);
  });

  it('enforces the 100 Elo rating floor and keeps oldElo + delta === newElo', () => {
    const res = calculateEloUpdate(105, 100, 0, 0);
    expect(res.newElo).toBe(RATING_FLOOR);
    expect(res.delta).toBe(RATING_FLOOR - 105);
    expect(res.oldElo + res.delta).toBe(res.newElo);

    const atFloor = calculateEloUpdate(100, 100, 0, 10);
    expect(atFloor.newElo).toBe(100);
    expect(atFloor.delta).toBe(0);
  });

  it('maps all 12 title boundaries accurately and clamps invalid inputs', () => {
    const cases: Array<[number, string, string]> = [
      [-50, 'INI', 'Initiate'],
      [Number.NaN, 'INI', 'Initiate'],
      [0, 'INI', 'Initiate'],
      [399, 'INI', 'Initiate'],
      [400, 'SQR', 'Squire'],
      [599, 'SQR', 'Squire'],
      [600, 'TAC', 'Tactician'],
      [799, 'TAC', 'Tactician'],
      [800, 'KNE', 'Knight-Errant'],
      [999, 'KNE', 'Knight-Errant'],
      [1000, 'CLB', 'Club Player'],
      [1199, 'CLB', 'Club Player'],
      [1200, 'STR', 'Strategist'],
      [1399, 'STR', 'Strategist'],
      [1400, 'VNG', 'Vanguard'],
      [1599, 'VNG', 'Vanguard'],
      [1600, 'CM', 'Candidate Master'],
      [1799, 'CM', 'Candidate Master'],
      [1800, 'NM', 'National Master'],
      [1999, 'NM', 'National Master'],
      [2000, 'FM', 'FIDE Master'],
      [2199, 'FM', 'FIDE Master'],
      [2200, 'IM', 'International Master'],
      [2399, 'IM', 'International Master'],
      [2400, 'GM', 'Grandmaster'],
      [2900, 'GM', 'Grandmaster'],
    ];

    for (const [elo, expectedCode, expectedName] of cases) {
      const title = getTitleForElo(elo);
      expect(title.code).toBe(expectedCode);
      expect(title.name).toBe(expectedName);
    }
  });

  it('calculates next title progress including GM cap and starting 329 Elo', () => {
    const startProg = getNextTitleProgress(329);
    expect(startProg.current.code).toBe('INI');
    expect(startProg.next?.code).toBe('SQR');
    expect(startProg.eloNeeded).toBe(71);
    expect(startProg.progressPct).toBeCloseTo(82.25, 2);

    const midProg = getNextTitleProgress(500);
    expect(midProg.current.code).toBe('SQR');
    expect(midProg.next?.code).toBe('TAC');
    expect(midProg.eloNeeded).toBe(100);
    expect(midProg.progressPct).toBe(50);

    const gmProg = getNextTitleProgress(2400);
    expect(gmProg.current.code).toBe('GM');
    expect(gmProg.next).toBeNull();
    expect(gmProg.eloNeeded).toBe(0);
    expect(gmProg.progressPct).toBe(100);

    const superGmProg = getNextTitleProgress(2850);
    expect(superGmProg.current.code).toBe('GM');
    expect(superGmProg.next).toBeNull();
    expect(superGmProg.eloNeeded).toBe(0);
    expect(superGmProg.progressPct).toBe(100);
  });

  it('detects title promotions when crossing a title threshold upward, not downward', () => {
    const promo = calculateEloUpdate(390, 420, 1, 5);
    expect(promo.oldTitle.code).toBe('INI');
    expect(promo.newTitle.code).toBe('SQR');
    expect(promo.newElo).toBeGreaterThanOrEqual(400);
    expect(promo.promoted).toBe(true);

    // Dropping a tier is NOT a promotion
    const demote = calculateEloUpdate(405, 380, 0, 5);
    expect(demote.oldTitle.code).toBe('SQR');
    expect(demote.newTitle.code).toBe('INI');
    expect(demote.promoted).toBe(false);
  });

  it('sanitizes non-finite inputs in calculateEloUpdate, getKFactor, and getExpectedScore', () => {
    const nonFiniteValues = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

    for (const badVal of nonFiniteValues) {
      // Bad playerElo falls back to STARTING_ELO
      const resPlayer = calculateEloUpdate(badVal, 1200, 1, 10);
      expect(Number.isFinite(resPlayer.oldElo)).toBe(true);
      expect(Number.isFinite(resPlayer.newElo)).toBe(true);
      expect(Number.isFinite(resPlayer.delta)).toBe(true);
      expect(resPlayer.oldElo).toBe(STARTING_ELO);
      expect(resPlayer.newElo).toBeGreaterThanOrEqual(RATING_FLOOR);
      expect(resPlayer.oldElo + resPlayer.delta).toBe(resPlayer.newElo);

      // Bad opponentElo falls back to STARTING_ELO
      const resOpponent = calculateEloUpdate(1200, badVal, 1, 10);
      expect(Number.isFinite(resOpponent.oldElo)).toBe(true);
      expect(Number.isFinite(resOpponent.newElo)).toBe(true);
      expect(Number.isFinite(resOpponent.delta)).toBe(true);
      expect(resOpponent.oldElo).toBe(1200);
      expect(resOpponent.newElo).toBeGreaterThanOrEqual(RATING_FLOOR);
      expect(resOpponent.oldElo + resOpponent.delta).toBe(resOpponent.newElo);

      // Bad ratedGamesPlayed falls back to 0 (provisional K=40)
      const resGames = calculateEloUpdate(1200, 1200, 1, badVal);
      expect(Number.isFinite(resGames.oldElo)).toBe(true);
      expect(Number.isFinite(resGames.newElo)).toBe(true);
      expect(Number.isFinite(resGames.delta)).toBe(true);
      expect(resGames.kFactor).toBe(40);
      expect(resGames.newElo).toBeGreaterThanOrEqual(RATING_FLOOR);
      expect(resGames.oldElo + resGames.delta).toBe(resGames.newElo);

      // Direct helper sanitization
      expect(getKFactor(badVal, 50)).toBe(32);
      expect(getKFactor(1500, badVal)).toBe(40);
      expect(Number.isFinite(getExpectedScore(badVal, 1200))).toBe(true);
      expect(Number.isFinite(getExpectedScore(1200, badVal))).toBe(true);
      expect(getExpectedScore(badVal, badVal)).toBeCloseTo(0.5, 6);
    }

    // All three non-finite simultaneously
    const allBad = calculateEloUpdate(Number.NaN, Number.POSITIVE_INFINITY, 0, Number.NEGATIVE_INFINITY);
    expect(Number.isFinite(allBad.oldElo)).toBe(true);
    expect(Number.isFinite(allBad.newElo)).toBe(true);
    expect(Number.isFinite(allBad.delta)).toBe(true);
    expect(allBad.oldElo).toBe(STARTING_ELO);
    expect(allBad.newElo).toBeGreaterThanOrEqual(RATING_FLOOR);
    expect(allBad.oldElo + allBad.delta).toBe(allBad.newElo);
  });
});
