import { describe, expect, it } from "vitest";
import {
  allMatches,
  championOf,
  drawPlaces,
  matchBetween,
  type Match,
  type Result,
} from "../../src/bracket";

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

function tournament(n: number) {
  const places = drawPlaces(people(n));
  const results = new Map<string, Result>();
  const matches = () => allMatches(places, (id) => results.get(id));
  const open = () => matches().filter((m) => m.p1 && m.p2 && !m.winner);
  const beats = (winner: string, loser: string) => {
    const m = matchBetween(matches(), winner, loser);
    if (!m) throw new Error(`${winner} and ${loser} do not meet`);
    results.set(m.id, { winner, loser });
  };
  return { places, matches, open, beats, champion: () => championOf(matches()) };
}
const players = (m: Match) => [m.p1, m.p2] as [string, string];

describe.each([2, 3, 4, 5, 6, 7, 8, 16])("a tournament with %i players", (n) => {
  // The open match is taken from the front, from the back, and from the middle.
  it.each([0, 1, 0.5])("plays every match and has one champion only at the end (%f)", (where) => {
    const t = tournament(n);
    const lost = new Set<string>();
    for (let played = 0; played < n - 1; played++) {
      expect(t.champion()).toBeNull();
      const open = t.open();
      expect(open.length).toBeGreaterThan(0);
      const [a, b] = players(open[Math.floor(where * (open.length - 1))]!);
      const [winner, loser] = played % 2 ? [a, b] : [b, a];
      expect(lost.has(winner)).toBe(false);
      lost.add(loser);
      t.beats(winner, loser);
    }
    expect(t.open()).toEqual([]);
    expect(lost.size).toBe(n - 1);
    expect(people(n).filter((p) => !lost.has(p))).toEqual([t.champion()]);
  });

  it("has empty places only in the first round, and never two in one match", () => {
    const t = tournament(n);
    const byes = t.matches().filter((m) => m.bye);
    expect(byes.every((m) => m.round === 1 && m.p1 !== null)).toBe(true);
    expect(byes.length).toBe(t.places.length - n);
    expect(t.matches().filter((m) => !m.bye).length).toBe(n - 1);
    expect(t.places.filter(Boolean).sort()).toEqual(people(n).sort());
  });
});

describe("a corrected result", () => {
  it("puts the other player in the next match", () => {
    const t = tournament(4);
    const [a, b] = players(t.open()[0]!);
    const [c, d] = players(t.open()[1]!);
    t.beats(a, b);
    t.beats(c, d);
    t.beats(b, a);
    expect(players(t.matches()[2]!)).toEqual([b, c]);
  });

  it("opens the later match again, because these two have not played", () => {
    const t = tournament(4);
    const [a, b] = players(t.open()[0]!);
    const [c, d] = players(t.open()[1]!);
    t.beats(a, b);
    t.beats(c, d);
    t.beats(c, a);
    expect(t.champion()).toBe(c);
    t.beats(b, a);
    expect(t.champion()).toBeNull();
    expect(t.open().map(players)).toEqual([[b, c]]);
    t.beats(b, c);
    expect(t.champion()).toBe(b);
  });

  it("can change the final too", () => {
    const t = tournament(2);
    t.beats("p0", "p1");
    t.beats("p1", "p0");
    expect(t.champion()).toBe("p1");
  });
});

it("needs two players", () => {
  expect(drawPlaces(["p0"])).toEqual([]);
  expect(championOf(allMatches([], () => undefined))).toBeNull();
});
