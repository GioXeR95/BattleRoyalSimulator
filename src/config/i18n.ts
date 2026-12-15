import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import { DEFAULT_LANGUAGE } from "../constants";
import languageResources from "../locales";

export const languageOptions = Object.entries(languageResources).map(([value, resource]) => ({
  value,
  label: resource.translation.language,
}));

function updateDocumentLanguage() {
  document.documentElement.lang = i18n.resolvedLanguage ?? DEFAULT_LANGUAGE;
  document.title = i18n.t("appName");
}

i18n.on("languageChanged", updateDocumentLanguage);

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: languageOptions.map(({ value }) => value),
    load: "languageOnly",
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
    },
    interpolation: { escapeValue: false },
    resources: languageResources,
  });

export default i18n;
