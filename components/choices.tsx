import type { ReactNode } from "react";
import type { OptionKey } from "@/lib/exam/scoring";
import { languageOf } from "@/lib/language";
import { CheckIcon, CloseIcon } from "./icons";

export type Options = Record<OptionKey, string>;

const entriesOf = (options: Options) => Object.entries(options) as [OptionKey, string][];

/** A letter on a plate, like the lettered exits of a metro station. */
export const exitPlate =
  "flex shrink-0 items-center justify-center rounded-md border-2 text-lg font-bold leading-none";

/** The question with its options to choose from. Shows nothing about which one is correct. */
export const Choices = ({
  name,
  question,
  options,
  selected,
  onSelect,
}: {
  name: string;
  question: string;
  options: Options;
  selected: OptionKey | null;
  onSelect: (key: OptionKey) => void;
}) => (
  <fieldset className="min-w-0">
    <legend
      lang={languageOf(question)}
      className="mb-4 text-2xl font-semibold wrap-anywhere whitespace-pre-line"
    >
      {question}
    </legend>
    <div className="flex flex-col gap-3">
      {entriesOf(options).map(([key, text]) => (
        <label
          key={key}
          className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-outline bg-paper px-3 py-2 text-lg transition-colors hover:border-ink has-checked:border-ink has-checked:bg-tint has-checked:ring-1 has-checked:ring-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
        >
          <input
            type="radio"
            name={name}
            value={key}
            checked={selected === key}
            onChange={() => onSelect(key)}
            className="peer sr-only"
          />
          <span
            className={`${exitPlate} relative isolate size-9 overflow-hidden border-ink before:absolute before:inset-0 before:-z-10 before:scale-0 before:rounded-sm before:bg-edge before:transition-[scale] before:duration-200 before:ease-out peer-checked:before:scale-100 motion-reduce:before:transition-none`}
          >
            {key}
          </span>
          <span lang={languageOf(text)} className="min-w-0 break-words">
            {text}
          </span>
        </label>
      ))}
    </div>
  </fieldset>
);

const Mark = ({ children }: { children: ReactNode }) => (
  <span className="flex items-center gap-1 text-base font-semibold [&>svg]:size-5">{children}</span>
);

/** The options once the answer is known, with the correct one and the user's choice pointed out. */
export const MarkedOptions = ({
  options,
  correctAnswer,
  selectedAnswer = null,
}: {
  options: Options;
  correctAnswer: OptionKey;
  selectedAnswer?: OptionKey | null;
}) => (
  <ul className="flex flex-col gap-2">
    {entriesOf(options).map(([key, text]) => {
      const isCorrect = key === correctAnswer;
      const isSelected = key === selectedAnswer;
      const color = isCorrect
        ? "border-success text-success"
        : isSelected
          ? "border-danger text-danger"
          : "border-line text-ink";
      return (
        <li key={key} className={`flex items-center gap-3 rounded-lg border bg-paper px-3 py-2 ${color}`}>
          <span
            className={`${exitPlate} size-9 ${
              isCorrect
                ? "border-success bg-success text-paper"
                : isSelected
                  ? "border-danger bg-danger text-paper"
                  : "border-outline"
            }`}
          >
            {key}
          </span>
          <span className="min-w-0 flex-1">
            <span lang={languageOf(text)} className="block text-lg break-words text-ink">
              {text}
            </span>
            {isCorrect && (
              <Mark>
                <CheckIcon />
                {isSelected ? "Your answer, correct" : "Correct answer"}
              </Mark>
            )}
            {isSelected && !isCorrect && (
              <Mark>
                <CloseIcon />
                Your answer, wrong
              </Mark>
            )}
          </span>
        </li>
      );
    })}
  </ul>
);
