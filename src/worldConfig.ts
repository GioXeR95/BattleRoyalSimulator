import { playerStats } from "./playerDetails.ts";

export const DEFAULT_PLAYER_COUNT = 10;
export const MIN_PLAYER_COUNT = 2;
export const MAX_PLAYER_COUNT = 50;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readCatalog(value: unknown): Record<string, unknown>[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every(isRecord)) {
    throw new Error("World catalogs must be arrays of objects");
  }
  return value;
}

type Stat = (typeof playerStats)[number];
type Target = number | "all";
type RuleToggle = (typeof ruleToggles)[number];
type WorldEffect =
  | { type: "damage" | "heal"; target: Target; amount: number }
  | { type: "findItem"; target: Target; item: string }
  | { type: "tradeItems" };

const ruleToggles = ["cooperation", "inventory", "healing", "itemTrading"] as const;
const eventTypes = ["fight", "resource", "friendly", "environmental"] as const;

function isStat(value: unknown): value is Stat {
  return playerStats.some((stat) => stat === value);
}

function isRuleToggle(value: unknown): value is RuleToggle {
  return ruleToggles.some((rule) => rule === value);
}

function readName(value: unknown, field: string) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`Invalid ${field}`);
  return value.trim();
}

function readTranslationId(value: unknown, field: string) {
  if (typeof value !== "string" || !/^[a-z0-9]+(?:[_-][a-z0-9]+)*$/.test(value)) {
    throw new Error(`Invalid ${field}`);
  }
  return value;
}

function readItems(items: unknown, types: unknown) {
  const itemTypes = readCatalog(types).map(({ type, stat }) => {
    if (stat !== null && !isStat(stat)) throw new Error("Invalid item type stat");
    return { type: readName(type, "item type"), stat };
  });
  const statsByType = new Map(itemTypes.map(({ type, stat }) => [type, stat]));
  if (statsByType.size !== itemTypes.length) throw new Error("Duplicate item types");

  const catalog = readCatalog(items).map(({ id, name, type, increment, restores, description }) => {
    const itemName = readName(name, "item name");
    const itemType = readName(type, "item type");
    const stat = statsByType.get(itemType);
    if (stat === undefined) throw new Error("Unknown item type");
    if (increment !== 0 && !isPositiveInteger(increment)) throw new Error("Invalid item increment");
    if (restores !== undefined && (!isPositiveInteger(restores) || stat !== null)) {
      throw new Error("Invalid consumable HP");
    }
    return {
      id: id === undefined ? itemName : readName(id, "item ID"),
      name: itemName,
      type: itemType,
      stat,
      increment,
      restores,
      description: typeof description === "string" ? description : "",
    };
  });
  if (new Set(catalog.map(({ id }) => id)).size !== catalog.length) throw new Error("Duplicate item IDs");
  return { items: catalog, itemTypes };
}

function readEffects(raw: unknown, players: number, itemIds: ReadonlySet<string>): WorldEffect[] {
  return readCatalog(raw).map(({ type, target, amount, item }) => {
    if (type === "tradeItems" && players === 2) return { type };
    if (target !== "all" && (!isPositiveInteger(target) || target > players)) {
      throw new Error("Invalid event effect target");
    }
    if ((type === "damage" || type === "heal") && isPositiveInteger(amount)) return { type, target, amount };
    if (type === "findItem" && typeof item === "string" && itemIds.has(item)) return { type, target, item };
    throw new Error("Invalid event effect");
  });
}

function readEvents(raw: unknown, itemIds: ReadonlySet<string>) {
  return readCatalog(raw).map(({ id, name, type, phase, players, stat, requires = [], outcomes = {} }) => {
    if (!isPositiveInteger(players) || players > MAX_PLAYER_COUNT) throw new Error("Invalid event size");
    if (!eventTypes.some((eventType) => eventType === type)) throw new Error("Invalid event type");
    if (phase !== undefined && phase !== "day" && phase !== "night") throw new Error("Invalid event phase");
    if (stat !== undefined && !isStat(stat)) throw new Error("Invalid challenge stat");
    if (!Array.isArray(requires) || !requires.every(isRuleToggle)) throw new Error("Invalid event rule requirements");
    if (!isRecord(outcomes)) throw new Error("Invalid event outcomes");
    return {
      id: id === undefined ? undefined : readTranslationId(id, "event ID"),
      name: readName(name, "event name"),
      type,
      phase,
      players,
      stat,
      requires,
      success: readEffects(outcomes.success, players, itemIds),
      failure: readEffects(outcomes.failure, players, itemIds),
    };
  });
}

function readToggle(value: unknown) {
  if (value === undefined) return false;
  if (typeof value !== "boolean") throw new Error("Rule toggle must be a boolean");
  return value;
}

function readLimit(value: unknown) {
  if (value === undefined || value === null) return null;
  if (!isPositiveInteger(value)) {
    throw new Error("Rule limit must be a positive integer or null");
  }
  return value;
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}

export function isPlayerCount(value: unknown): value is number {
  return isPositiveInteger(value) && value >= MIN_PLAYER_COUNT && value <= MAX_PLAYER_COUNT;
}

function readDefaultPlayerCount(value: unknown) {
  if (value === undefined) return DEFAULT_PLAYER_COUNT;
  if (!isPlayerCount(value)) throw new Error("Default player count must be between 2 and 50");
  return value;
}

export function canTradeItems({ cooperation, inventory }: { cooperation: boolean; inventory: boolean }) {
  return cooperation && inventory;
}

export function parseWorldConfig(value: unknown, fallbackName: string) {
  if (!isRecord(value)) throw new Error("World configuration must be an object");

  const { id, name, events, items, itemTypes, rulesSet = {} } = value;
  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    throw new Error("World name must be a non-empty string");
  }
  if (!isRecord(rulesSet)) throw new Error("World rulesSet must be an object");
  if (rulesSet.health === null) throw new Error("Starting health must be a positive integer");

  const cooperation = readToggle(rulesSet.cooperation);
  const inventory = readToggle(rulesSet.inventory);
  const itemTrading = readToggle(rulesSet.itemTrading);
  const catalog = readItems(items, itemTypes);

  return {
    id: id === undefined ? fallbackName : readTranslationId(id, "world ID"),
    name: name?.trim() ?? fallbackName,
    events: readEvents(events, new Set(catalog.items.map(({ id }) => id))),
    ...catalog,
    rulesSet: {
      cooperation,
      inventory,
      health: readLimit(rulesSet.health) ?? 1,
      healing: readToggle(rulesSet.healing),
      itemTrading: itemTrading && canTradeItems({ cooperation, inventory }),
      inventoryLimit: readLimit(rulesSet.inventoryLimit),
      skillPointLimit: readLimit(rulesSet.skillPointLimit),
      defaultPlayerCount: readDefaultPlayerCount(rulesSet.defaultPlayerCount),
    },
  };
}

export type WorldConfig = ReturnType<typeof parseWorldConfig>;
export type WorldRules = WorldConfig["rulesSet"];
