// Written by A for phase A2, to docs/API.md section 5. Owner B to review and take over.
import type { CheckInput, CheckResult, FindCause, Lang, NumberInWords, RunCheck } from "@/contracts";

const YEAR_RATE = 0.11; // shown to her as "assumed rate"

export const runCheck: RunCheck = (i: CheckInput): CheckResult => {
  const fixedEachPaise = Math.round(i.monthlyFixedPaise / i.unitsPerMonth);
  const fullCostPaise = i.materialPaise + i.packagingPaise + fixedEachPaise;
  const perUnitPaise = i.pricePaise - fullCostPaise;
  const gap = i.pricePaise - i.materialPaise - i.packagingPaise;
  return {
    fixedEachPaise, fullCostPaise, perUnitPaise,
    monthlyProfitPaise: gap * i.unitsPerMonth - i.monthlyFixedPaise,
    breakEvenUnits: gap > 0 ? Math.ceil(i.monthlyFixedPaise / gap) : null,
    // x 1.25, then up to the next Rs 5 (500 paise), in whole numbers: ceil(cost * 5 / 4 / 500) * 500
    suggestedPricePaise: perUnitPaise < 0 ? Math.ceil((fullCostPaise * 5) / 2000) * 500 : null,
    emiPaise: i.loanPaise === null ? null : emi(i.loanPaise, i.loanMonths),
  };
};

function emi(loanPaise: number, months: number): number {
  const r = YEAR_RATE / 12, grow = (1 + r) ** months;
  return Math.round((loanPaise * r * grow) / (grow - 1));
}

/** First match wins. For AS_ASKED the caller swaps in the problem the AI form named, if any. */
export const findCause: FindCause = (result, pricePaise, askedFor) => {
  if (result) {
    const price = pricePaise ?? result.perUnitPaise + result.fullCostPaise;
    if (price <= result.fullCostPaise - result.fixedEachPaise) return { code: "BELOW_MATERIALS", kind: "advice", problem: "pricing" };
    if (result.monthlyProfitPaise < 0) return { code: "BELOW_COST", kind: "advice", problem: "pricing" };
    if (result.emiPaise !== null && result.emiPaise * 2 > result.monthlyProfitPaise) return { code: "LOAN_TOO_BIG", kind: "money", problem: "money" };
    if (result.perUnitPaise * 10 < price) return { code: "THIN_MARGIN", kind: "advice", problem: "pricing" };
  }
  if (askedFor === "money") return { code: "NEEDS_MONEY", kind: "money", problem: "money" };
  return { code: "AS_ASKED", kind: askedFor ?? "advice", problem: "growth" };
};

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
    return `${ta(count)} ${rest ? join : name}${rest ? ` ${ta(rest)}` : ""}`;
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
