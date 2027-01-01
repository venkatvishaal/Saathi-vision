import { expect, test } from "vitest";
import { numberInWords } from "@/rules";

// The Tamil column is not yet reviewed by a Tamil speaker.
test.each([
  [0, "zero", "பூஜ்ஜியம்"],
  [5, "five", "ஐந்து"],
  [95, "ninety-five", "தொண்ணூற்று ஐந்து"],
  [120, "one hundred twenty", "நூற்று இருபது"],
  [219, "two hundred nineteen", "இருநூற்று பத்தொன்பது"],
  [2400, "two thousand four hundred", "இரண்டாயிரத்து நானூறு"],
  [3750, "three thousand seven hundred fifty", "மூவாயிரத்து எழுநூற்று ஐம்பது"],
  [45_000, "forty-five thousand", "நாற்பத்து ஐந்து ஆயிரம்"],
  [100_000, "one lakh", "ஒரு லட்சம்"],
  [999_999, "nine lakh ninety-nine thousand nine hundred ninety-nine",
    "ஒன்பது லட்சத்து தொண்ணூற்று ஒன்பது ஆயிரத்து தொள்ளாயிரத்து தொண்ணூற்று ஒன்பது"],
])("%i in English and Tamil", (n, en, ta) => {
  expect(numberInWords(n, "en")).toBe(en);
  expect(numberInWords(n, "ta")).toBe(ta);
});

test("Tamil says ஒரு for one lakh, but keeps ஒன்று for a plain one", () => {
  expect(numberInWords(11_000, "ta")).toBe("பதினொரு ஆயிரம்");
  expect(numberInWords(21_000, "ta")).toBe("இருபத்து ஒரு ஆயிரம்");
  expect(numberInWords(150_000, "ta")).toBe("ஒரு லட்சத்து ஐம்பது ஆயிரம்");
  expect(numberInWords(10_000_000, "ta")).toBe("ஒரு கோடி");
  expect(numberInWords(1, "ta")).toBe("ஒன்று");
  expect(numberInWords(100_001, "ta")).toBe("ஒரு லட்சத்து ஒன்று");
});

test("decimals are said digit by digit, and crores work", () => {
  expect(numberInWords(9.5, "en")).toBe("nine point five");
  expect(numberInWords(90.05, "en")).toBe("ninety point zero five");
  expect(numberInWords(90.05, "ta")).toBe("தொண்ணூறு புள்ளி பூஜ்ஜியம் ஐந்து");
  expect(numberInWords(12_500_000, "en")).toBe("one crore twenty-five lakh");
});
