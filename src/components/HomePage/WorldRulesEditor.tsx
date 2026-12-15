import { useId, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { canTradeItems, isPositiveInteger, type WorldRules } from "../../worldConfig";

const toggles = ["cooperation", "inventory", "healing", "itemTrading"] as const;
const numericRules = ["health", "inventoryLimit", "skillPointLimit"] as const;
type NumericRule = (typeof numericRules)[number];

interface WorldRulesEditorProps {
  rules: WorldRules;
  onChange: (rules: WorldRules) => void;
  onReset: () => void;
}

export function WorldRulesEditor({ rules, onChange, onReset }: WorldRulesEditorProps) {
  const { t } = useTranslation(undefined, { keyPrefix: "pages.home.worldSummary" });
  const [invalidInputs, setInvalidInputs] = useState<Partial<Record<NumericRule, string>>>({});
  const id = useId();
  const tradingAvailable = canTradeItems(rules);

  function updateNumber(rule: NumericRule, event: ChangeEvent<HTMLInputElement>) {
    const { value, valueAsNumber, validity } = event.currentTarget;
    const optionalEmpty = rule !== "health" && value === "" && !validity.badInput;

    if (!optionalEmpty && !isPositiveInteger(valueAsNumber)) {
      setInvalidInputs((inputs) => ({ ...inputs, [rule]: value }));
      return;
    }

    setInvalidInputs((inputs) => ({ ...inputs, [rule]: undefined }));
    onChange({ ...rules, [rule]: optionalEmpty ? null : valueAsNumber });
  }

  return (
    <fieldset className="home-world__editor">
      <legend>{t("editableRules")}</legend>
      <p>{t("setupOnly")}</p>
      <div className="home-world__toggles">
        {toggles.map((rule) => (
          <label key={rule}>
            <input
              type="checkbox"
              name={rule}
              checked={rules[rule]}
              disabled={rule === "itemTrading" && !tradingAvailable}
              aria-describedby={rule === "itemTrading" && !tradingAvailable ? `${id}-trading` : undefined}
              onChange={(event) => {
                const next = { ...rules, [rule]: event.currentTarget.checked };
                onChange({ ...next, itemTrading: next.itemTrading && canTradeItems(next) });
              }}
            />
            {t(rule)}
          </label>
        ))}
      </div>
      {!tradingAvailable && <p id={`${id}-trading`}>{t("tradingRequires")}</p>}
      <div className="home-setup__fields">
        {numericRules.map((rule) => {
          const disabled = rule === "inventoryLimit" && !rules.inventory;
          const invalidValue = disabled ? undefined : invalidInputs[rule];
          const errorId = `${id}-${rule}`;
          return (
            <div key={rule}>
              <label>
                {t(rule)}
                <input
                  type="number"
                  name={rule}
                  min="1"
                  step="1"
                  required={rule === "health"}
                  disabled={disabled}
                  placeholder={rule === "health" ? undefined : t("unlimited")}
                  value={invalidValue ?? rules[rule] ?? ""}
                  aria-invalid={invalidValue !== undefined || undefined}
                  aria-describedby={invalidValue !== undefined ? errorId : undefined}
                  onChange={(event) => updateNumber(rule, event)}
                />
              </label>
              {invalidValue !== undefined && (
                <p id={errorId} className="home-setup__error" role="status">{t("invalidNumber")}</p>
              )}
            </div>
          );
        })}
      </div>
      <button
        className="home-world__reset"
        type="button"
        onClick={() => {
          setInvalidInputs({});
          onReset();
        }}
      >
        {t("resetRules")}
      </button>
    </fieldset>
  );
}
