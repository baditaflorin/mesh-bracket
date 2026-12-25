// The rules of the tournament: no React, no Yjs, so they can be tested alone and every phone gets the same answer.
// Only the draw and the results are shared. All matches are worked out from them.

export type Match = {
  id: string;
  round: number;
  /** null: this place waits for a winner, or (first round only) it stays empty. */
  p1: string | null;
  p2: string | null;
  winner: string | null;
  /** First round only: no opponent, p1 goes on without playing. */
  bye: boolean;
};

/** Who beat whom. It counts only while exactly these two meet in the match. */
export type Result = { winner: string; loser: string };

/**
 * First-round places, two for each match. The number of matches is a power of
 * two; players without an opponent (null) are spread, one for each pair of
 * matches first, and never meet another empty place.
 */
export function drawPlaces(players: readonly string[]): Array<string | null> {
  if (players.length < 2) return [];
  let half = 1;
  while (half * 2 < players.length) half *= 2;
  const matches = Array.from({ length: half }, (_, i) => i);
  const fillOrder = [...matches.filter((i) => i % 2 === 0), ...matches.filter((i) => i % 2 === 1)];
  const places: Array<string | null> = Array.from({ length: half * 2 }, () => null);
  matches.forEach((i) => (places[i * 2] = players[i] ?? null));
  fillOrder.forEach((i, n) => (places[i * 2 + 1] = players[half + n] ?? null));
  return places;
}

/** Every match of the tournament, first round first, the final last. */
export function allMatches(
  places: ReadonlyArray<string | null>,
  resultOf: (matchId: string) => Result | undefined,
): Match[] {
  const all: Match[] = [];
  let row = places;
  for (let round = 1; row.length >= 2; round++) {
    const winners: Array<string | null> = [];
    for (let i = 0; i < row.length / 2; i++) {
      const id = `r${round}-${i}`;
      const p1 = row[i * 2] ?? null;
      const p2 = row[i * 2 + 1] ?? null;
      const bye = round === 1 && p1 !== null && p2 === null;
      const r = resultOf(id);
      const counts =
        r !== undefined &&
        ((r.winner === p1 && r.loser === p2) || (r.winner === p2 && r.loser === p1));
      const winner = bye ? p1 : counts ? r.winner : null;
      all.push({ id, round, p1, p2, winner, bye });
      winners.push(winner);
    }
    row = winners;
  }
  return all;
}

/** The winner of the final, or null while a match is still open. */
export function championOf(matches: readonly Match[]): string | null {
  return matches[matches.length - 1]?.winner ?? null;
}

/** The match in which these two meet, played or not. */
export function matchBetween(matches: readonly Match[], a: string, b: string): Match | undefined {
  return matches.find((m) => (m.p1 === a && m.p2 === b) || (m.p1 === b && m.p2 === a));
}
