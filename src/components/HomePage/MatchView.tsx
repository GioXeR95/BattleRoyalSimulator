import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { MatchResult } from "../../gameSimulation";

interface MatchViewProps {
  match: MatchResult;
  onReturn: () => void;
}

const phases = ["morning", "night"] as const;

export function MatchView({ match, onReturn }: MatchViewProps) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: "pages.match" });
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    title.current?.focus();
  }, []);

  const list = new Intl.ListFormat(i18n.resolvedLanguage, { type: "conjunction" });
  const groupName = (ids: number[]) => list.format(ids.map((id) => match.names[id]));
  const engineKey = match.worldId;

  return (
    <section className="home-setup match" aria-labelledby="match-title">
      <div className="match__header">
        <h1 id="match-title" tabIndex={-1} ref={title}>{match.worldName}</h1>
        <button className="home-world__reset" type="button" onClick={onReturn}>{t("returnToSetup")}</button>
      </div>
      <p className="match__result">{t(`${engineKey}.ending.${match.ending}`, { players: groupName(match.winners) })}</p>
      {match.days.map((day, index) => {
        const number = index + 1;
        return (
          <details className="match__day" key={number} open={index === 0}>
            <summary>{t("day", { number })}</summary>
            {phases.map((phase) => day[phase].length > 0 && (
              <section key={phase}>
                <h2>{t(phase, { number })}</h2>
                <ul className="match__encounters">
                  {day[phase].map((encounter, position) => {
                    const event = encounter.event;
                    const heading = event?.id
                      ? t(`${engineKey}.events.${event.id}`, { defaultValue: event.name })
                      : event?.name ?? t(`${engineKey}.event.${encounter.kind}`);
                    return (
                      <li key={position}>
                        <h3>{heading}</h3>
                        <p>{groupName(encounter.participants)}</p>
                        {encounter.success !== undefined && (
                          <p>{t(`${engineKey}.${encounter.success ? "challengeSuccess" : "challengeFailure"}`)}</p>
                        )}
                        {encounter.messages.map((message, index) => {
                          const values = message.key === "found"
                            ? {
                                ...message.values,
                                item: t(`${engineKey}.items.${message.item.id}`, { defaultValue: message.item.name }),
                              }
                            : message.values;
                          return <p key={index}>{t(`${engineKey}.message.${message.key}`, values)}</p>;
                        })}
                        {encounter.eliminated.length > 0 && encounter.kind !== "duel" && (
                          <p>{t("eliminated", { players: groupName(encounter.eliminated) })}</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            <section>
              <h2>{t("recap", { number })}</h2>
              <p>{t("survivors", { count: day.survivors })}</p>
              {day.eliminated.length > 0 && <p>{t("eliminated", { players: groupName(day.eliminated) })}</p>}
            </section>
          </details>
        );
      })}
    </section>
  );
}
