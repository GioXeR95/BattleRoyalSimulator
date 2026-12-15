import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { MatchView } from "../components/HomePage/MatchView";
import { PlayerCard } from "../components/HomePage/PlayerCard";
import { WorldRulesEditor } from "../components/HomePage/WorldRulesEditor";
import { isValidStartingAllocation, runMatch, type MatchResult } from "../gameSimulation";
import { autofillRoster, startingAllocation, type PlayerDetails } from "../playerDetails";
import {
  DEFAULT_PLAYER_COUNT,
  MAX_PLAYER_COUNT,
  MIN_PLAYER_COUNT,
  isPlayerCount,
  parseWorldConfig,
  type WorldConfig,
  type WorldRules,
} from "../worldConfig";
import "../styles/pages/homePage.scss";

const phases = ["day", "night", "recap"] as const;
const eventTypes = ["fight", "resource", "friendly", "environmental"] as const;
const customWorldValue = "__custom__";
const worldDirectory = `${import.meta.env.BASE_URL}game_engines/`;

async function loadWorldJson(file: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(`${worldDirectory}${encodeURIComponent(file)}`, { signal });
  if (!response.ok) throw new Error(`Could not load ${file}`);
  return response.json();
}

export default function HomePage() {
  const { t } = useTranslation();
  const [worlds, setWorlds] = useState<{ file: string; config: WorldConfig }[]>([]);
  const [worldStatus, setWorldStatus] = useState<"loading" | "ready" | "partial" | "error">("loading");
  const [selectedWorld, setSelectedWorld] = useState("");
  const [customWorld, setCustomWorld] = useState<{ config: WorldConfig; uploadId: number }>();
  const [ruleOverrides, setRuleOverrides] = useState<Partial<Record<string, WorldRules>>>({});
  const [importFailed, setImportFailed] = useState(false);
  const [playerCount, setPlayerCount] = useState(String(DEFAULT_PLAYER_COUNT));
  const [rosterSize, setRosterSize] = useState(DEFAULT_PLAYER_COUNT);
  const [playerDetails, setPlayerDetails] = useState<Record<number, PlayerDetails>>({});
  const [match, setMatch] = useState<MatchResult>();
  const playButton = useRef<HTMLButtonElement>(null);
  const latestImport = useRef(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadWorlds() {
      try {
        const manifest = await loadWorldJson("manifest.json", controller.signal);
        if (!Array.isArray(manifest)) throw new Error("Invalid world manifest");
        const files = new Set(manifest.filter((file): file is string =>
          typeof file === "string" && /^[^/\\]+\.json$/.test(file) && file !== "manifest.json"
        ));
        const results = await Promise.allSettled(Array.from(files, async (file) => ({
          file,
          config: parseWorldConfig(await loadWorldJson(file, controller.signal), file.slice(0, -5)),
        })));
        if (controller.signal.aborted) return;
        const loaded = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
        setWorlds(loaded);
        setWorldStatus(loaded.length === 0 ? "error" : loaded.length < files.size ? "partial" : "ready");
      } catch {
        if (!controller.signal.aborted) setWorldStatus("error");
      }
    }

    void loadWorlds();
    return () => controller.abort();
  }, []);

  function updatePlayerCount(value: string) {
    setPlayerCount(value);
    const count = Number(value);
    if (isPlayerCount(count)) setRosterSize((size) => Math.max(size, count));
  }

  function selectWorld(file: string, config?: WorldConfig) {
    setSelectedWorld(file);
    if (config) updatePlayerCount(String(config.rulesSet.defaultPlayerCount));
  }

  async function importWorld(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    const request = ++latestImport.current;
    setImportFailed(false);

    try {
      const config = parseWorldConfig(JSON.parse(await file.text()), file.name);
      if (request !== latestImport.current) return;
      setCustomWorld({ config, uploadId: request });
      setRuleOverrides((overrides) => ({ ...overrides, [customWorldValue]: undefined }));
      selectWorld(customWorldValue, config);
    } catch {
      if (request === latestImport.current) setImportFailed(true);
    }
  }

  const count = Number(playerCount);
  const validCount = isPlayerCount(count);
  const world = selectedWorld === customWorldValue
    ? customWorld?.config
    : worlds.find(({ file }) => file === selectedWorld)?.config;
  const activeRules = ruleOverrides[selectedWorld] ?? world?.rulesSet;
  const roster = validCount ? Array.from({ length: count }, (_, index) => ({
    name: playerDetails[index]?.name?.trim() || t("pages.home.playerLabel", { number: index + 1 }),
    stats: startingAllocation(playerDetails[index], activeRules?.skillPointLimit ?? null).map(Number),
  })) : [];
  const validAllocation = roster.every(({ stats }) =>
    isValidStartingAllocation(stats, activeRules?.skillPointLimit ?? null)
  );

  return (
    <main className="home-page">
      {match && (
        <MatchView
          match={match}
          onReturn={() => {
            setMatch(undefined);
            requestAnimationFrame(() => playButton.current?.focus());
          }}
        />
      )}
      <section className="home-hero" hidden={!!match}>
        <div className="home-hero__content">
          <h1>{t("pages.home.title")}</h1>
          <p>{t("pages.home.intro")}</p>
          <a className="home-button" href="#setup">{t("pages.home.setupLink")}</a>
        </div>
        <section className="home-cycle" aria-labelledby="cycle-title">
          <h2 id="cycle-title">{t("pages.home.cycleTitle")}</h2>
          <ol>
            {phases.map((phase) => (
              <li key={phase}>
                <span className={`home-cycle__marker home-cycle__marker--${phase}`} aria-hidden="true" />
                <div>
                  <h3>{t(`pages.home.phases.${phase}.title`)}</h3>
                  <p>{t(`pages.home.phases.${phase}.description`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </section>

      <section className="home-rules" aria-labelledby="rules-title" hidden={!!match}>
        <h2 id="rules-title">{t("pages.home.rulesTitle")}</h2>
        <p>{t("pages.home.rulesDescription")}</p>
        <dl>
          {eventTypes.map((type) => (
            <div key={type}>
              <dt>{t(`pages.home.events.${type}.title`)}</dt>
              <dd>{t(`pages.home.events.${type}.description`)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="home-setup" aria-labelledby="setup" hidden={!!match}>
        <h2 id="setup">{t("pages.home.setupTitle")}</h2>
        <p>{t("pages.home.setupDescription")}</p>
        <div className="home-setup__fields">
          <label>
            {t("pages.home.worldLabel")}
            <select
              value={selectedWorld}
              onChange={(event) => {
                latestImport.current++;
                setImportFailed(false);
                const file = event.currentTarget.value;
                const config = file === customWorldValue
                  ? customWorld?.config
                  : worlds.find((preset) => preset.file === file)?.config;
                selectWorld(file, config);
              }}
            >
              <option value="">{t("pages.home.worldPlaceholder")}</option>
              {worlds.map(({ file, config }) => (
                <option key={file} value={file}>
                  {config.name}
                </option>
              ))}
              {customWorld && <option value={customWorldValue}>{customWorld.config.name}</option>}
            </select>
          </label>
          <label>
            {t("pages.home.importLabel")}
            <input type="file" accept=".json,application/json" onChange={importWorld} />
          </label>
        </div>
        {worldStatus !== "ready" && <p role="status">{t(`pages.home.worldStatus.${worldStatus}`)}</p>}
        {importFailed && <p className="home-setup__error" role="alert">{t("pages.home.importError")}</p>}

        {world && activeRules && (
          <div className="home-world">
            <h3>{t("pages.home.worldSummary.title", { name: world.name })}</h3>
            <p>{t("pages.home.worldSummary.catalog", { events: world.events.length, items: world.items.length })}</p>
            <WorldRulesEditor
              key={selectedWorld === customWorldValue ? customWorld?.uploadId : selectedWorld}
              rules={activeRules}
              onChange={(rules) =>
                setRuleOverrides((overrides) => ({ ...overrides, [selectedWorld]: rules }))
              }
              onReset={() =>
                setRuleOverrides((overrides) => ({ ...overrides, [selectedWorld]: undefined }))
              }
            />
          </div>
        )}

        <div className="home-roster" hidden={!world}>
          <div className="home-roster__heading">
            <h3>{t("pages.home.rosterTitle")}</h3>
            <label>
              {t("pages.home.playerCountLabel")}
              <input
                type="number"
                min={MIN_PLAYER_COUNT}
                max={MAX_PLAYER_COUNT}
                step="1"
                value={playerCount}
                aria-invalid={!validCount}
                aria-describedby={validCount ? undefined : "player-count-error"}
                onChange={(event) => updatePlayerCount(event.currentTarget.value)}
              />
            </label>
            <button
              type="button"
              className="home-roster__autofill"
              disabled={!world || !validCount}
              onClick={() => setPlayerDetails(autofillRoster(playerDetails, count, activeRules?.skillPointLimit ?? null))}
            >
              {t("pages.home.autofillPlayers")}
            </button>
            <button
              ref={playButton}
              type="button"
              className="home-roster__play"
              disabled={!world || !validCount || !validAllocation}
              onClick={() => {
                if (world && activeRules) setMatch(runMatch({ ...world, rulesSet: activeRules }, roster));
              }}
            >
              {t("pages.home.play")}
            </button>
          </div>
          {!validCount && <p id="player-count-error" role="status">{t("pages.home.playerCountError")}</p>}
          <div className="home-roster__grid" hidden={!validCount}>
            {Array.from({ length: rosterSize }, (_, index) => (
              <PlayerCard
                key={index}
                hidden={index >= count}
                playerName={t("pages.home.playerLabel", { number: index + 1 })}
                skillPointLimit={activeRules?.skillPointLimit ?? null}
                details={playerDetails[index]}
                onChange={(changes) => setPlayerDetails((players) => ({
                  ...players,
                  [index]: { ...players[index], ...changes },
                }))}
              />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
