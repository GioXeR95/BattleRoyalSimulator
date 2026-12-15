import { playerStats } from "./playerDetails.ts";
import { canTradeItems, isPlayerCount, type WorldConfig, type WorldRules } from "./worldConfig.ts";

type Item = WorldConfig["items"][number];
type Effect = WorldConfig["events"][number]["success"][number];
type Ending = "winner" | "shared" | "noWinner";
type MatchMessage =
  | { key: "damage" | "heal" | "trade"; values: Record<string, string | number> }
  | { key: "found"; values: { player: string }; item: Pick<Item, "id" | "name"> };

interface Entrant {
  name: string;
  stats: readonly number[];
}

interface Player extends Entrant {
  id: number;
  hp: number;
  equipment: Map<string, Item>;
}

interface Encounter {
  kind: "world" | "quiet" | "tiebreaker" | "duel";
  participants: number[];
  eliminated: number[];
  event?: { id?: string; name: string };
  success?: boolean;
  messages: MatchMessage[];
}

interface MatchDay {
  morning: Encounter[];
  night: Encounter[];
  eliminated: number[];
  survivors: number;
}

export interface MatchResult {
  worldId: string;
  worldName: string;
  names: string[];
  days: MatchDay[];
  ending: Ending;
  winners: number[];
}

const RARE_ENDING_CHANCE = 0.0025;
const STALLED_DAY_LIMIT = 3;

export function isValidStartingAllocation(stats: readonly number[], limit: number | null) {
  return stats.length === playerStats.length
    && stats.every((stat) => Number.isSafeInteger(stat) && stat >= 0)
    && (limit === null || stats.reduce((total, stat) => total + stat, 0) <= limit);
}

function choose<T>(available: readonly T[], random: () => number) {
  return available[Math.floor(random() * available.length)];
}

function shuffle(players: Player[], random: () => number) {
  for (let index = players.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [players[index], players[other]] = [players[other], players[index]];
  }
  return players;
}

function tryEquip(equipment: Map<string, Item>, item: Item, limit: number | null) {
  const sameType = equipment.get(item.type);
  if (sameType ? sameType.increment >= item.increment : limit !== null && equipment.size >= limit) return;
  return new Map(equipment).set(item.type, item);
}

function tradeEquipment(first: Player, second: Player, limit: number | null, random: () => number) {
  const trades = [...first.equipment.values()].flatMap((offer) =>
    [...second.equipment.values()].flatMap((request) => {
      const firstGear = new Map(first.equipment);
      const secondGear = new Map(second.equipment);
      firstGear.delete(offer.type);
      secondGear.delete(request.type);
      const given = tryEquip(firstGear, request, limit);
      const received = tryEquip(secondGear, offer, limit);
      return given && received ? [{ given, received }] : [];
    })
  );
  if (trades.length === 0) return false;
  const { given, received } = choose(trades, random);
  first.equipment = given;
  second.equipment = received;
  return true;
}

function heal(player: Player, amount: number, rules: WorldRules, messages: MatchMessage[]) {
  if (!rules.healing || player.hp === 0) return;
  const recovered = Math.min(amount, rules.health - player.hp);
  if (recovered === 0) return;
  player.hp += recovered;
  messages.push({ key: "heal", values: { player: player.name, amount: recovered } });
}

