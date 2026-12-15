import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runMatch } from "../src/gameSimulation.ts";
import { parseWorldConfig } from "../src/worldConfig.ts";

const roster = (...names) => names.map((name) => ({ name, stats: [1, 1, 1] }));
const emptyWorld = parseWorldConfig({}, "Test world");

test("the final two resolve a duel at the next phase and produce a recap", () => {
  const result = runMatch(emptyWorld, roster("A", "B"), () => 0.8);
  assert.deepEqual(result.days.map(({ morning, night }) => [morning.length, night.length]), [[1, 0]]);
  assert.deepEqual(result.days[0].morning[0].participants.slice().sort(), [0, 1]);
  assert.equal(result.ending, "winner");
  assert.equal(result.winners.length, 1);
  assert.equal(result.days[0].survivors, 1);
});

test("rare endings are distinct and only occupy the first 0.5% of the duel roll", () => {
  const entrants = roster("A", "B");
  const together = runMatch(emptyWorld, entrants, () => 0.00249);
  assert.equal(together.ending, "shared");
  assert.deepEqual(together.winners.slice().sort(), [0, 1]);
  const noWinner = runMatch(emptyWorld, entrants, () => 0.0025);
  assert.equal(noWinner.ending, "noWinner");
  assert.deepEqual(noWinner.winners, []);
  assert.equal(noWinner.days[0].survivors, 0);
  assert.equal(runMatch(emptyWorld, entrants, () => 0.005).ending, "winner");
});

test("an empty or nonlethal world gives every surviving player one event per phase and still finishes", () => {
  const result = runMatch(emptyWorld, roster("A", "B", "C", "D", "E"), () => 0.8);
  assert.deepEqual(result.days.slice(0, 3).map((day) => day.survivors), [5, 5, 5]);
  assert.ok(result.days.length <= 13);
  assert.ok(result.days.some((day) => day.morning.some(({ kind }) => kind === "tiebreaker")));
  const alive = new Set([0, 1, 2, 3, 4]);
  for (const { morning, night, eliminated, survivors } of result.days) {
    for (const phase of [morning, night]) {
      if (!phase.length) continue;
      assert.deepEqual(phase.flatMap(({ participants }) => participants).sort(), [...alive].sort());
      for (const encounter of phase) {
        for (const id of encounter.eliminated) alive.delete(id);
      }
    }
    assert.equal(alive.size, survivors);
    for (const id of eliminated) assert.ok(!alive.has(id));
  }
  assert.equal(result.winners.length, 1);
});

test("the preset loads and all participants are assigned across a full match", () => {
  const world = parseWorldConfig(JSON.parse(readFileSync("public/game_engines/angry_games.json", "utf8")), "");
  let seed = 41;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const names = Array.from({ length: 24 }, (_, index) => String(index));
  const { days, winners } = runMatch(world, roster(...names), random);
  assert.ok(days[0].morning.some(({ kind }) => kind === "world"));
  const alive = new Set(names.map(Number));
  for (const day of days) {
    for (const phase of [day.morning, day.night]) {
      if (!phase.length) continue;
      assert.deepEqual(phase.flatMap(({ participants }) => participants).sort(), [...alive].sort());
      for (const encounter of phase) {
        for (const id of encounter.eliminated) alive.delete(id);
      }
    }
    assert.equal(alive.size, day.survivors);
  }
  assert.deepEqual(winners.slice().sort(), [...alive].sort());
});

test("the manifest preset has engine-specific narration and complete catalog translations", () => {
  const world = parseWorldConfig(JSON.parse(readFileSync("public/game_engines/angry_games.json", "utf8")), "");
  const match = runMatch(world, roster("A", "B", "C", "D"), () => 0.05);
  assert.equal(match.worldId, "angry_game");
  assert.ok(match.days.flatMap(({ morning, night }) => [...morning, ...night])
    .some(({ event }) => event?.id === "contested-supply-cache"));

  for (const language of ["en", "it"]) {
    const shared = JSON.parse(readFileSync(`src/locales/${language}/${language}_translation.json`, "utf8")).pages.match;
    const engine = shared[match.worldId];
    assert.ok(shared.day && shared.recap);
    assert.equal(shared.ending, undefined);
    assert.ok(engine.challengeSuccess && engine.message.found && engine.ending.winner);
    assert.deepEqual(Object.keys(engine.events).sort(), world.events.map(({ id }) => id).sort());
    assert.deepEqual(Object.keys(engine.items).sort(), world.items.map(({ id }) => id).sort());
  }
});

