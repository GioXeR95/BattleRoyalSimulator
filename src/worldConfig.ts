export const DEFAULT_PLAYER_COUNT = 10;
export const MIN_PLAYER_COUNT = 2;
export const MAX_PLAYER_COUNT = 50;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readCatalog(value: unknown) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every(isRecord)) {
    throw new Error("World catalogs must be arrays of objects");
  }
  return value;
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

  const { name, events, items, itemTypes, rulesSet = {} } = value;
  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    throw new Error("World name must be a non-empty string");
  }
  if (!isRecord(rulesSet)) throw new Error("World rulesSet must be an object");
  if (rulesSet.health === null) throw new Error("Starting health must be a positive integer");

  const cooperation = readToggle(rulesSet.cooperation);
  const inventory = readToggle(rulesSet.inventory);
  const itemTrading = readToggle(rulesSet.itemTrading);

  return {
    name: name?.trim() ?? fallbackName,
    events: readCatalog(events),
    items: readCatalog(items),
    itemTypes: readCatalog(itemTypes),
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
