/** The letters on the on-screen keyboard of each language, in the order of its alphabet. */

export type Keyboard = {
  /** Groups of keys: vowels, vowel signs, consonants. */
  letters: string[][];
  /** Shown instead of the letters while Shift is on. Only English needs it. */
  capitals?: string[][];
  numbers: string[][];
};

const keys = (text: string) => text.split(" ");
const row = (digits: string) => [...digits];

const NUMBERS = row("1234567890");
const SIGNS = keys(". , ? ! - ' \" : ; ( ) % ₹ & / …");

/** An invisible character that stops two letters from joining. Some languages need it in borrowed words. */
export const KEEP_APART = "\u200c";

/** `extra`: signs that come before the usual ones, such as the full stop of the language. */
function indian(
  vowels: string,
  signs: string,
  consonants: string,
  digits: string,
  ...extra: string[]
): Keyboard {
  return {
    letters: [keys(vowels), keys(signs), keys(consonants)],
    numbers: [NUMBERS, row(digits), [...extra, ...SIGNS]],
  };
}

const english = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

export const KEYBOARDS: Record<string, Keyboard> = {
  as: indian(
    "অ আ ই ঈ উ ঊ ঋ এ ঐ ও ঔ",
    "া ি ী ু ূ ৃ ে ৈ ো ৌ ং ঃ ঁ ্",
    "ক খ গ ঘ ঙ চ ছ জ ঝ ঞ ট ঠ ড ঢ ণ ত থ দ ধ ন প ফ ব ভ ম য ৰ ল ৱ শ ষ স হ ক্ষ ড় ঢ় য় ৎ",
    "১২৩৪৫৬৭৮৯০",
    "।",
  ),
  bn: indian(
    "অ আ ই ঈ উ ঊ ঋ এ ঐ ও ঔ",
    "া ি ী ু ূ ৃ ে ৈ ো ৌ ং ঃ ঁ ্",
    "ক খ গ ঘ ঙ চ ছ জ ঝ ঞ ট ঠ ড ঢ ণ ত থ দ ধ ন প ফ ব ভ ম য র ল শ ষ স হ ড় ঢ় য় ৎ ক্ষ",
    "১২৩৪৫৬৭৮৯০",
    "।",
  ),
  en: {
    letters: english.map(row),
    capitals: english.map((letters) => row(letters.toUpperCase())),
    numbers: [NUMBERS, SIGNS],
  },
  gu: indian(
    "અ આ ઇ ઈ ઉ ઊ ઋ એ ઍ ઐ ઓ ઑ ઔ",
    "ા િ ી ુ ૂ ૃ ે ૅ ૈ ો ૉ ૌ ં ઃ ઁ ્",
    "ક ખ ગ ઘ ઙ ચ છ જ ઝ ઞ ટ ઠ ડ ઢ ણ ત થ દ ધ ન પ ફ બ ભ મ ય ર લ વ શ ષ સ હ ળ ક્ષ જ્ઞ",
    "૧૨૩૪૫૬૭૮૯૦",
  ),
  hi: indian(
    "अ आ इ ई उ ऊ ऋ ए ऐ ओ औ ऑ",
    "ा ि ी ु ू ृ े ै ो ौ ॉ ं ँ ः ् ़",
    "क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह ड़ ढ़ क़ ख़ ग़ ज़ फ़ क्ष त्र ज्ञ श्र",
    "१२३४५६७८९०",
    "।",
  ),
  kn: indian(
    "ಅ ಆ ಇ ಈ ಉ ಊ ಋ ಎ ಏ ಐ ಒ ಓ ಔ",
    "ಾ ಿ ೀ ು ೂ ೃ ೆ ೇ ೈ ೊ ೋ ೌ ಂ ಃ ್ ಼",
    "ಕ ಖ ಗ ಘ ಙ ಚ ಛ ಜ ಝ ಞ ಟ ಠ ಡ ಢ ಣ ತ ಥ ದ ಧ ನ ಪ ಫ ಬ ಭ ಮ ಯ ರ ಲ ವ ಶ ಷ ಸ ಹ ಳ ಕ್ಷ ಜ್ಞ",
    "೧೨೩೪೫೬೭೮೯೦",
    KEEP_APART,
  ),
  ml: indian(
    "അ ആ ഇ ഈ ഉ ഊ ഋ എ ഏ ഐ ഒ ഓ ഔ",
    "ാ ി ീ ു ൂ ൃ െ േ ൈ ൊ ോ ൌ ൗ ം ഃ ്",
    "ക ഖ ഗ ഘ ങ ച ഛ ജ ഝ ഞ ട ഠ ഡ ഢ ണ ത ഥ ദ ധ ന പ ഫ ബ ഭ മ യ ര ല വ ശ ഷ സ ഹ ള ഴ റ ൺ ൻ ർ ൽ ൾ",
    "൧൨൩൪൫൬൭൮൯൦",
    KEEP_APART,
  ),
  mr: indian(
    "अ आ इ ई उ ऊ ऋ ए ऐ ओ औ ॲ ऑ",
    "ा ि ी ु ू ृ े ै ो ौ ॅ ॉ ं ँ ः ्",
    "क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ऱ ल व श ष स ह ळ क्ष ज्ञ त्र श्र",
    "१२३४५६७८९०",
    "।",
  ),
  or: indian(
    "ଅ ଆ ଇ ଈ ଉ ଊ ଋ ଏ ଐ ଓ ଔ",
    "ା ି ୀ ୁ ୂ ୃ େ ୈ ୋ ୌ ଂ ଃ ଁ ୍",
    "କ ଖ ଗ ଘ ଙ ଚ ଛ ଜ ଝ ଞ ଟ ଠ ଡ ଢ ଣ ତ ଥ ଦ ଧ ନ ପ ଫ ବ ଭ ମ ଯ ୟ ର ଲ ଳ ଵ ୱ ଶ ଷ ସ ହ ଡ଼ ଢ଼ କ୍ଷ",
    "୧୨୩୪୫୬୭୮୯୦",
    "।",
    KEEP_APART,
  ),
  pa: indian(
    "ੳ ਅ ੲ ਆ ਇ ਈ ਉ ਊ ਏ ਐ ਓ ਔ",
    "ਾ ਿ ੀ ੁ ੂ ੇ ੈ ੋ ੌ ੰ ਂ ੱ ੍ ਼",
    "ਸ ਹ ਕ ਖ ਗ ਘ ਙ ਚ ਛ ਜ ਝ ਞ ਟ ਠ ਡ ਢ ਣ ਤ ਥ ਦ ਧ ਨ ਪ ਫ ਬ ਭ ਮ ਯ ਰ ਲ ਵ ੜ ਸ਼ ਖ਼ ਗ਼ ਜ਼ ਫ਼ ਲ਼",
    "੧੨੩੪੫੬੭੮੯੦",
    "।",
  ),
  ta: indian(
    "அ ஆ இ ஈ உ ஊ எ ஏ ஐ ஒ ஓ ஔ ஃ",
    "ா ி ீ ு ூ ெ ே ை ொ ோ ௌ ்",
    "க ங ச ஞ ட ண த ந ப ம ய ர ல வ ழ ள ற ன ஜ ஷ ஸ ஹ க்ஷ ஸ்ரீ",
    "௧௨௩௪௫௬௭௮௯௦",
  ),
  te: indian(
    "అ ఆ ఇ ఈ ఉ ఊ ఋ ఎ ఏ ఐ ఒ ఓ ఔ",
    "ా ి ీ ు ూ ృ ె ే ై ొ ో ౌ ం ః ఁ ్",
    "క ఖ గ ఘ ఙ చ ఛ జ ఝ ఞ ట ఠ డ ఢ ణ త థ ద ధ న ప ఫ బ భ మ య ర ఱ ల ళ వ శ ష స హ క్ష",
    "౧౨౩౪౫౬౭౮౯౦",
    KEEP_APART,
  ),
  ur: {
    letters: [
      keys(
        "ا آ ب پ ت ٹ ث ج چ ح خ د ڈ ذ ر ڑ ز ژ س ش ص ض ط ظ ع غ ف ق ک گ ل م ن ں و ؤ ہ ۂ ۃ ھ ء ی ئ ے",
      ),
      keys("َ ِ ُ ّ ً ٰ ْ"),
    ],
    numbers: [NUMBERS, row("۱۲۳۴۵۶۷۸۹۰"), keys("۔ ، ؟ ؛ . ! - ' \" : ( ) % / …")],
  },
};
// Some letters with a dot below have two codes. TinyASR and most keyboards write them as two characters.
for (const keyboard of Object.values(KEYBOARDS)) {
  keyboard.letters = keyboard.letters.map((group) => group.map((key) => key.normalize("NFC")));
}
