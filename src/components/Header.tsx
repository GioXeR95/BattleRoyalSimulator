import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { DEFAULT_LANGUAGE } from "../constants";
import { languageOptions } from "../config/i18n";

interface HeaderProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
}

export function Header({ theme, onToggleTheme }: HeaderProps) {
  const { t, i18n } = useTranslation();

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link to="/" className="site-header__brand" aria-label={t("components.header.home")}>
          <span className="site-header__mark" aria-hidden="true" />
          {t("appName")}
        </Link>
        <div className="site-header__controls">
          <select
            value={i18n.resolvedLanguage ?? DEFAULT_LANGUAGE}
            aria-label={t("components.header.language")}
            onChange={(event) => void i18n.changeLanguage(event.target.value)}
          >
            {languageOptions.map(({ value, label }) => (
              <option key={value} value={value} lang={value}>{label}</option>
            ))}
          </select>
          <button type="button" onClick={onToggleTheme}>
            {t(theme === "dark" ? "components.header.themeLight" : "components.header.themeDark")}
          </button>
        </div>
      </div>
    </header>
  );
}