export function runMatch(world: WorldConfig, entrants: readonly Entrant[], random = Math.random): MatchResult {
  const { rulesSet: rules } = world;
  if (!isPlayerCount(entrants.length)) throw new Error("Invalid roster size");
  if (!entrants.every(({ stats }) => isValidStartingAllocation(stats, rules.skillPointLimit))) {
    throw new Error("Invalid starting skill allocation");
  }

  const players: Player[] = entrants.map((entrant, id) => ({
    ...entrant,
    id,
    hp: rules.health,
    equipment: new Map(),
  }));
  const items = new Map(world.items.map((item) => [item.id, item]));
  const livePlayers = () => players.filter(({ hp }) => hp > 0);
  const days: MatchDay[] = [];
  const result: Pick<MatchResult, "ending"> = { ending: "winner" };
  let stalledDays = 0;
  const matchIsOver = () => result.ending === "shared" || livePlayers().length <= 1;

  function applyEffect(effect: Effect, group: Player[], messages: MatchMessage[]) {
    if (effect.type === "tradeItems") {
      const [first, second] = group;
      if (rules.itemTrading && canTradeItems(rules) && first.hp > 0 && second.hp > 0
        && tradeEquipment(first, second, rules.inventoryLimit, random)) {
        messages.push({ key: "trade", values: { first: first.name, second: second.name } });
      }
      return;
    }

    const targets = effect.target === "all" ? group : [group[effect.target - 1]];
    for (const player of targets) {
      if (player.hp === 0) continue;

      if (effect.type === "damage") {
        const minimumHP = livePlayers().length <= 2 ? 1 : 0;
        const damage = Math.min(effect.amount, player.hp - minimumHP);
        if (damage > 0) {
          player.hp -= damage;
          messages.push({ key: "damage", values: { player: player.name, amount: damage } });
        }
      } else if (effect.type === "heal") {
        heal(player, effect.amount, rules, messages);
      } else if (effect.type === "findItem") {
        const item = items.get(effect.item);
        if (!item) continue;
        messages.push({ key: "found", values: { player: player.name }, item });
        if (item.restores !== undefined) {
          heal(player, item.restores, rules, messages);
        } else if (rules.inventory) {
          player.equipment = tryEquip(player.equipment, item, rules.inventoryLimit) ?? player.equipment;
        }
      }
    }
  }

  function resolvePhase(phase: "day" | "night", stalled: boolean): Encounter[] {
    const alive = livePlayers();
    if (alive.length < 2) return [];
    if (alive.length === 2) {
      const roll = random();
      if (roll < RARE_ENDING_CHANCE) {
        result.ending = "shared";
      } else if (roll < 2 * RARE_ENDING_CHANCE) {
        result.ending = "noWinner";
        alive.forEach((player) => { player.hp = 0; });
      } else {
        choose(alive, random).hp = 0;
      }
      return [{
        kind: "duel",
        participants: alive.map(({ id }) => id),
        eliminated: alive.filter(({ hp }) => hp === 0).map(({ id }) => id),
        messages: [],
      }];
    }

    const pending = shuffle(alive, random);
    const encounters: Encounter[] = [];
    if (stalled) {
      const player = pending[0];
      pending.splice(0, 1);
      player.hp = 0;
      encounters.push({ kind: "tiebreaker", participants: [player.id], eliminated: [player.id], messages: [] });
    }

    const available = world.events.filter((event) =>
      (event.phase === undefined || event.phase === phase) && event.requires.every((rule) => rules[rule])
    );
    while (pending.length > 0) {
      const eligible = available.filter(({ players: size }) => size <= pending.length);
      if (eligible.length === 0) {
        const [player] = pending.splice(0, 1);
        encounters.push({ kind: "quiet", participants: [player.id], eliminated: [], messages: [] });
        continue;
      }
      const event = choose(eligible, random);
      const group = pending.splice(0, event.players);
      const stat = event.stat;
      let success = true;
      if (stat) {
        const lead = group[0];
        const score = [...lead.equipment.values()].reduce(
          (total, item) => total + (item.stat === stat ? item.increment : 0),
          lead.stats[playerStats.indexOf(stat)],
        );
        success = random() < 0.25 + 0.6 * (score / (score + 6));
      }
      const messages: MatchMessage[] = [];
      for (const effect of success ? event.success : event.failure) applyEffect(effect, group, messages);
      encounters.push({
        kind: "world",
        event: { id: event.id, name: event.name },
        success: stat ? success : undefined,
        participants: group.map(({ id }) => id),
        eliminated: group.filter(({ hp }) => hp === 0).map(({ id }) => id),
        messages,
      });
    }
    return encounters;
  }

  while (!matchIsOver()) {
    const morning = resolvePhase("day", stalledDays >= STALLED_DAY_LIMIT);
    const night = matchIsOver() ? [] : resolvePhase("night", false);
    const eliminated = [...morning, ...night].flatMap((encounter) => encounter.eliminated);
    days.push({ morning, night, eliminated, survivors: livePlayers().length });
    stalledDays = eliminated.length === 0 ? stalledDays + 1 : 0;
  }

  return {
    worldId: world.id,
    worldName: world.name,
    names: players.map(({ name }) => name),
    days,
    ending: result.ending,
    winners: livePlayers().map(({ id }) => id),
  };
}
