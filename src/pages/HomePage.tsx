import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { PlayerCard } from "../components/HomePage/PlayerCard";
import "../styles/pages/homePage.scss";

const phases = ["day", "night", "recap"] as const;
const eventTypes = ["fight", "resource", "friendly", "environmental"] as const;
const customWorldValue = "__custom__";

export default function HomePage() {
  const { t } = useTranslation();
  const [worlds, setWorlds] = useState<string[]>([]);
  const [worldStatus, setWorldStatus] = useState<"loading" | "ready" | "error">("loading");
  const [selectedWorld, setSelectedWorld] = useState("");
  const [customWorld, setCustomWorld] = useState<{ name: string; rules: object }>();
  const [importFailed, setImportFailed] = useState(false);
  const [playerCount, setPlayerCount] = useState("10");
  const [rosterSize, setRosterSize] = useState(10);
  const latestImport = useRef(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadWorlds() {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}game_engines/manifest.json`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Could not load world manifest");
        const files: string[] = await response.json();
        if (controller.signal.aborted) return;
        setWorlds(files.filter((file) => file.endsWith(".json") && file !== "manifest.json"));
        setWorldStatus("ready");
      } catch {
        if (!controller.signal.aborted) setWorldStatus("error");
      }
    }

    void loadWorlds();
    return () => controller.abort();
  }, []);

  async function importWorld(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    const request = ++latestImport.current;
    setImportFailed(false);

    try {
      const rules: unknown = JSON.parse(await file.text());
      if (!rules || typeof rules !== "object" || Array.isArray(rules)) {
        throw new Error("World rules must be a JSON object");
      }
      if (request !== latestImport.current) return;
      setCustomWorld({ name: file.name, rules });
      setSelectedWorld(customWorldValue);
    } catch {
      if (request === latestImport.current) setImportFailed(true);
    }
  }

  const count = Number(playerCount);
  const validCount = Number.isInteger(count) && count >= 2 && count <= 50;

  return (
    <main className="home-page">
      <section className="home-hero">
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

      <section className="home-rules" aria-labelledby="rules-title">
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

      <section className="home-setup" aria-labelledby="setup">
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
                setSelectedWorld(event.target.value);
              }}
            >
              <option value="">{t("pages.home.worldPlaceholder")}</option>
              {worlds.map((world) => (
                <option key={world} value={world}>
                  {world === "angry_games.json" ? t("pages.home.sampleWorld") : world.slice(0, -5)}
                </option>
              ))}
              {customWorld && <option value={customWorldValue}>{customWorld.name}</option>}
            </select>
          </label>
          <label>
            {t("pages.home.importLabel")}
            <input type="file" accept=".json,application/json" onChange={importWorld} />
          </label>
        </div>
        {worldStatus !== "ready" && <p role="status">{t(`pages.home.worldStatus.${worldStatus}`)}</p>}
        {importFailed && <p className="home-setup__error" role="alert">{t("pages.home.importError")}</p>}

        <div className="home-roster" hidden={!selectedWorld}>
          <div className="home-roster__heading">
            <h3>{t("pages.home.rosterTitle")}</h3>
            <label>
              {t("pages.home.playerCountLabel")}
              <input
                type="number"
                min="2"
                max="50"
                step="1"
                value={playerCount}
                aria-invalid={!validCount}
                aria-describedby={validCount ? undefined : "player-count-error"}
                onChange={(event) => {
                  setPlayerCount(event.target.value);
                  const nextCount = event.target.valueAsNumber;
                  if (Number.isInteger(nextCount) && nextCount >= 2 && nextCount <= 50) {
                    setRosterSize((size) => Math.max(size, nextCount));
                  }
                }}
              />
            </label>
          </div>
          {!validCount && <p id="player-count-error" role="status">{t("pages.home.playerCountError")}</p>}
          <div className="home-roster__grid" hidden={!validCount}>
            {Array.from({ length: rosterSize }, (_, index) => (
              <PlayerCard
                key={index}
                hidden={index >= count}
                playerName={t("pages.home.playerLabel", { number: index + 1 })}
              />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
