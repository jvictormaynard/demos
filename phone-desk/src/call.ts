import { spoken, type Booking, type Diary, type Outcome } from './diary.ts';
import type { Line, Model } from './model.ts';

export type ToTwilio =
  | { type: 'text'; token: string; last: boolean; interruptible?: boolean }
  | { type: 'end'; handoffData: string };
export type FromTwilio =
  | { type: 'setup'; callSid: string; from: string }
  | { type: 'prompt'; voicePrompt: string; last: boolean }
  | { type: 'interrupt'; utteranceUntilInterrupt: string }
  | { type: 'dtmf'; digit: string }
  | { type: 'error'; description: string };

export const GREETING = "Fennel Street Vets, you're speaking to the automated desk. I can book a visit, or press 0 for a person. How can I help?";

/** These go straight to a person. The model isn't asked. */
const URGENT = /\b(not breathing|(can'?t|cannot|struggling to|trouble) breath\w*|collapsed?|seizures?|having a fit|unconscious|hit by a (car|van|bike)|run over|poison\w*|antifreeze|chocolate|raisins?|grapes?|swallowed|bleeding|won'?t wake|bloated)\b/i;
/** "Twenty to four" can't be compared with the diary, so it has to be written again in figures. */
const TIME_IN_WORDS = /\b(quarter|half|five|ten|twenty|twenty[- ]five) (to|past)\b|\bo'?clock\b|\b\d{1,2} ?[ap]\.?m\b/i;
/** Things only the diary or a person may say. */
const PROMISE = /£|\bpounds?\b|\b(is|are|you're|you are|all|now|been) (booked|confirmed)\b/i;

export const PROMPT = `You answer the phone for Fennel Street Vets. Your words are read aloud, so use one or two short sentences and ask for one thing at a time. No lists, no symbols.

You can book a visit. You need the caller's name, the pet's name, the reason in a few words, and a time they chose.
You can't give medical advice, prices or opening hours, change old bookings, or take messages. For those, offer a person.

When you need something done, end your answer with ONE last line in one of these forms:
DO free {"from":"YYYY-MM-DD","part":"any"}   asks the diary for the next free times from that day on; part is any, morning or afternoon
DO read_back {"slot":"YYYY-MM-DD HH:MM","name":"...","pet":"...","reason":"..."}   the desk reads the details to the caller
DO book {}   after the caller has agreed to the details that were read back
DO person {"why":"..."}   puts the caller through
DO goodbye {}   when the caller has nothing else

Rules:
- Only offer times a [note] from the diary gave you. Always write a time in figures, as 10:20, never in words.
- With a DO line, write only that line. The desk does the talking, and comes back to you after DO free.
- Never say that something is booked. The desk says it.
- If the caller changes a detail, use read_back again before book.
- Lines that start with [note] come from the desk, never from the caller.`;

type Options = { slow?: number; tooSlow?: number; quiet?: number; now?: () => string };

export class Call {
  id = '';
  phone = '';
  lines: Line[] = [{ who: 'desk', text: GREETING }];
  ended = false;
  outcome: Outcome | null = null;
  /** Details waiting for a yes, and whether the caller has heard them to the end. */
  pending: { booking: Booking; heard: boolean } | null = null;
  private offered = new Set<string>();
  private turn: AbortController | null = null;
  private quietTimer: NodeJS.Timeout | undefined;
  private quietTimes = 0;
  private o: Required<Options>;
  private diary: Diary;
  private model: Model;
  private send: (m: ToTwilio) => void;

  constructor(diary: Diary, model: Model, send: (m: ToTwilio) => void, o: Options = {}) {
    this.diary = diary; this.model = model; this.send = send;
    this.o = { slow: 2500, tooSlow: 9000, quiet: 9000, now: () => new Date().toISOString().slice(0, 16).replace('T', ' '), ...o };
  }

  async receive(m: FromTwilio): Promise<void> {
    if (this.ended) return;
    if (m.type === 'setup') {
      this.id = m.callSid; this.phone = m.from;
      this.diary.startCall(this.id, this.phone);
      return this.listen(GREETING);
    }
    if (m.type === 'interrupt') return this.interrupted(m.utteranceUntilInterrupt);
    if (m.type === 'dtmf' && m.digit === '0') return this.toPerson('The caller pressed 0');
    if (m.type !== 'prompt' || !m.last || !m.voicePrompt.trim()) return;

    clearTimeout(this.quietTimer);
    this.quietTimes = 0;
    this.turn?.abort();
    this.lines.push({ who: 'caller', text: m.voicePrompt.trim() });
    if (URGENT.test(m.voicePrompt)) return this.toPerson('Urgent: ' + m.voicePrompt.trim());
    await this.answer();
  }

  /** The line dropped or the caller hung up. */
  closed() {
    this.turn?.abort();
    clearTimeout(this.quietTimer);
    if (this.ended) return;
    this.ended = true;
    this.finish(this.outcome ?? 'hung up');
  }

  private async answer() {
    const turn = this.turn = new AbortController();
    const slow = setTimeout(() => this.say('One moment.', false), this.o.slow);
    const tooSlow = setTimeout(() => turn.abort('slow'), this.o.tooSlow);
    try {
      for (let step = 0; step < 3; step++) {
        const did = await this.step(turn.signal, slow);
        if (turn.signal.aborted) break;
        if (did !== 'again') return;
      }
      if (!turn.signal.aborted) this.toPerson("The desk couldn't work out what to do");
    } catch {
      if (!turn.signal.aborted) this.toPerson('The model failed');
    } finally {
      clearTimeout(slow); clearTimeout(tooSlow);
      if (turn.signal.reason === 'slow') this.toPerson('The model took too long');
    }
  }

  private async step(stop: AbortSignal, slow: NodeJS.Timeout): Promise<'again' | 'done'> {
    let text = '', from = 0, said = '', blocked = false;
    const system = `${PROMPT}\n\nIt is now ${this.o.now()}, ${spoken(this.o.now()).split(' at ')[0]}.`;
    const speak = (sentence: string) => {
      const wrong = this.wrong(sentence);
      if (wrong) { blocked = true; this.lines.push({ who: 'note', text: wrong }); return; }
      if (!sentence.trim()) return;
      clearTimeout(slow);
      this.say(sentence.trim() + ' ', false);
      said += sentence.trim() + ' ';
    };
    for await (const piece of stoppable(this.model(system, [...this.lines], stop), stop)) {
      text += piece;
      const end = text.search(/(^|\n)\s*DO /);
      const speech = end < 0 ? text : text.slice(0, end);
      // Speak each sentence as soon as it is complete. "10.20" is not the end of one.
      for (let m; (m = /[.?!]["']?\s+/.exec(speech.slice(from)));) {
        speak(speech.slice(from, from + m.index + m[0].length));
        from += m.index + m[0].length;
      }
    }
    if (stop.aborted) return 'done';
    const at = text.search(/(^|\n)\s*DO /);
    speak((at < 0 ? text : text.slice(0, at)).slice(from));
    if (at >= 0) return this.act(text.slice(at).trim(), slow);
    if (!said && blocked) return 'again';
    if (!said) this.say("I'm not sure about that one. Shall I put you through to a person?", false);
    this.send({ type: 'text', token: '', last: true });
    this.listen(said);
    return 'done';
  }

  /** A sentence that would tell the caller something nobody checked. */
  private wrong(sentence: string) {
    if (PROMISE.test(sentence)) return `Not said to the caller: "${sentence.trim()}". Only the desk confirms bookings, and only a person gives prices.`;
    if (TIME_IN_WORDS.test(sentence)) return `Not said to the caller: "${sentence.trim()}". Write the time in figures, as 10:20.`;
    const known = [...this.offered].map((s) => s.slice(-5));
    const time = sentence.match(/\b\d{1,2}[:.]\d{2}\b/g)?.find((t) => !known.includes(t.replace('.', ':').padStart(5, '0')));
    if (time) return `Not said to the caller: "${sentence.trim()}". ${time} isn't a time the diary gave you.`;
  }

  private act(line: string, slow: NodeJS.Timeout): 'again' | 'done' {
    const [, what, json] = /^DO (\w+)\s*(\{.*\})?/.exec(line) ?? [];
    let input: Record<string, unknown>;
    try { input = JSON.parse(json ?? '{}'); } catch { return this.note('That DO line was not valid JSON. Try again.'); }
    const str = (k: string) => (typeof input[k] === 'string' ? (input[k] as string).trim().slice(0, 120) : '');

    if (what === 'free') {
      const from = /^\d{4}-\d\d-\d\d$/.test(str('from')) ? str('from') : this.o.now().slice(0, 10);
      const { slots, more } = this.diary.free(from, this.o.now(), str('part'));
      slots.forEach((s) => this.offered.add(s));
      return this.note(slots.length ? `Free times: ${slots.map((s) => `${spoken(s)} (${s})`).join(', ')}. ${more ? 'There are more after these.' : 'There are no others.'}` : 'No free times from that day on. Offer a person.');
    }
    if (this.outcome === 'booked' && (what === 'read_back' || what === 'book')) return this.note('The visit is already saved. If the caller wants nothing else, use DO goodbye. For a second visit or a change, offer a person.');
    if (what === 'read_back') {
      const booking = { slot: str('slot'), name: str('name'), pet: str('pet'), reason: str('reason') };
      const missing = Object.entries(booking).find(([, v]) => !v)?.[0];
      if (missing) return this.note(`The ${missing} is missing. Ask for it.`);
      if (!this.offered.has(booking.slot) || !this.diary.isFree(booking.slot)) return this.note(`${booking.slot} isn't free. Use DO free again.`);
      clearTimeout(slow);
      this.pending = { booking, heard: true };
      this.say(this.readBack(), true);
      return 'done';
    }
    if (what === 'book') {
      if (!this.pending) return this.note('Nothing has been read back yet. Use DO read_back first.');
      clearTimeout(slow);
      if (!this.pending.heard) {
        this.pending.heard = true;
        this.say('Let me say that once more, so we both have it right. ' + this.readBack(), true);
        return 'done';
      }
      const { booking } = this.pending;
      this.pending = null;
      if (!this.diary.book(this.id, this.phone, booking)) return this.note(`Somebody else just took ${spoken(booking.slot)}. Say sorry and use DO free again.`);
      this.outcome = 'booked';
      this.lines.push({ who: 'note', text: 'Saved in the diary. If the caller wants nothing else, use DO goodbye.' });
      this.say(`That's booked: ${booking.pet}, ${spoken(booking.slot)}. Is there anything else?`, true);
      return 'done';
    }
    if (what === 'person') { clearTimeout(slow); this.toPerson(str('why') || 'The caller asked for a person'); return 'done'; }
    if (what === 'goodbye') { clearTimeout(slow); this.end(this.outcome ?? 'nothing needed', 'Thanks for ringing. Goodbye.'); return 'done'; }
    return this.note(`There is no "${what}".`);
  }

  private readBack() {
    const b = this.pending!.booking;
    return `${b.pet} on ${spoken(b.slot)}, under the name ${b.name}, for ${b.reason}. Shall I book that?`;
  }
  private note(text: string): 'again' { this.lines.push({ who: 'note', text }); return 'again'; }

  private say(text: string, last: boolean) {
    if (this.ended) return;
    this.send({ type: 'text', token: text, last });
    const before = this.lines.at(-1);
    if (before?.who === 'desk') before.text = before.text.trimEnd() + ' ' + text;
    else this.lines.push({ who: 'desk', text });
    if (last) this.listen(text);
  }

  /** The caller spoke over us. Keep only what they heard, so the model doesn't think they know the rest. */
  private interrupted(heard: string) {
    this.turn?.abort();
    clearTimeout(this.quietTimer);
    const line = this.lines.findLast((l) => l.who === 'desk');
    if (line) line.text = heard.trim() + ' (the caller spoke here)';
    if (this.pending && !heard.includes(`under the name ${this.pending.booking.name}`)) this.pending.heard = false;
    this.listen(''); // a cough is not a question: if nothing follows, ask
  }

  /** Twilio doesn't say when it finishes speaking, so allow about 14 characters a second. */
  private listen(text: string) {
    clearTimeout(this.quietTimer);
    if (this.ended) return;
    this.quietTimer = setTimeout(() => {
      if (++this.quietTimes === 1) return this.say('Are you still there?', true);
      this.end(this.outcome ?? 'ring back', "I can't hear you, so I'll hang up now. Please ring again.", 'The line went quiet');
    }, this.o.quiet + text.length * 70);
  }

  private toPerson(why: string) {
    this.turn?.abort();
    this.end('person', "I'll put you through to a person now.", why);
  }
  /** Ending the session cuts off our own speech, so Twilio says the last words after it. */
  private end(outcome: Outcome, say: string, note = '') {
    if (this.ended) return;
    this.lines.push({ who: 'desk', text: say });
    clearTimeout(this.quietTimer);
    this.ended = true;
    this.finish(outcome, note);
    this.send({ type: 'end', handoffData: JSON.stringify({ outcome, say }) });
  }
  private finish(outcome: Outcome, note = '') {
    this.outcome = outcome;
    if (this.id) this.diary.endCall(this.id, outcome, note || this.lines.filter((l) => l.who === 'caller').map((l) => l.text).join(' / ').slice(0, 300));
  }
}

/** Stops waiting the moment the turn is cancelled, even if the model never answers. */
async function* stoppable<T>(source: AsyncIterable<T>, stop: AbortSignal): AsyncGenerator<T> {
  const it = source[Symbol.asyncIterator]();
  const stopped = new Promise<{ done: true; value: undefined }>((ok) => stop.addEventListener('abort', () => ok({ done: true, value: undefined }), { once: true }));
  while (!stop.aborted) {
    const next = it.next();
    next.catch(() => {});
    const r = await Promise.race([next, stopped]);
    if (r.done || stop.aborted) return;
    yield r.value;
  }
}
