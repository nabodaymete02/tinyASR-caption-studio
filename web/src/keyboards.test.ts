import { expect, test } from "vitest";
import { KEYBOARDS } from "./keyboards";

// One ordinary sentence in each language. Its keyboard must be able to type all of it.
const SENTENCES: Record<string, string> = {
  as: "মই অসমীয়া ভাষাত কথা কওঁ।",
  bn: "আমি বাংলায় কথা বলতে ভালোবাসি।",
  en: "The quick brown fox jumps over the lazy dog.",
  gu: "હું ગુજરાતી ભાષામાં વાત કરું છું.",
  hi: "मैं हिन्दी में बात कर रहा हूँ, लड़का पढ़ता है।",
  kn: "ನಾನು ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡುತ್ತೇನೆ.",
  ml: "ഞാൻ മലയാളത്തിൽ സംസാരിക്കുന്നു.",
  mr: "मी मराठीत बोलतो आणि शाळेत जातो.",
  or: "ମୁଁ ଓଡ଼ିଆ ଭାଷାରେ କଥା କହେ।",
  pa: "ਮੈਂ ਪੰਜਾਬੀ ਵਿੱਚ ਗੱਲ ਕਰਦਾ ਹਾਂ।",
  ta: "நான் தமிழில் பேசுகிறேன்.",
  te: "నేను తెలుగులో మాట్లాడుతున్నాను.",
  ur: "میں اردو میں بات کرتا ہوں۔",
};

test.each(Object.entries(SENTENCES))("the %s keyboard can type a sentence", (code, sentence) => {
  const keyboard = KEYBOARDS[code];
  if (!keyboard) throw new Error("no keyboard");
  const groups = [...keyboard.letters, ...(keyboard.capitals ?? []), ...keyboard.numbers];
  const typed = new Set(groups.flat().join(""));
  expect([...sentence.normalize("NFC")].filter((c) => c !== " " && !typed.has(c))).toEqual([]);
  for (const group of groups) expect(new Set(group).size).toBe(group.length);
});
