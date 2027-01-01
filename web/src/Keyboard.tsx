import { useEffect, useRef, useState } from "react";
import type { Language } from "./api";
import { KEEP_APART, KEYBOARDS } from "./keyboards";
import { card } from "./ui";

type Mode = "letters" | "numbers" | "english";

/** Types into the text box that was used last. The computer's own keyboard keeps working too. */
export function Keyboard({ language }: { language: Language }) {
  const [mode, setMode] = useState<Mode>("letters");
  const [shift, setShift] = useState(false);
  // Small screens usually have their own keyboard, so this one starts closed there.
  const [open, setOpen] = useState(() => window.matchMedia?.("(min-width: 64rem)").matches ?? true);
  const field = useRef<HTMLTextAreaElement | null>(null);
  const box = useRef<HTMLElement>(null);

  useEffect(() => {
    if (open) box.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [open]);

  useEffect(() => {
    const remember = (e: FocusEvent) => {
      if (e.target instanceof HTMLTextAreaElement) field.current = e.target;
    };
    if (document.activeElement instanceof HTMLTextAreaElement)
      field.current = document.activeElement;
    document.addEventListener("focusin", remember);
    return () => document.removeEventListener("focusin", remember);
  }, []);

  const own = KEYBOARDS[language.code];
  const english = KEYBOARDS.en;
  if (!own || !english) return null;

  const layout = mode === "english" ? english : own;
  const groups = mode === "numbers" ? own.numbers : (shift && layout.capitals) || layout.letters;
  const isEnglish = language.code === "en";

  const press = (key: string) => {
    if (field.current?.isConnected) type(field.current, key);
    setShift(false);
  };

  return (
    <section
      ref={box}
      aria-label={`${language.name} keyboard`}
      className={`scroll-mb-4 p-3 ${card}`}
      // Keeps the cursor in the text box.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-sm font-semibold">{language.name} keyboard</h2>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="cursor-pointer rounded-lg px-3 py-1 text-sm font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950"
        >
          {open ? "Hide" : "Show"}
        </button>
      </div>
      {open && (
        <div className="mt-2 grid gap-2">
          {groups.map((group) => (
            <div
              key={group[0]}
              lang={mode === "english" ? "en" : language.code}
              dir={language.rtl && mode !== "english" ? "rtl" : "ltr"}
              className="flex flex-wrap justify-center gap-1"
            >
              {group.map((key) => (
                <Key
                  key={key}
                  onPress={() => press(key)}
                  name={key === KEEP_APART ? "Keep letters apart" : key}
                >
                  {face(key)}
                </Key>
              ))}
            </div>
          ))}
          <div className="flex justify-center gap-1">
            {layout.capitals && mode !== "numbers" && (
              <Key wide pressed={shift} onPress={() => setShift(!shift)} name="Shift">
                Shift
              </Key>
            )}
            <Key wide onPress={() => setMode(mode === "numbers" ? "letters" : "numbers")}>
              {mode !== "numbers"
                ? "123"
                : isEnglish
                  ? "ABC"
                  : (own.letters[0]?.slice(0, 3).join("") ?? "")}
            </Key>
            {!isEnglish && (
              <Key wide onPress={() => setMode(mode === "english" ? "letters" : "english")}>
                {mode === "english" ? language.native : "ABC"}
              </Key>
            )}
            <Key space onPress={() => press(" ")}>
              Space
            </Key>
            <Key wide onPress={() => press("")} name="Delete">
              ⌫
            </Key>
          </div>
        </div>
      )}
    </section>
  );
}

function Key(props: {
  children: string;
  onPress: () => void;
  name?: string;
  wide?: boolean;
  space?: boolean;
  pressed?: boolean;
}) {
  const { children, onPress, name, wide, space, pressed } = props;
  const size = space
    ? "grow max-w-64 px-4 text-sm"
    : wide
      ? "px-4 text-sm font-medium"
      : "min-w-9 px-1.5 text-lg";
  return (
    <button
      type="button"
      // The Tab key skips the letters: people who use it already have a keyboard.
      tabIndex={-1}
      onClick={onPress}
      aria-label={name}
      title={name === "Keep letters apart" ? name : undefined}
      aria-pressed={pressed}
      className={`h-9 cursor-pointer rounded-lg border border-slate-200 bg-slate-50 leading-none transition hover:border-indigo-400 hover:bg-indigo-50 active:bg-indigo-200 aria-pressed:border-indigo-600 aria-pressed:bg-indigo-600 aria-pressed:text-white dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 ${size}`}
    >
      {children}
    </button>
  );
}

/** Signs that sit on another letter are shown on a dotted circle. */
function face(key: string): string {
  if (key === KEEP_APART) return "◌|◌";
  return /^\p{M}/u.test(key) ? `◌${key}` : key;
}

/** Types text at the cursor, or deletes when text is empty. */
function type(field: HTMLTextAreaElement, text: string): void {
  field.focus();
  // Old, but the only way that keeps Ctrl+Z working, and every browser has it.
  const done = text
    ? document.execCommand?.("insertText", false, text)
    : document.execCommand?.("delete");
  if (done) return;
  const { selectionStart: from, selectionEnd: to } = field;
  const start = text || from !== to ? from : Math.max(0, from - 1);
  field.setRangeText(text, start, to, "end");
  field.dispatchEvent(new Event("input", { bubbles: true }));
}
