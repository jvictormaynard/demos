/** What was really said on the line. "note" is something our own code tells the model. */
export type Line = { who: 'caller' | 'desk' | 'note'; text: string };
/** Gives the answer in pieces, as they arrive. */
export type Model = (system: string, lines: Line[], stop: AbortSignal) => AsyncIterable<string>;

export function messages(lines: Line[]) {
  const out: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const l of lines) {
    const role = l.who === 'desk' ? 'assistant' : 'user';
    const content = l.who === 'note' ? `[note] ${l.text}` : l.text;
    const last = out.at(-1);
    if (last?.role === role) last.content += '\n' + content;
    else out.push({ role, content });
  }
  if (out[0]?.role === 'assistant') out.unshift({ role: 'user', content: '[note] The call starts.' });
  return out;
}

export function anthropic(key: string, model = 'claude-haiku-5-5', url = 'https://api.anthropic.com/v1/messages'): Model {
  return async function* (system, lines, stop) {
    const r = await fetch(url, {
      method: 'POST', signal: stop,
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 300, stream: true, system, messages: messages(lines) }),
    });
    if (!r.ok || !r.body) throw new Error(`The model answered ${r.status}`);
    let rest = '';
    for await (const part of r.body.pipeThrough(new TextDecoderStream())) {
      const rows = (rest + part).split('\n');
      rest = rows.pop()!;
      for (const row of rows) {
        if (!row.startsWith('data:')) continue;
        const e = JSON.parse(row.slice(5));
        if (e.type === 'error') throw new Error(e.error?.message ?? 'The model stopped');
        if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') yield e.delta.text;
      }
    }
  };
}
