import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme, useWindowDimensions } from 'react-native';
import { accept, newOffice, type Office } from './src/office';
import { keyOf, parks, type Park } from './src/parks';
import { decide, empty, newPhone, receive, record, sync, type Check, type Phone } from './src/sync';

const light = { bg: '#eaf0f4', card: '#ffffff', ink: '#14283a', soft: '#51667a', line: '#cbd7e0', main: '#0b5c8a', onMain: '#ffffff', bad: '#ab2f1d', wait: '#f6cf4a', onWait: '#33280a' };
const dark: typeof light = { bg: '#0e1a25', card: '#182938', ink: '#e6eef4', soft: '#a3b5c4', line: '#33495b', main: '#7cc4ec', onMain: '#0e1a25', bad: '#ff9c8b', wait: '#f6cf4a', onWait: '#33280a' };

const load = async <T,>(name: string, start: T): Promise<T> => {
  try {
    const text = await AsyncStorage.getItem(name);
    return text ? (JSON.parse(text) as T) : start;
  } catch {
    return start;
  }
};
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const words = (c: Check) => (c.state === null ? 'Not checked' : c.state === 'fine' ? 'Fine' : `Problem${c.note.trim() ? `: ${c.note.trim()}` : ''}`);

// State that is written to the phone's storage every time it changes, one write after the other.
function useSaved<T>(name: string, start: () => T) {
  const [value, show] = useState<T | null>(null);
  const now = useRef<T>(start());
  const writing = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    load(name, start()).then((saved) => { now.current = saved; show(saved); });
  }, []);
  const set = (next: T) => {
    now.current = next;
    show(next);
    const write = writing.current.then(() => AsyncStorage.setItem(name, JSON.stringify(next)));
    writing.current = write.catch(() => undefined);
    return write;
  };
  return { value, now, set };
}

export default function App() {
  const c = useColorScheme() === 'dark' ? dark : light;
  const s = styles(c);
  const wide = useWindowDimensions().width >= 860;
  const phone = useSaved<Phone>('phone', newPhone);
  const office = useSaved<Office>('office', newOffice);
  const [signal, setSignal] = useState(true);
  const [open, setOpen] = useState<Park | null>(null);
  const [failed, setFailed] = useState(false);
  const live = useRef(true);
  const busy = useRef(false);
  live.current = signal;

  const run = async () => {
    if (busy.current || !live.current) return;
    busy.current = true;
    try {
      const done = await sync(() => phone.now.current, phone.set, async (change) => {
        await pause(250);
        if (!live.current) throw new Error('no signal');
        const [next, answer] = accept(office.now.current, change);
        await office.set(next);
        return answer;
      });
      if (done) await phone.set(receive(phone.now.current, office.now.current.items));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
    }
  };

  const waiting = phone.value?.queue.length ?? 0;
  const ready = phone.value !== null && office.value !== null;
  useEffect(() => {
    if (!ready || !signal) return;
    const timer = setTimeout(run, 700);
    return () => clearTimeout(timer);
  }, [ready, signal, phone.value?.queue, office.value]);

  if (!phone.value || !office.value) return <View style={s.page} />;
  const p = phone.value;
  const put = (key: string, check: Check) => {
    phone.set(record(phone.now.current, key, check, newId())).catch(() => setFailed(true));
  };
  const pick = (key: string, keep: 'mine' | 'theirs') => {
    phone.set(decide(phone.now.current, key, keep, newId())).catch(() => setFailed(true));
  };
  const officeEdits = () => {
    const key = 'mill/swings';
    const item = office.now.current.items[key] ?? empty;
    office.set({ ...office.now.current, items: { ...office.now.current.items, [key]: { check: { state: 'problem', note: 'Closed until the new chain comes' }, version: item.version + 1 } } });
  };
  const again = () => { phone.set(newPhone()); office.set(newOffice()); setOpen(null); setSignal(true); };

  const choices = Object.keys(p.clashes).length;
  const status = failed ? 'Could not save on this phone' : waiting === 0 ? (choices ? `${choices} waiting for your choice` : signal ? 'Everything is at the office' : 'No signal') : `${waiting} saved here, ${signal ? 'sending' : 'waiting for signal'}`;
  const app = (
    <SafeAreaView style={wide ? s.phone : s.full}>
      <View style={[s.status, (waiting > 0 || choices > 0) && { backgroundColor: c.wait }, failed && { backgroundColor: c.bad }]} accessibilityLiveRegion="polite">
        <Text style={[s.statusText, (waiting > 0 || choices > 0) && { color: c.onWait }, failed && { color: c.card }]}>{status}</Text>
      </View>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        {open ? <OnePark park={open} phone={p} c={c} put={put} pick={pick} back={() => setOpen(null)} /> : <List phone={p} c={c} go={setOpen} />}
      </ScrollView>
    </SafeAreaView>
  );
  const button = (text: string, go: () => void, on = false) => (
    <Pressable accessibilityRole="button" onPress={go} style={[s.button, on && { backgroundColor: c.ink, borderColor: c.ink }]}>
      <Text style={[s.buttonText, on && { color: c.bg }]}>{text}</Text>
    </Pressable>
  );
  const desk = (
    <View style={s.desk}>
      <Text accessibilityRole="header" style={s.h2}>What the office sees</Text>
      {parks.flatMap((park) => park.items.map((item) => {
        const got = office.value?.items[keyOf(park.id, item.id)];
        return got ? (
          <View key={park.id + item.id} style={s.row}>
            <Text style={s.rowName}>{park.name}, {item.name.toLowerCase()}</Text>
            <Text style={[s.rowText, got.check.state === 'problem' && { color: c.bad }]}>{words(got.check)}</Text>
          </View>
        ) : null;
      }))}
      {Object.keys(office.value.items).length === 0 && <Text style={s.soft}>Nothing yet. Check something in a park.</Text>}
      <View style={s.buttons}>
        {button(signal ? 'Lose the signal' : 'Bring the signal back', () => setSignal(!signal), !signal)}
        {button('Office closes the Mill Lane swings', officeEdits)}
        {button('Start again', again)}
      </View>
      <Text style={s.soft}>Lose the signal, check the Mill Lane swings, let the office close them too, then bring the signal back.</Text>
    </View>
  );
  if (Platform.OS !== 'web') return <View style={s.page}>{app}{desk}</View>;
  return (
    <ScrollView style={s.page} contentContainerStyle={[s.web, wide && s.webWide]}>
      {app}
      {desk}
    </ScrollView>
  );
}

