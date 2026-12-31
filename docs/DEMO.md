# Demo

Three minutes. Change it if the dashboard gives another limit.

| Time | On screen | Said |
|---|---|---|
| 0:00 | Meena taps a link, taps தமிழ், and speaks | "Meena makes pickles near Thanjavur. She thinks she needs a loan." |
| 0:20 | She answers five questions by voice | "No password, no form, no typing." |
| 0:40 | The sum adds up: 95 to make, sold for 90 | "Every jar loses five rupees. A loan would make it worse." |
| 1:00 | Two buttons: fix the price, or a bank person | "Saathi suggests. Meena decides." |
| 1:10 | A story plays | "She hears a founder who fixed the same thing." |
| 1:30 | Second phone shows the request, the helper accepts | "She wants a person. A real founder accepts." |
| 1:45 | Voice notes both ways, no cuts | "Each speaks her own language. No numbers are shared." |
| 2:20 | "Jump to day 5 (simulated)" | "Five days later we ask: did it work?" |
| 2:35 | Price 120, monthly profit 3,750 | "If she keeps selling 150 jars, every jar now earns." |
| 2:50 | Accuracy, response time, link | "We find the cause, connect her to the right person, and check it worked." |

Reset with the button on `/team`.

## Likely questions
1. **Why not ChatGPT?** It cannot connect her to a person who has done it, or check back.
2. **Why not WhatsApp?** A web link has no setup and works for any judge now. WhatsApp can be added as another front door to the same server.
3. **Are the helpers real?** Say how many are, and point to the demo labels.
4. **How does it scale?** Servers keep no state, the database settles who wins, and plans and limits are settings. Show the load test figure.
5. **What breaks first?** AI and speech quota, then helpers. Give the numbers in `docs/ARCHITECTURE.md`.
6. **What does the AI do?** It understands speech and translates. Code does the sums and decisions.
7. **How accurate is it?** The measured figure, on cases we wrote.
8. **How do you stop bad advice or fraud?** Verified helpers, reviewed stories, sourced scheme facts, a warning and a Report button.
9. **What about privacy?** No phone number, voice deleted after 48 hours, one button deletes everything.
10. **What is not finished?** Hindi, more documents, phone login, real day 5 results.

## If it breaks
Venue internet fails: use a phone hotspot, then the recorded video. AI fails: buttons and typing still finish the path.
