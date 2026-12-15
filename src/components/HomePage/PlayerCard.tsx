import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { playerGenders, playerStats, type PlayerDetails } from "../../playerDetails";
import "../../styles/components/HomePage/playerCard.scss";

interface PlayerCardProps {
  playerName: string;
  hidden: boolean;
  skillPointLimit: number | null;
  details: PlayerDetails | undefined;
  onChange: (changes: PlayerDetails) => void;
}

export function PlayerCard({ playerName, hidden, skillPointLimit, details, onChange }: PlayerCardProps) {
  const { t } = useTranslation(undefined, { keyPrefix: "components.homePage.playerCard" });
  const [profileUrl, setProfileUrl] = useState("");
  const [failedUrl, setFailedUrl] = useState("");
  const budgetId = useId();
  const imageUrl = profileUrl.trim();
  const imageFailed = Boolean(imageUrl) && imageUrl === failedUrl;
  const points = details?.allocation ?? playerStats.map((_, index) =>
    skillPointLimit === null || index < skillPointLimit ? "1" : "0"
  );
  const spent = points.reduce((total, value) => total + Number(value), 0);
  const remaining = skillPointLimit === null ? null : skillPointLimit - spent;
  const overLimit = remaining !== null && remaining < 0;

  return (
    <fieldset className="player-card" hidden={hidden} disabled={hidden}>
      <legend>{playerName}</legend>
      {imageUrl && !imageFailed && (
        <img
          key={imageUrl}
          src={imageUrl}
          alt=""
          className="player-card__image"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(imageUrl)}
        />
      )}
      {imageFailed && <p role="status">{t("imageError")}</p>}
      <label>
        {t("nameLabel")}
        <input
          type="text"
          value={details?.name ?? ""}
          onChange={(event) => onChange({ name: event.currentTarget.value })}
        />
      </label>
      <label>
        {t("urlPhotoLabel")}
        <input
          type="url"
          value={profileUrl}
          onChange={(event) => {
            setFailedUrl("");
            setProfileUrl(event.target.value);
          }}
        />
      </label>
      <label>
        {t("genderOptions.label")}
        <select
          value={details?.gender ?? ""}
          onChange={(event) => onChange({ gender: event.currentTarget.value })}
        >
          <option value="">—</option>
          {playerGenders.map(([value, gender]) => (
            <option key={value} value={value}>{t(`genderOptions.${gender}`)}</option>
          ))}
        </select>
      </label>
      <div className="player-card__stats">
        {playerStats.map((stat, index) => {
          const current = Number(points[index]);
          const max = remaining === null ? undefined : Math.max(0, current + remaining);
          return (
            <label key={stat}>
              {t(stat)}
              <input
                type="number"
                min="0"
                max={max}
                step="1"
                value={points[index]}
                aria-describedby={remaining === null ? undefined : budgetId}
                aria-invalid={overLimit || undefined}
                onChange={(event) => {
                  const { value, valueAsNumber } = event.currentTarget;
                  if (value !== "" && (!Number.isSafeInteger(valueAsNumber) || valueAsNumber < 0)) return;
                  const allowed = max === undefined ? valueAsNumber : Math.max(current, max);
                  const next = valueAsNumber > allowed ? String(allowed) : value;
                  onChange({ allocation: points.map((point, position) => position === index ? next : point) });
                }}
              />
            </label>
          );
        })}
      </div>
      {remaining !== null && (
        <p id={budgetId} className={overLimit ? "home-setup__error" : undefined} role="status">
          {overLimit
            ? t("skillBudgetExceeded", { points: -remaining })
            : t("skillBudget", { remaining, limit: skillPointLimit })}
        </p>
      )}
    </fieldset>
  );
}
