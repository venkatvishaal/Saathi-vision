// Number words in Tamil and English, so a spoken number can be read back to her.
import type { Lang, NumberInWords } from "@/contracts";

const words = {
  en: {
    ones: ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
      "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"],
    tens: ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"],
    point: "point",
  },
  ta: {
    ones: ["பூஜ்ஜியம்", "ஒன்று", "இரண்டு", "மூன்று", "நான்கு", "ஐந்து", "ஆறு", "ஏழு", "எட்டு", "ஒன்பது", "பத்து", "பதினொன்று",
      "பன்னிரண்டு", "பதிமூன்று", "பதினான்கு", "பதினைந்து", "பதினாறு", "பதினேழு", "பதினெட்டு", "பத்தொன்பது"],
    tens: ["", "", "இருபது", "முப்பது", "நாற்பது", "ஐம்பது", "அறுபது", "எழுபது", "எண்பது", "தொண்ணூறு"],
    tensJoin: ["", "", "இருபத்து", "முப்பத்து", "நாற்பத்து", "ஐம்பத்து", "அறுபத்து", "எழுபத்து", "எண்பத்து", "தொண்ணூற்று"],
    hundreds: ["", "நூறு", "இருநூறு", "முந்நூறு", "நானூறு", "ஐநூறு", "அறுநூறு", "எழுநூறு", "எண்ணூறு", "தொள்ளாயிரம்"],
    hundredsJoin: ["", "நூற்று", "இருநூற்று", "முந்நூற்று", "நானூற்று", "ஐநூற்று", "அறுநூற்று", "எழுநூற்று", "எண்ணூற்று", "தொள்ளாயிரத்து"],
    thousands: ["", "ஆயிரம்", "இரண்டாயிரம்", "மூவாயிரம்", "நான்காயிரம்", "ஐயாயிரம்", "ஆறாயிரம்", "ஏழாயிரம்", "எட்டாயிரம்", "ஒன்பதாயிரம்"],
    point: "புள்ளி",
  },
};

function en(n: number): string {
  const w = words.en;
  if (n < 20) return w.ones[n]!;
  if (n < 100) return w.tens[Math.floor(n / 10)]! + (n % 10 ? `-${w.ones[n % 10]}` : "");
  const big: [number, string][] = [[10_000_000, "crore"], [100_000, "lakh"], [1000, "thousand"], [100, "hundred"]];
  for (const [size, name] of big) if (n >= size) {
    const rest = n % size;
    return `${en(Math.floor(n / size))} ${name}${rest ? ` ${en(rest)}` : ""}`;
  }
  return "";
}

/** How many thousands, lakhs or crores: a last "one" is said ஒரு, not ஒன்று (ஒரு லட்சம், பதினொரு ஆயிரம்). */
const taCount = (n: number) => ta(n).replace(/பதினொன்று$/, "பதினொரு").replace(/ஒன்று$/, "ஒரு");

// Tamil joins a part to what follows (நூறு → நூற்று ஐம்பது). Parts are spaced, which a voice reads clearly.
function ta(n: number): string {
  const w = words.ta;
  if (n < 20) return w.ones[n]!;
  if (n < 100) { const t = Math.floor(n / 10), o = n % 10; return o ? `${w.tensJoin[t]} ${w.ones[o]}` : w.tens[t]!; }
  if (n < 1000) { const h = Math.floor(n / 100), rest = n % 100; return rest ? `${w.hundredsJoin[h]} ${ta(rest)}` : w.hundreds[h]!; }
  const big: [number, string, string][] = [[10_000_000, "கோடி", "கோடியே"], [100_000, "லட்சம்", "லட்சத்து"], [1000, "ஆயிரம்", "ஆயிரத்து"]];
  for (const [size, name, join] of big) if (n >= size) {
    const count = Math.floor(n / size), rest = n % size;
    if (size === 1000 && count < 10) {
      const head = w.thousands[count]!;
      return rest ? `${head.replace(/ம்$/, "த்து")} ${ta(rest)}` : head;
    }
    return `${taCount(count)} ${rest ? join : name}${rest ? ` ${ta(rest)}` : ""}`;
  }
  return "";
}

/** A number as she would say it, for reading back. Digits after a point are said one by one. */
export const numberInWords: NumberInWords = (n: number, lang: Lang) => {
  const whole = Math.trunc(Math.abs(n));
  const say = lang === "ta" ? ta : en;
  const [, frac = ""] = String(Math.abs(n)).split(".");
  const tail = frac ? ` ${words[lang].point} ${[...frac].map((d) => say(Number(d))).join(" ")}` : "";
  return `${n < 0 ? (lang === "ta" ? "கழித்தல் " : "minus ") : ""}${say(whole)}${tail}`;
};