test("invalid event effects and out-of-budget entrants are rejected", () => {
  assert.throws(() => parseWorldConfig({ events: [{
    name: "Bad event", type: "fight", players: 2,
    outcomes: { success: [{ type: "damage", target: 3, amount: 1 }] },
  }] }, ""), /target/i);
  const world = parseWorldConfig({ rulesSet: { skillPointLimit: 2 } }, "");
  assert.throws(() => runMatch(world, roster("A", "B")), /skill/i);
});

test("equipment and healing rules affect event outcomes", () => {
  const world = parseWorldConfig({
    rulesSet: { health: 4, inventory: true, healing: true },
    itemTypes: [{ type: "tool", stat: "mind" }],
    items: [{ id: "tool", type: "tool", name: "Tool", increment: 20 }],
    events: [
      {
        name: "Equipment drop", type: "resource", phase: "day", players: 1,
        outcomes: { success: [
          { type: "damage", amount: 2, target: 1 },
          { type: "heal", amount: 1, target: 1 },
          { type: "findItem", item: "tool", target: 1 },
        ] },
      },
      { name: "Navigation", type: "environmental", phase: "night", players: 1, stat: "mind" },
    ],
  }, "");
  const entrants = roster("A", "B", "C");
  const active = runMatch(world, entrants, () => 0.6).days[0];
  assert.ok(active.morning.every(({ messages }) => messages.some(({ key }) => key === "heal")));
  assert.ok(active.night.every(({ success }) => success === true));
  const disabled = runMatch({
    ...world, rulesSet: { ...world.rulesSet, inventory: false, healing: false },
  }, entrants, () => 0.6).days[0];
  assert.ok(disabled.morning.every(({ messages }) => messages.every(({ key }) => key !== "heal")));
  assert.ok(disabled.night.every(({ success }) => success === false));
});

test("trade is only available to eligible paired players and swaps retained equipment", () => {
  const world = parseWorldConfig({
    rulesSet: { cooperation: true, inventory: true, itemTrading: true, inventoryLimit: 1 },
    itemTypes: [{ type: "a", stat: "body" }, { type: "b", stat: "mind" }],
    items: [{ id: "a", type: "a", name: "A", increment: 1 }, { id: "b", type: "b", name: "B", increment: 1 }],
    events: [{
      name: "Trade", type: "friendly", phase: "day", players: 2, requires: ["itemTrading"],
      outcomes: { success: [
        { type: "findItem", item: "a", target: 1 },
        { type: "findItem", item: "b", target: 2 },
        { type: "tradeItems" },
      ] },
    }],
  }, "");
  const entrants = roster("A", "B", "C");
  const enabled = runMatch(world, entrants, () => 0.8).days[0].morning;
  assert.ok(enabled.some(({ messages }) => messages.some(({ key }) => key === "trade")));
  assert.ok(enabled.some(({ kind }) => kind === "quiet"));
  const disabled = runMatch({
    ...world, rulesSet: { ...world.rulesSet, itemTrading: false },
  }, entrants, () => 0.8).days[0].morning;
  assert.ok(disabled.every(({ kind }) => kind === "quiet"));
});

test("a lethal group outcome leaves the final pair for the duel", () => {
  const world = parseWorldConfig({
    events: [{
      name: "Arena hazard", type: "environmental", phase: "day", players: 3,
      outcomes: { success: [{ type: "damage", target: "all", amount: 10 }] },
    }],
  }, "");
  const { days, winners } = runMatch(world, roster("A", "B", "C"), () => 0.8);
  assert.equal(days[0].morning[0].eliminated.length, 1);
  assert.equal(days[0].night[0].kind, "duel");
  assert.equal(winners.length, 1);
});
