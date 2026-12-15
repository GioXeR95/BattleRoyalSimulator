export const playerStats = ["body", "mind", "luck"] as const;
export const playerGenders = [
  ["M", "male"],
  ["F", "female"],
  ["Altro", "other"],
] as const;

export interface PlayerDetails {
  name?: string;
  gender?: string;
  allocation?: string[];
}

export function startingAllocation(details: PlayerDetails | undefined, limit: number | null) {
  return details?.allocation ?? playerStats.map((_, index) =>
    limit === null || index < limit ? "1" : "0"
  );
}

const givenNames = ["Ari", "Cleo", "Ellis", "Ira", "Jules", "Kai", "Mika", "Noa", "Remy", "Sage"];
const surnames = ["Alder", "Ash", "Briar", "Cliff", "Finch", "Flint", "Reed", "Rowan", "Vale", "Wren"];
const fictionalNames = givenNames.flatMap((first) => surnames.map((last) => `${first} ${last}`));

export function autofillRoster(
  players: Record<number, PlayerDetails>,
  count: number,
  skillPointLimit: number | null,
) {
  const usedNames = new Set(Object.values(players).map(({ name }) => name?.trim().toLowerCase()));
  const availableNames = fictionalNames.filter((name) => !usedNames.has(name.toLowerCase()));
  const filled = { ...players };
  const budget = Math.min(skillPointLimit ?? 12, 12);

  for (let index = 0; index < count; index++) {
    const player = players[index];
    let name = player?.name;
    if (!name?.trim()) {
      const position = Math.floor(Math.random() * availableNames.length);
      [name] = availableNames.splice(position, 1);
    }

    let allocation = player?.allocation;
    if (allocation === undefined) {
      const points = playerStats.map(() => 0);
      for (let point = 0; point < budget; point++) {
        points[Math.floor(Math.random() * points.length)]++;
      }
      allocation = points.map(String);
    }

    const gender = player?.gender || playerGenders[Math.floor(Math.random() * playerGenders.length)][0];
    filled[index] = { name, gender, allocation };
  }

  return filled;
}
