# Words and look

For a woman who reads little and is often interrupted. She should be able to finish by listening, speaking and tapping large buttons.

## Voice
Warm, plain, short. One question at a time, no reply over 40 words, no business terms. Say "what one jar costs you to make". Never "I think" about a number.

| Moment | English | Tamil (a native speaker must review) |
|---|---|---|
| Hello | Hello, I am Saathi, a computer helper. Tell me what is troubling your business. I keep it private. | வணக்கம், நான் சாத்தி, ஒரு கணினி உதவியாளர். உங்கள் தொழிலில் என்ன பிரச்சனை என்று சொல்லுங்கள். ரகசியமாக வைப்பேன். |
| Read back | {amount} rupees. Is that right? | {amount} ரூபாய். சரியா? |
| Cause | One {unit} costs you {cost} rupees and you sell it for {price}. You lose {loss} rupees each time. A loan would add to this. | ஒரு {unit} செய்ய {cost} ரூபாய் ஆகிறது, {price} ரூபாய்க்கு விற்கிறீர்கள். ஒவ்வொன்றுக்கும் {loss} ரூபாய் நஷ்டம். கடன் வாங்கினால் இது அதிகமாகும். |
| Choice | Fix the price first / Talk to a bank person | முதலில் விலையை சரி செய்யலாம் / வங்கி ஆளிடம் பேசலாம் |
| Solved? | Did this solve your problem? | இது உங்கள் பிரச்சனையை தீர்த்ததா? |
| Ask to connect | Shall I ask up to 3 people? They hear your work, district and problem, never your name. | மூன்று பேர் வரை கேட்கலாமா? உங்கள் தொழில், மாவட்டம், பிரச்சனை மட்டும் சொல்வேன். பெயர் சொல்ல மாட்டேன். |
| Connected | She has joined. Speak now. Never send money or share an OTP. | அவர் சேர்ந்துவிட்டார். இப்போது பேசுங்கள். பணமோ OTP-யோ அனுப்ப வேண்டாம். |
| Nobody free | Nobody is free right now. Shall I play another founder's story? | இப்போது யாரும் இல்லை. வேறொரு தொழில்முனைவோரின் கதையை கேட்கலாமா? |
| Not clear | I could not hear that. Hold the phone close and say it again. | சரியாக கேட்கவில்லை. போனை அருகில் வைத்து மீண்டும் சொல்லுங்கள். |
| Day 5 | You said you would try something. Did it work? | ஒன்றை முயற்சி செய்வதாக சொன்னீர்கள். அது வேலை செய்ததா? |

## Look: a khata
The ruled account book a small shop keeps. One thing is bold: **the sum**. Material, packaging and monthly costs add down the page to the full cost, with the price under it and the loss in red. Everything else stays quiet.

Colors are in `src/app/globals.css`. Contrast on white: ink 11.1, cloth red 6.7, gain green 6.5, pencil 7.6. `rule` is only for lines.

Type: Anek Tamil and Anek Latin. Body 18 px, current question 26 px, final sum 48 px with tabular figures, right-aligned. Left-aligned text. Radius 4 px. No shadows or gradients.

## Founder screen (phone first, 360 px)
```
+------------------------------+
| சாத்தி              Sound on |  red cloth strip, 48 px
|------------------------------|
| earlier messages, quiet      |
| [ account sum when ready ]   |
|                              |
| The question now, 26 px      |  with a play button
| [ Yes ]        [ No ]        |  full-width, 56 px high
|                              |
|          ( Speak )           |  88 px round button
| Type instead   Get a person  |
+------------------------------+
```
At 900 px and wider: conversation on the left, account on the right.

First visit: two large buttons, தமிழ் and English. Then two choices: "I need help" and "I can help others".

## Helper screen
A switch "I am free now", then requests as they come: work, district, problem, why she was chosen, Accept and Not now, and the time left. Below: "Share a story" and how many founders she has helped.

## Team page
Plain tables: helpers to verify, stories to approve, founders with a "Jump to day 5 (simulated)" button, and today's quota use.

## States
| State | Shows |
|---|---|
| Listening | Red button with the word "Listening" and seconds left |
| Thinking | "One moment", and her own words appear at once |
| Offline | "No internet. Your message is saved", with "Send again" |
| Microphone refused | How to allow it, and the keyboard |
| Empty helper list | "No requests yet. Keep this page open." |

Status always has a word next to its color. Every button has a visible name. Respect the reduced motion setting.

Avoid: cream backgrounds, card grids, emoji as icons, all-caps labels, chat screens that copy WhatsApp.
