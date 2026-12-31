// Every line a person sees or hears. ta.ts must have the same keys. Short, plain, one question at a time.
export const en = {
  // Saathi speaks
  hello: "Hello, I am Saathi, a computer helper. Tell me what is troubling your business. I keep it private.",
  ask_field: "Thank you for telling me. What work do you do? Say it, or tap one below.",
  check_field: "Thank you for telling me. Is your work {field}?",
  pick_field: "I did not follow. Tap your work below, or say it again.",
  ask_place: "Which town or district is your work in?",
  ask_numbers: "Thank you. Next, let us look at your numbers together.",
  not_clear: "I could not hear that. Hold the phone close and say it again.",
  please_type: "I could not hear that. Please type it.",

  // Buttons and labels
  yes: "Yes", no: "No",
  field_food: "Food", field_farming: "Farming", field_tailoring: "Tailoring", field_beauty: "Beauty parlour",
  field_retail: "Shop", field_crafts: "Crafts", field_repair: "Repair", field_transport: "Transport",
  field_education: "Teaching", field_health: "Health", field_digital: "Online work", field_manufacturing: "Making goods",
  field_other: "Something else",
  lang_name: "English", pick_lang: "Choose your language",
  need_help: "I need help", can_help: "I can help others",
  helper_soon: "Helpers can sign up soon. For now, tap I need help.",
  voice_note: "Voice note", speak: "Speak", listening: "Listening", seconds_left: "{n} seconds left", stop: "Stop",
  one_moment: "One moment",
  type_instead: "Type instead", type_here: "Type your answer", send: "Send", send_again: "Send again",
  get_person: "Get a person", get_person_soon: "Talking to a person comes after we look at your numbers.",
  play: "Play", sound_on: "Sound on", sound_off: "Sound off",
  offline: "No internet. Your message is saved.",
  mic_refused: "The microphone is blocked. Tap the lock next to the address, allow the microphone, and try again. You can also type.",
  mic_missing: "This phone cannot record here. Please type.",
  error: "Something went wrong. Please try again.",
  too_fast: "Too many messages. Wait a minute and try again.",
  you: "You", saathi: "Saathi",
} as const;
export type TextKey = keyof typeof en;
