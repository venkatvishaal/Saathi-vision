// Sample data for phase A2: three approved demo stories, so the STORY step has something to play on the live link.
// They are invented, marked is_demo, and Saathi says "A demo story" before each. Running it again adds no copies.
// Run: npx tsx --env-file=.env.local --conditions=react-server scripts/demo-stories.mts
import { db } from "../src/server/db.ts";

const stories = [
  { kind: "story", field: "food", problem: "pricing", stage: "running",
    text_en: "I made lemon pickle at home and sold a jar for 80 rupees. When I added oil, lemons, the jar and gas, one jar cost me 86. I raised it to 110 and told my regular buyers why. Two left, the rest stayed, and I made money for the first time.",
    text_ta: "நான் வீட்டில் எலுமிச்சை ஊறுகாய் செய்து ஒரு ஜாடி 80 ரூபாய்க்கு விற்றேன். எண்ணெய், எலுமிச்சை, ஜாடி, கேஸ் எல்லாம் கூட்டிப் பார்த்தபோது ஒரு ஜாடிக்கு 86 ரூபாய் ஆனது. விலையை 110 ஆக்கி, வழக்கமான வாடிக்கையாளர்களிடம் காரணம் சொன்னேன். இரண்டு பேர் போனார்கள், மற்றவர்கள் இருந்தார்கள். முதல் முறையாக லாபம் கிடைத்தது." },
  { kind: "story", field: "tailoring", problem: "pricing", stage: "running",
    text_en: "I stitched blouses for 150 rupees because others did. Thread, lining and power came to 120, and each took half a day. I began charging 250 for lined blouses and kept 150 for plain ones. My orders stayed the same.",
    text_ta: "மற்றவர்கள் வாங்குவதால் நானும் ஒரு பிளவுஸ் தைக்க 150 ரூபாய் வாங்கினேன். நூல், லைனிங், கரண்ட் எல்லாம் 120 ரூபாய் ஆனது, ஒவ்வொன்றுக்கும் அரை நாள் ஆனது. லைனிங் உள்ள பிளவுஸுக்கு 250 வாங்கத் தொடங்கினேன், சாதாரணமானதுக்கு 150 மட்டும். ஆர்டர்கள் குறையவில்லை." },
  { kind: "lesson", field: "food", problem: "customers", stage: "new",
    text_en: "Before you lower your price to get more buyers, write down what one piece costs you. Selling more at a loss only makes the loss bigger.",
    text_ta: "அதிக வாடிக்கையாளர்களுக்காக விலையைக் குறைக்கும் முன், ஒன்றைச் செய்ய எவ்வளவு ஆகிறது என்று எழுதிப் பாருங்கள். நஷ்டத்தில் அதிகம் விற்றால் நஷ்டம் மட்டுமே பெரிதாகும்." },
];

const { data: have, error } = await db.from("stories").select("text_en").eq("is_demo", true);
if (error) throw error;
const fresh = stories.filter((s) => !have.some((h) => h.text_en === s.text_en))
  .map((s) => ({ ...s, approved: true, is_demo: true, teller_name: null, helper_id: null }));
if (fresh.length) {
  const { data, error: e } = await db.from("stories").insert(fresh).select("id, kind, field, problem");
  if (e) throw e;
  console.table(data);
}
console.log(`${fresh.length} added, ${stories.length - fresh.length} already there`);