function List({ phone, c, go }: { phone: Phone; c: typeof light; go: (p: Park) => void }) {
  const s = styles(c);
  return (
    <View>
      <Text accessibilityRole="header" style={s.h1}>Today’s parks</Text>
      {parks.map((park) => {
        const checks = park.items.map((i) => (phone.items[keyOf(park.id, i.id)] ?? empty).check);
        const done = checks.filter((x) => x.state).length;
        const bad = checks.filter((x) => x.state === 'problem').length;
        const clash = park.items.some((i) => phone.clashes[keyOf(park.id, i.id)]);
        return (
          <Pressable key={park.id} accessibilityRole="button" onPress={() => go(park)} style={s.card}>
            <Text style={s.name}>{park.name}</Text>
            <Text style={s.soft}>{park.street}</Text>
            <Text style={s.progress}>
              {done === park.items.length ? 'All checked' : `${done} of ${park.items.length} checked`}
              {bad > 0 && <Text style={{ color: c.bad }}>{`, ${bad} ${bad === 1 ? 'problem' : 'problems'}`}</Text>}
            </Text>
            {clash && <Text style={s.need}>The office wrote something else. Please choose.</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

function OnePark({ park, phone, c, put, pick, back }: { park: Park; phone: Phone; c: typeof light; put: (k: string, x: Check) => void; pick: (k: string, keep: 'mine' | 'theirs') => void; back: () => void }) {
  const s = styles(c);
  return (
    <View>
      <Pressable accessibilityRole="button" onPress={back} style={s.back}><Text style={s.backText}>Back to the parks</Text></Pressable>
      <Text accessibilityRole="header" style={s.h1}>{park.name}</Text>
      {park.items.map((item) => {
        const key = keyOf(park.id, item.id);
        const check = (phone.items[key] ?? empty).check;
        const clash = phone.clashes[key];
        const choice = (state: 'fine' | 'problem', text: string) => {
          const on = check.state === state;
          const color = state === 'fine' ? c.main : c.bad;
          return (
            <Pressable accessibilityRole="radio" aria-checked={on} aria-label={`${item.name}: ${text}`} onPress={() => put(key, { state, note: state === 'fine' ? '' : check.note })} style={[s.choice, on && { backgroundColor: color, borderColor: color }]}>
              <Text style={[s.choiceText, on && { color: c.onMain === '#ffffff' ? '#ffffff' : c.bg }]}>{text}</Text>
            </Pressable>
          );
        };
        return (
          <View key={key} style={s.card}>
            <Text style={s.name}>{item.name}</Text>
            <Text style={s.soft}>{item.look}</Text>
            {clash ? (
              <View style={s.clash}>
                <Text style={s.progress}>You and the office wrote different things.</Text>
                <Pressable accessibilityRole="button" onPress={() => pick(key, 'mine')} style={s.option}><Text style={s.optionHead}>Keep mine</Text><Text style={s.rowText}>{words(clash.mine)}</Text></Pressable>
                <Pressable accessibilityRole="button" onPress={() => pick(key, 'theirs')} style={s.option}><Text style={s.optionHead}>Use the office’s</Text><Text style={s.rowText}>{words(clash.theirs.check)}</Text></Pressable>
              </View>
            ) : (
              <>
                <View style={s.choices} accessibilityRole="radiogroup">{choice('fine', 'Fine')}{choice('problem', 'Problem')}</View>
                {check.state === 'problem' && (
                  <TextInput accessibilityLabel={`What is wrong with: ${item.name}`} placeholder="What did you see?" placeholderTextColor={c.soft} value={check.note} onChangeText={(note) => put(key, { state: 'problem', note })} multiline style={s.input} />
                )}
              </>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = (c: typeof light) => StyleSheet.create({
  page: { flex: 1, backgroundColor: c.bg },
  web: { flexGrow: 1 },
  webWide: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 48, padding: 32 },
  full: { minHeight: 560, backgroundColor: c.bg, flexShrink: 1 },
  phone: { width: 390, height: 720, borderRadius: 28, borderWidth: 8, borderColor: c.ink, overflow: 'hidden', backgroundColor: c.bg },
  status: { paddingVertical: 10, paddingHorizontal: 18, backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.line },
  statusText: { color: c.soft, fontSize: 15, fontWeight: '600' },
  scroll: { padding: 18, paddingBottom: 40 },
  h1: { color: c.ink, fontSize: 28, fontWeight: '700', marginBottom: 14 },
  h2: { color: c.ink, fontSize: 20, fontWeight: '700', marginBottom: 8 },
  card: { backgroundColor: c.card, borderRadius: 12, padding: 16, marginBottom: 12 },
  name: { color: c.ink, fontSize: 18, fontWeight: '700' },
  soft: { color: c.soft, fontSize: 15, lineHeight: 21 },
  progress: { color: c.ink, fontSize: 15, marginTop: 8 },
  need: { color: c.bad, fontSize: 15, marginTop: 6, fontWeight: '600' },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { color: c.main, fontSize: 16, fontWeight: '600' },
  choices: { flexDirection: 'row', gap: 10, marginTop: 12 },
  choice: { flex: 1, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' },
  choiceText: { color: c.ink, fontSize: 16, fontWeight: '600' },
  input: { marginTop: 10, minHeight: 72, borderRadius: 10, borderWidth: 1, borderColor: c.line, padding: 12, color: c.ink, fontSize: 16, textAlignVertical: 'top' },
  clash: { marginTop: 4, gap: 10 },
  option: { borderWidth: 1, borderColor: c.main, borderRadius: 10, padding: 12 },
  optionHead: { color: c.main, fontSize: 16, fontWeight: '700' },
  desk: { flexShrink: 1, maxWidth: 460, width: '100%', padding: 18 },
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line },
  rowName: { color: c.ink, fontSize: 16, fontWeight: '600' },
  rowText: { color: c.soft, fontSize: 15, lineHeight: 21 },
  buttons: { gap: 10, marginVertical: 18, alignItems: 'flex-start' },
  button: { minHeight: 46, borderRadius: 10, borderWidth: 1, borderColor: c.soft, paddingHorizontal: 16, justifyContent: 'center' },
  buttonText: { color: c.ink, fontSize: 16, fontWeight: '600' },
});
