"use client";

import { useId, useRef, useState, type ComponentProps, type FormEvent, type InputEvent, type ReactNode } from "react";
import { useDictionary } from "@/components/DictionaryProvider";
import type { Dictionary } from "@/lib/dictionaries";

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * @brief choisit le message d'erreur traduit selon ce qui ne va pas dans le champ
 * @details field.validity est rempli par le navigateur (champ vide, e-mail mal écrit, trop long...)
 */
function validationMessage(field: Field, v: Dictionary["validation"]): string {
  const state = field.validity;
  if (state.valueMissing) return v.required;
  if (state.typeMismatch && field.type === "email") return v.email;
  if (state.tooShort) return v.too_short.replace("{min}", String(field.minLength));
  if (state.tooLong) return v.too_long.replace("{max}", String(field.maxLength));
  if (state.patternMismatch) return v.pattern;
  return v.invalid;
}

/**
 * @brief remplace les bulles d'erreur du navigateur (en anglais par défaut) par nos messages traduits
 * @details onInvalid : le navigateur a refusé le champ, on lui donne notre texte (setCustomValidity)
 *          onInput : l'utilisateur tape, on efface notre texte, sinon le champ resterait bloqué en erreur
 */
function useTranslatedValidation<T extends Field>(
  onInvalid?: (event: FormEvent<T>) => void,
  onInput?: (event: InputEvent<T>) => void,
) {
  const { dict } = useDictionary();
  return {
    onInvalid: (event: FormEvent<T>) => {
      const field = event.currentTarget;
      field.setCustomValidity("");
      if (!field.validity.valid) {
        field.setCustomValidity(validationMessage(field, dict.validation));
      }
      onInvalid?.(event);
    },
    onInput: (event: InputEvent<T>) => {
      event.currentTarget.setCustomValidity("");
      onInput?.(event);
    },
  };
}

type BorderColor = "purple" | "red" | "darkgreen";

const borderColors: Record<BorderColor, string> = {
  purple: "border-purple focus-visible:outline-purple",
  red: "border-red focus-visible:outline-red",
  darkgreen: "border-dark-green focus-visible:outline-dark-green",
};

type FormFieldProps = {
  label: string;
  error?: string;
  hint?: string;
  hideLabel?: boolean;
  wrapperClassName?: string;
  borderColor?: BorderColor;
  fileButtonLabel?: string;
  noFileLabel?: string;
} & ComponentProps<"input">;

export function FormField({
  label, error, hint, hideLabel = false,
  wrapperClassName = "", className = "", id,
  borderColor = "red",
  fileButtonLabel = "", noFileLabel = "",
  onChange, onInvalid, onInput, ...inputProps
}: FormFieldProps) {
  const validation = useTranslatedValidation(onInvalid, onInput);
  const base =
    `rounded border-2 px-3 py-2 w-full text-base focus-visible:outline-2 focus-visible:outline-offset-2 ${borderColors[borderColor]}`;
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const fileNameId = `${inputId}-filename`;
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");

  const isFile = inputProps.type === "file";

  const describedBy =
    [hint && hintId, isFile && fileNameId, error && errorId]
      .filter(Boolean).join(" ") || undefined;

  const fileButton =
    "inline-block w-fit cursor-pointer rounded-lg border-2 border-solid border-red bg-red px-4 py-2 " +
    "font-bold text-yellow hover:bg-yellow hover:text-red " +
    "peer-focus-visible:bg-yellow peer-focus-visible:text-red " +
    "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-red";

  return (
    <div className={`flex flex-col gap-1 ${wrapperClassName}`}>
      <label htmlFor={inputId} className={hideLabel ? "sr-only" : "text-sm font-medium"}>
        {label}
      </label>
      {hint && <p id={hintId} className="text-sm">{hint}</p>}

      {isFile ? (
        <div className="flex flex-col items-center gap-2">
          <input
            {...inputProps}
            {...validation}
            ref={fileRef}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className="peer sr-only"
            onChange={(e) => {
              setFileName(e.target.files?.[0]?.name ?? "");
              onChange?.(e);
            }}
          />
          {/* faux bouton : purement visuel, le vrai contrôle reste l'input */}
          <span
            aria-hidden="true"
            className={fileButton}
            onClick={() => fileRef.current?.click()}
          >
            {fileButtonLabel}
          </span>
          <span id={fileNameId} className="text-sm">
            {fileName || noFileLabel}
          </span>
        </div>
      ) : (
        <input
          // dir="auto" : la direction suit le texte tapé (latin → gauche-droite, ourdou → droite-gauche),
          // sinon en ourdou la ponctuation d'une phrase en français part à gauche.
          // Placé avant {...inputProps} pour qu'un formulaire puisse imposer un autre dir.
          dir="auto"
          {...inputProps}
          {...validation}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${base} ${className}`}
          onChange={onChange}
        />
      )}

      {error && <p id={errorId} className="text-sm font-bold text-red">{error}</p>}
    </div>
  );
}

export function FormError({
  children,
  className = "",
  tone = "red",
}: {
  children?: ReactNode;
  className?: string;
  tone?: "red" | "lavender";
}) {
  if (!children) return null;
  const color = tone === "lavender" ? "text-lavender font-bold" : "text-red";
  return <p role="alert" className={`${color} ${className}`}>{children}</p>;
}

export function FormStatus({ children }: { children?: ReactNode }) {
  return (
    <div role="status">
      {children && <p className="mb-4 text-red font-bold">{children}</p>}
    </div>
  );
}

type Props = {
  label: string;
  hideLabel?: boolean;
  error?: string;
  hint?: string; // texte affiché sous le champ (ex. compteur de caractères), lu avec le champ
  borderColor?: BorderColor;
} & ComponentProps<"textarea">;

export function TextAreaField({
  label, hideLabel = false, error, hint, className = "", id,
  borderColor = "red", onInvalid, onInput, ...rest
}: Props) {
	const validation = useTranslatedValidation(onInvalid, onInput);
	const autoId = useId();
	const textId = id ?? autoId;
	const errorId = `${textId}-error`;
	const hintId = `${textId}-hint`;
	const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;
	return (
	  <div className="flex flex-col gap-1">
	    <label htmlFor={textId} className={hideLabel ? "sr-only" : "text-sm font-medium"}>{label}</label>
  <textarea
    // même raison que dans FormField : la direction suit le texte tapé (surchargeable via rest)
    dir="auto"
    id={textId}
    aria-invalid={error ? true : undefined}
    aria-describedby={describedBy}
    className={`rounded border-2 px-3 py-2 w-full text-base focus-visible:outline-2 focus-visible:outline-offset-2 ${borderColors[borderColor]} ${className}`}
    {...rest}
    {...validation}
  />
	    {hint && <p id={hintId} className="text-sm">{hint}</p>}
	    {error && <p id={errorId} className="text-sm font-bold text-red">{error}</p>}
	  </div>
	);
}

export function CheckboxField({ label, ...props }: { label: string } & ComponentProps<"input">) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" className="size-6 accent-red" {...props} />
      <span>{label}</span>
    </label>
  );
}