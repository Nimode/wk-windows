import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  defaultPasswordOptions,
  generatePassword,
  PASSWORD_LENGTH_MAX,
  PASSWORD_LENGTH_MIN,
  type PasswordCharset,
  type PasswordOptions,
} from "../crypto/password-generator";

const CHARSET_LABEL_KEYS = {
  upper: "vault:generator.upper",
  lower: "vault:generator.lower",
  digits: "vault:generator.digits",
  symbols: "vault:generator.symbols",
} as const satisfies Record<PasswordCharset, string>;

type PasswordGeneratorPanelProps = { onUse: (password: string) => void };

export function PasswordGeneratorPanel({ onUse }: PasswordGeneratorPanelProps) {
  const { t } = useTranslation();
  const [options, setOptions] = useState<PasswordOptions>(
    defaultPasswordOptions,
  );
  const [preview, setPreview] = useState(() =>
    generatePassword(defaultPasswordOptions),
  );

  const update = (next: PasswordOptions) => {
    const anySet = (Object.keys(CHARSET_LABEL_KEYS) as PasswordCharset[]).some(
      (name) => next[name],
    );
    if (!anySet) return;
    setOptions(next);
    setPreview(generatePassword(next));
  };

  return (
    <fieldset className="flex flex-col gap-3 rounded-md border p-3">
      <legend className="px-1 font-medium text-sm">
        {t("vault:generator.title")}
      </legend>
      <output
        aria-live="polite"
        className="break-all rounded bg-muted/60 px-2 py-1.5 font-mono text-sm"
      >
        {preview}
      </output>
      <label className="flex items-center gap-3 text-sm">
        <span className="shrink-0">
          {t("vault:generator.length", { length: options.length })}
        </span>
        <input
          type="range"
          min={PASSWORD_LENGTH_MIN}
          max={PASSWORD_LENGTH_MAX}
          value={options.length}
          onChange={(event) =>
            update({ ...options, length: Number(event.target.value) })
          }
          className="w-full accent-primary"
        />
      </label>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {(Object.keys(CHARSET_LABEL_KEYS) as PasswordCharset[]).map((name) => (
          <label key={name} className="flex items-center gap-1.5 text-sm">
            <Checkbox
              checked={options[name]}
              onCheckedChange={(checked) =>
                update({ ...options, [name]: checked === true })
              }
            />
            {t(CHARSET_LABEL_KEYS[name])}
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setPreview(generatePassword(options))}
        >
          <RefreshCw aria-hidden />
          {t("vault:generator.regenerate")}
        </Button>
        <Button type="button" size="sm" onClick={() => onUse(preview)}>
          {t("vault:generator.use")}
        </Button>
      </div>
    </fieldset>
  );
}
