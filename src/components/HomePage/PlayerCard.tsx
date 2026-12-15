import { useState } from "react";
import { useTranslation } from "react-i18next";
import "../../styles/components/HomePage/playerCard.scss";

const stats = ["body", "mind", "luck"] as const;
const genders = [
  ["M", "male"],
  ["F", "female"],
  ["Altro", "other"],
] as const;

export function PlayerCard({ playerName, hidden }: { playerName: string; hidden: boolean }) {
  const { t } = useTranslation(undefined, { keyPrefix: "components.homePage.playerCard" });
  const [profileUrl, setProfileUrl] = useState("");
  const [failedUrl, setFailedUrl] = useState("");
  const imageUrl = profileUrl.trim();
  const imageFailed = Boolean(imageUrl) && imageUrl === failedUrl;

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
        <input type="text" />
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
        <select defaultValue="">
          <option value="">—</option>
          {genders.map(([value, gender]) => (
            <option key={value} value={value}>{t(`genderOptions.${gender}`)}</option>
          ))}
        </select>
      </label>
      <div className="player-card__stats">
        {stats.map((stat) => (
          <label key={stat}>
            {t(stat)}
            <input type="number" min="0" step="1" defaultValue="1" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
