import { useEffect, useState } from "react";
import {
  MeshNameInput,
  QRExchange,
  makeScanPayload,
  type MeshConfig,
  type YRoom,
} from "@baditaflorin/mesh-common";
import { allMatches, championOf, drawPlaces, matchBetween, type Result } from "./bracket";

type Props = { room: YRoom | null; config: MeshConfig };

type Participant = { name: string };

const NAME_KEY = (p: string) => `${p}:displayName`;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Feature({ room, config }: Props) {
  if (!room) {
    return (
      <div className="viral-screen">
        <h1>bracket</h1>
        <p className="viral-status">Connecting…</p>
      </div>
    );
  }
  return <Body room={room} config={config} />;
}

function Body({ room, config }: { room: YRoom; config: MeshConfig }) {
  const [name, setName] = useState(
    () => localStorage.getItem(NAME_KEY(config.storagePrefix)) ?? "",
  );
  const [, rerender] = useState(0);

  useEffect(() => {
    if (name) localStorage.setItem(NAME_KEY(config.storagePrefix), name);
  }, [name, config.storagePrefix]);

  useEffect(() => {
    const ps = room.doc.getMap<Participant>("participants");
    const ds = room.doc.getMap<Array<string | null>>("draw");
    const rs = room.doc.getMap<Result>("results");
    const cb = () => rerender((n) => n + 1);
    ps.observe(cb);
    ds.observe(cb);
    rs.observe(cb);
    return () => {
      ps.unobserve(cb);
      ds.unobserve(cb);
      rs.unobserve(cb);
    };
  }, [room]);

  const participants = room.doc.getMap<Participant>("participants");
  const draw = room.doc.getMap<Array<string | null>>("draw");
  const results = room.doc.getMap<Result>("results");

  const joinTournament = () => {
    if (!name.trim()) return;
    participants.set(room.peerId, { name: name.trim() });
  };

  const leaveTournament = () => participants.delete(room.peerId);

  const buildBracket = () => {
    const ids = Array.from(participants.keys());
    if (ids.length < 2) return;
    room.doc.transact(() => {
      results.clear();
      // peer ids are random, so their order is the draw
      draw.set("places", drawPlaces(ids.sort()));
    });
  };

  const matchList = allMatches(draw.get("places") ?? [], (id) => results.get(id));
  const rounds = matchList[matchList.length - 1]?.round ?? 0;
  const champion = championOf(matchList);

  // When you scan an opponent's QR, you say that you beat them. The last scan
  // counts, so a wrong result is corrected in the same way.
  const scanResult = (otherId: string) => {
    const m = matchBetween(matchList, room.peerId, otherId);
    if (m) results.set(m.id, { winner: room.peerId, loser: otherId });
  };

  const nameOf = (id: string | null) => (id ? (participants.get(id)?.name ?? id.slice(0, 6)) : "—");

  const myPayload = makeScanPayload(room.roomId, room.peerId, name.trim() || "anon");

  return (
    <div className="viral-screen">
      <header>
        <h1>bracket</h1>
        <p className="viral-status">
          {count(participants.size, "entrant", "entrants")} ·{" "}
          {count(matchList.filter((m) => !m.bye).length, "match", "matches")} ·{" "}
          {champion
            ? `🏆 ${nameOf(champion)}`
            : matchList.length > 0
              ? "in progress"
              : "not started"}
        </p>
      </header>

      <MeshNameInput
        className="viral-name"
        value={name}
        onChange={setName}
        placeholder="your name"
        maxLength={48}
      />

      <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
        {participants.has(room.peerId) ? (
          <button type="button" className="viral-ghost" onClick={leaveTournament}>
            ✗ leave
          </button>
        ) : (
          <button
            type="button"
            className="viral-primary"
            onClick={joinTournament}
            disabled={!name.trim()}
          >
            ✓ join tournament
          </button>
        )}
        <button
          type="button"
          className="viral-primary"
          onClick={buildBracket}
          disabled={participants.size < 2}
        >
          🎯 build bracket
        </button>
      </div>

      <QRExchange
        myPayload={myPayload}
        showLabel="your QR"
        scanLabel="i beat them — scan their QR"
        onScan={(parsed) => scanResult(parsed.peerId)}
      />

      <section>
        <h2 className="viral-section-title">bracket</h2>
        {matchList.length === 0 ? (
          <p className="viral-empty">click "build bracket" to seed round 1</p>
        ) : (
          <>
            <ul className="br-list">
              {matchList.map((m) => {
                const isMine = m.p1 === room.peerId || m.p2 === room.peerId;
                return (
                  <li key={m.id} className={isMine ? "is-mine" : ""}>
                    <span className="br-round">{m.round === rounds ? "final" : `R${m.round}`}</span>
                    {m.bye ? (
                      <span>{nameOf(m.p1)} has no opponent and goes on</span>
                    ) : (
                      <>
                        <span className={m.winner && m.winner === m.p1 ? "is-winner" : ""}>
                          {nameOf(m.p1)}
                        </span>
                        <span className="br-vs">vs</span>
                        <span className={m.winner && m.winner === m.p2 ? "is-winner" : ""}>
                          {nameOf(m.p2)}
                        </span>
                        {m.winner && <span className="br-result">→ {nameOf(m.winner)}</span>}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="br-hint">
              Wrong result? The one who really won scans the other one&apos;s QR. The last scan
              counts.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
