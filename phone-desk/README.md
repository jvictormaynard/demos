# Phone desk

A phone line that books visits for an invented vet's practice, reads the details back before saving, and passes the caller to a person when it should. [Listen to five calls](https://jvictormaynard.github.io/demos/phone-desk/).

It's a sample. The practice and the callers are invented, and it hasn't taken calls on a real phone number.

## How it works

Twilio listens and speaks (ConversationRelay). This server gets the caller's words as text, asks the model, and sends back sentences as they are ready.

| File | What it does |
|---|---|
| `src/call.ts` | One phone call: interruptions, silence, the read-back, when to stop and get a person |
| `src/diary.ts` | Free times and bookings, in SQLite. The table allows one booking per time |
| `src/model.ts` | Reads the model's answer as a stream |
| `src/server.ts` | The addresses Twilio calls, with its signature checked on each request |

The model asks for things with one last line, such as `DO free {"from":"2027-01-05","part":"morning"}`. The code decides whether that happens.

## What the code decides

- "That's booked" is said by the code, after the diary saved the visit. If the model says it, or gives a price, the sentence is dropped.
- A time that the diary didn't give is dropped too.
- A visit is booked only after the read-back. If the caller spoke over it before the name was heard, it's read again.
- When the caller interrupts, the model is told only the part they heard.
- Emergency words, or 0 on the keypad, go to a person without asking the model.
- The model fails, takes nine seconds or goes round in circles: a person.
- Nobody answers the transfer: the number and the reason stay on a list to ring back.

## Try it

You need Node 22.18 or newer.

    npm install
    npm test

The 17 tests use a stand-in for the model and play Twilio's side of the conversation, over a real WebSocket in the last one.

To answer a real number, put the server behind HTTPS, point the number's voice webhook at `/call`, and set `PUBLIC_HOST`, `TWILIO_AUTH_TOKEN`, `PERSON_NUMBER` and `ANTHROPIC_API_KEY`. The diary starts empty: add your times to the `slots` table.

## The recorded calls

`node example/record.ts example/calls.json` plays the calls again. `claude-haiku-5-5` answers and also plays the caller, through the Claude Code command line. Silence and slow answers are switched off there.

The recordings changed four things:

- The model said "twenty to four", which can't be compared with the diary. Times in words are now dropped, and the model has to write them in figures.
- It said "let me check" before looking and then started again from the top. Now it looks first.
- The diary gave three times and the model called one of them "the only afternoon slot", which was wrong. It can now ask for mornings or afternoons, and the diary says whether there are more.
- After a visit was saved, a caller said goodbye and the model tried to book it again, then gave up and rang a person. It's now told that the visit is saved, and the code refuses a second one.

## Limits

- The emergency list is English and short. It catches words, so "he swallowed a pill last year" also goes to a person. That's on purpose, but a phrase it doesn't know reaches the model.
- Twilio doesn't tell the server when it stops speaking unless you ask for those events. The silence timer estimates it from the length of the text.
- Names are kept as the speech recognition heard them.
