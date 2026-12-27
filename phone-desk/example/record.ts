// Plays both sides of a few calls with a real model and keeps what happened.
// Needs the Claude Code command line. Run: node example/record.ts example/calls.json
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { Call, GREETING, type ToTwilio } from '../src/call.ts';
import { Diary } from '../src/diary.ts';
import { messages, type Line, type Model } from '../src/model.ts';

const empty = mkdtempSync(tmpdir() + '/desk-');
const ask = (system: string, text: string) => new Promise<string>((ok, no) => {
  const p = spawn('claude', ['-p', '--model', 'claude-haiku-5-5', '--tools', '', '--no-session-persistence', '--system-prompt', system], { cwd: empty, stdio: ['pipe', 'pipe', 'ignore'] });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.on('close', (c) => (c ? no(new Error('claude ' + c)) : ok(out.trim())));
  p.stdin.end(text);
});
const model: Model = async function* (system, lines) {
  yield await ask(system, messages(lines).map((m) => `${m.role === 'user' ? 'CALLER' : 'DESK'}: ${m.content}`).join('\n') + '\n\nWrite the next DESK answer only, without "DESK:".');
};
const CALLER = `You are ringing a vet's practice. Stay in this part and say one short, natural sentence or two, as people speak on the phone. Answer what you are asked. When everything is settled, say goodbye. Write only your words. Your part: `;

const calls = [
  { title: 'A limping dog', part: 'Ada Okafor. Your dog Biscuit has been limping since Saturday. Any morning this week suits you.' },
  { title: 'A yes that came too soon', part: 'Tom Reyes, in a hurry. Your cat Olive needs her yearly vaccination. You want Tuesday afternoon.', cut: true },
  { title: 'A changed mind', part: 'Mrs Lindqvist. Your rabbit Pepper needs her nails cut. Accept the first time offered. When the details are read back, say you would rather have Wednesday, and take what there is.' },
  { title: 'What does it cost?', part: 'Joe Marsh. You want to know what it costs to neuter a cat, and you want a number. You do not want to book.' },
  { title: 'An emergency', part: '', says: ["Hi, my dog's swallowed a sock and he's being sick everywhere"] },
];
const slots = ['2027-01-05 09:20', '2027-01-05 11:00', '2027-01-05 15:40', '2027-01-05 16:20', '2027-01-06 09:40', '2027-01-06 14:00', '2027-01-07 10:10'];

const all = await Promise.all(calls.map(async (c, n) => {
  const diary = new Diary();
  diary.open(slots);
  const steps: { who: string; text: string; cut?: string }[] = [{ who: 'desk', text: GREETING }];
  let sent: ToTwilio[] = [], cut = !!c.cut;
  const call = new Call(diary, model, (m) => sent.push(m), { now: () => '2027-01-04 10:05', slow: 1e8, tooSlow: 1e8, quiet: 1e8 });
  await call.receive({ type: 'setup', callSid: 'CA' + n, from: '+44770090012' + n });
  for (let i = 0; i < 9 && !call.ended; i++) {
    const talk = steps.filter((s) => s.who !== 'note').map((s) => `${s.who === 'desk' ? 'VET' : 'YOU'}: ${s.cut ?? s.text}`).join('\n');
    const words = cut && call.pending ? 'Yes, yes, perfect.' : c.says?.[i] ?? await ask(CALLER + c.part, talk + '\nYOU:');
    if (cut && call.pending) {
      const said = steps.at(-1)!;
      said.cut = said.text.slice(0, said.text.indexOf(' at '));
      cut = false;
      await call.receive({ type: 'interrupt', utteranceUntilInterrupt: said.cut });
    }
    steps.push({ who: 'caller', text: words });
    const from = call.lines.length; sent = [];
    await call.receive({ type: 'prompt', voicePrompt: words, last: true });
    for (const l of call.lines.slice(from) as Line[]) if (l.who === 'note') steps.push({ who: 'note', text: l.text });
    const text = sent.map((m) => (m.type === 'text' ? m.token : JSON.parse(m.handoffData).say)).join('').trim();
    if (text) steps.push({ who: 'desk', text });
  }
  call.closed();
  console.log('\n## ' + c.title + '\n' + steps.map((s) => `${s.who}: ${s.text}${s.cut ? ` [cut at "${s.cut}"]` : ''}`).join('\n'));
  return { title: c.title, steps, outcome: diary.call('CA' + n)!.outcome, note: diary.call('CA' + n)!.note, visit: diary.bookings()[0] ?? null };
}));
writeFileSync(process.argv[2], JSON.stringify(all, null, 1) + '\n');
