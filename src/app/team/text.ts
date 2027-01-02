// Every word that only the team page shows. The Tamil is not yet reviewed by a Tamil speaker.
// Kinds, fields and problems come from src/text.
import type { Lang } from "@/contracts";

const en = {
  title: "Team page", other_lang: "தமிழ்", code: "Team code", open: "Open", close: "Lock this page", refresh: "Refresh", loading: "One moment", saved: "Saved.",
  bad_code: "That code is not right.", offline: "No internet, or the server did not answer. Try again.", error: "That did not work. Refresh and try again.",
  helpers: "Helpers to check", no_helpers: "Nobody is waiting to be checked.", checked: "Checked helpers", no_checked: "No checked helpers yet, so founders cannot be connected.",
  role: "Role", years: "{n} years", no_experience: "Has not written their experience yet.", sectors: "Kinds of business", solved: "Solved", demo: "Demo",
  call_first: "Talk to them first: is it really them, and is this true?", verify: "I talked to them. Verify", unverify: "Stop sending founders",
  unverify_sure: "Stop sending founders to {name}? They will need a new check.",
  stories: "Stories to approve", no_stories: "No stories are waiting.", live_stories: "Approved stories", no_live: "No approved stories yet.",
  english: "English", tamil: "Tamil", story_by: "From {name}", story_by_none: "Teller not known", show_name: "Shown as {name}", worked: "Worked for {n}",
  approve: "Approve", take_down: "Take down", save_text: "Save the wording", no_yes: "This cannot be approved: the teller's yes is not recorded.",
  founders: "Founders, newest first", no_founders: "No founders yet.", step: "Step", no_place: "place not given", cause: "Cause", outcome: "Day 5", show_all: "Show all {n}",
  jump: "Jump to day 5 (simulated)", nothing_due: "She has not said she will try something yet.", reset: "Start her again",
  reset_sure: "Start this founder again from the first question? Her answers are forgotten.",
  usage: "Used today", used: "{units} of {cap}",
} as const;
export type TeamKey = keyof typeof en;

const ta: Record<TeamKey, string> = {
  title: "குழு பக்கம்", other_lang: "English", code: "குழு குறியீடு", open: "திற", close: "இந்தப் பக்கத்தைப் பூட்டு", refresh: "புதுப்பி", loading: "ஒரு நிமிடம்", saved: "சேமிக்கப்பட்டது.",
  bad_code: "அந்தக் குறியீடு சரியில்லை.", offline: "இணையம் இல்லை, அல்லது பதில் வரவில்லை. மீண்டும் முயற்சி செய்யுங்கள்.", error: "அது நடக்கவில்லை. புதுப்பித்து மீண்டும் முயற்சி செய்யுங்கள்.",
  helpers: "சரிபார்க்க வேண்டிய உதவியாளர்கள்", no_helpers: "யாரும் காத்திருக்கவில்லை.", checked: "சரிபார்க்கப்பட்டவர்கள்", no_checked: "இன்னும் யாரும் சரிபார்க்கப்படவில்லை, அதனால் யாரையும் இணைக்க முடியாது.",
  role: "பொறுப்பு", years: "{n} வருடங்கள்", no_experience: "இன்னும் அனுபவத்தை எழுதவில்லை.", sectors: "தெரிந்த தொழில்கள்", solved: "தீர்த்தவை", demo: "மாதிரி",
  call_first: "முதலில் அவரிடம் பேசுங்கள்: உண்மையிலேயே அவர்தானா, சொன்னது உண்மையா?", verify: "அவரிடம் பேசினேன். சரிபார்த்தேன்", unverify: "இனி யாரையும் அனுப்ப வேண்டாம்",
  unverify_sure: "{name} அவர்களிடம் யாரையும் அனுப்ப வேண்டாமா? மீண்டும் சரிபார்க்க வேண்டும்.",
  stories: "ஒப்புதலுக்கான கதைகள்", no_stories: "எந்தக் கதையும் காத்திருக்கவில்லை.", live_stories: "ஒப்புதல் பெற்ற கதைகள்", no_live: "ஒப்புதல் பெற்ற கதை இன்னும் இல்லை.",
  english: "ஆங்கிலம்", tamil: "தமிழ்", story_by: "சொன்னவர்: {name}", story_by_none: "சொன்னவர் தெரியவில்லை", show_name: "காட்டும் பெயர்: {name}", worked: "{n} பேருக்கு வேலை செய்தது",
  approve: "ஒப்புதல் கொடு", take_down: "நீக்கி வை", save_text: "சொற்களைச் சேமி", no_yes: "ஒப்புதல் கொடுக்க முடியாது: சொன்னவரின் சம்மதம் பதிவாகவில்லை.",
  founders: "தொழில்முனைவோர், புதியவர் முதலில்", no_founders: "இன்னும் யாரும் இல்லை.", step: "படி", no_place: "ஊர் சொல்லவில்லை", cause: "காரணம்", outcome: "5-ஆம் நாள்", show_all: "எல்லா {n} பேரையும் காட்டு",
  jump: "5-ஆம் நாளுக்குத் தாவு (மாதிரி)", nothing_due: "முயற்சி செய்வதாக அவர் இன்னும் சொல்லவில்லை.", reset: "மீண்டும் தொடங்கு",
  reset_sure: "இவரை முதல் கேள்வியிலிருந்து மீண்டும் தொடங்கவா? அவர் சொன்ன பதில்கள் மறக்கப்படும்.",
  usage: "இன்று பயன்படுத்தியது", used: "{cap}-இல் {units}",
};
const texts: Record<Lang, Record<TeamKey, string>> = { en, ta };

export const say = (lang: Lang, key: TeamKey, vars: Record<string, string | number> = {}): string =>
  texts[lang][key].replace(/\{(\w+)\}/g, (all, name: string) => String(vars[name] ?? all));
