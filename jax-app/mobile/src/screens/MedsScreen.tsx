// My medicines: what the person takes, how, how often and what for. Snap the
// pill bottle and the AI fills in the form (never names, address, phone or Rx
// number); the person checks it and saves. Only a copy of the label photo with
// those blacked out is kept; the original is never saved.
// Stopping a medicine keeps it in the list as history. Health topic must be on.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Text, TextInput } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { addMed, deleteMed, fetchMeds, readMedLabel, stopMed, updateMed, type Med, type MedFields } from '../study';
import { Button, Card, Page, colors, s } from '../ui';

const EMPTY: MedFields = { name: '', dose: '', how: '', often: '', why: '', started: '', notes: '', pharmacy: '', filled: '', quantity: '', refills: '', prescriber: '' };
const box = { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, fontSize: 17, backgroundColor: '#fff' };
const FIELDS: [keyof MedFields, string, string][] = [
  ['name', 'Medicine name', 'Lisinopril 10 mg'],
  ['dose', 'How much each time', '1 tablet'],
  ['how', 'How to take it', 'By mouth, with food'],
  ['often', 'How often', 'Once a day, in the morning'],
  ['why', "What it's for", 'Blood pressure'],
  ['started', 'When you started (year-month-day)', '2026-01-05'],
  ['pharmacy', 'Pharmacy (store name only)', 'Walgreens'],
  ['filled', 'Date filled', '2026-11-01'],
  ['quantity', 'How many', '30 tablets'],
  ['refills', 'Refills left', '2'],
  ['prescriber', 'Kind of doctor (no names)', 'Family doctor'],
  ['notes', 'Anything else (side effects, how it works for you)', 'Makes me a little dizzy'],
];

export function MedsScreen({ onBack }: { onBack: () => void }) {
  const [meds, setMeds] = useState<Med[] | null>(null);
  const [form, setForm] = useState<MedFields>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null); // med id, or 'new'
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try { setMeds(await fetchMeds()); } catch (e) { setError(String((e as Error).message ?? e)); setMeds([]); }
  }, []);
  useEffect(() => void load(), [load]);

  const snap = async (camera: boolean) => {
    const opts = { mediaTypes: ['images'] as ImagePicker.MediaType[], base64: true, quality: 0.6 };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = r.canceled ? null : r.assets[0];
    if (!a?.base64) return;
    const pic = `data:${a.mimeType === 'image/png' ? 'image/png' : 'image/jpeg'};base64,${a.base64}`;
    setPhoto(pic);
    setBusy('Reading the label…');
    setError(null);
    try {
      const m = await readMedLabel(pic);
      if (!m.readable) { setError("Couldn't read that label. Try a closer, brighter photo, or type it in."); return; }
      setForm((f) => ({ ...f, ...Object.fromEntries(Object.entries(m).filter(([k, v]) => k !== 'readable' && v)) }));
      setEditing((e) => e ?? 'new');
      Alert.alert('Check it', 'The AI filled this in from the label. Check every line, fix anything wrong, then tap Save.');
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy('Saving…');
    setError(null);
    try {
      const r = editing && editing !== 'new' ? await updateMed(editing, form, photo ?? undefined) : await addMed(form, photo ?? undefined);
      if (photo && r.photoKept === false) Alert.alert('Saved without the photo', "Jax couldn't black out every name and number on that label for sure, so it didn't keep the photo. Your medicine details are saved.");
      setForm(EMPTY);
      setPhoto(null);
      setEditing(null);
      await load();
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(null);
    }
  };

  if (meds === null) return <Page title="My medicines" onBack={onBack}><ActivityIndicator /></Page>;

  if (editing) {
    return (
      <Page title={editing === 'new' ? 'Add a medicine' : 'Change a medicine'} onBack={() => { setEditing(null); setForm(EMPTY); setPhoto(null); }}>
        <Card>
          <Button label="📷 Snap the pill bottle label" kind="secondary" onPress={() => void snap(true)} />
          <Button label="🖼 Choose a photo of the label" kind="secondary" onPress={() => void snap(false)} />
          {photo && <Image source={{ uri: photo }} style={{ width: '100%', height: 180, borderRadius: 10 }} resizeMode="contain" />}
          <Text style={s.muted}>Names, address, phone and Rx number are blacked out. Only that copy is kept, locked. The original isn't saved.</Text>
          {FIELDS.map(([k, label, hint]) => (
            <TextInput key={k} value={form[k]} onChangeText={(v) => setForm((f) => ({ ...f, [k]: v }))} placeholder={`${label}: ${hint}`}
              accessibilityLabel={label} multiline={k === 'notes'} style={[box, k === 'notes' ? { minHeight: 80, textAlignVertical: 'top' } : null]} />
          ))}
          {busy && <Text style={s.muted}>{busy}</Text>}
          {error && <Text style={{ color: colors.red }}>{error}</Text>}
          <Button label="Save" disabled={!!busy || !form.name.trim()} onPress={() => void save()} />
        </Card>
      </Page>
    );
  }

  const taking = meds.filter((m) => !m.stoppedAt);
  const stopped = meds.filter((m) => m.stoppedAt);
  const row = (m: Med) => (
    <Card key={m.id}>
      <Text style={[s.body, { fontWeight: '700', fontSize: 18 }]}>{m.name}</Text>
      {[m.dose, m.how, m.often].filter(Boolean).length > 0 && <Text style={s.body}>{[m.dose, m.how, m.often].filter(Boolean).join(' · ')}</Text>}
      {!!m.why && <Text style={s.muted}>For: {m.why}</Text>}
      {!!m.started && <Text style={s.muted}>Started {m.started}</Text>}
      {[m.pharmacy, m.filled && `filled ${m.filled}`, m.quantity, m.refills && `${m.refills} refills left`, m.prescriber].filter(Boolean).length > 0 &&
        <Text style={s.muted}>{[m.pharmacy, m.filled && `filled ${m.filled}`, m.quantity, m.refills && `${m.refills} refills left`, m.prescriber].filter(Boolean).join(' · ')}</Text>}
      {!!m.notes && <Text style={s.muted}>{m.notes}</Text>}
      {m.hasPhoto && <Text style={s.muted}>📎 Label photo saved (personal parts blacked out)</Text>}
      <Button label="Change" kind="secondary" onPress={() => { setForm(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, m[k as keyof MedFields] ?? ''])) as MedFields); setPhoto(null); setEditing(m.id); }} />
      <Button label={m.stoppedAt ? 'I take it again' : 'I stopped taking it'} kind="secondary" onPress={() => void stopMed(m.id, !m.stoppedAt).then(load)} />
      <Button label="Delete" kind="danger" onPress={() => Alert.alert('Delete this medicine?', 'It is deleted for good.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void deleteMed(m.id).then(load) },
      ])} />
    </Card>
  );

  return (
    <Page title="My medicines" onBack={onBack}>
      <Card>
        <Text style={s.body}>List what you take. Snap the pill bottle and Jax fills it in for you. It's kept locked, and you can change or delete it any time.</Text>
        <Button label="+ Add a medicine" onPress={() => { setForm(EMPTY); setPhoto(null); setEditing('new'); }} />
        {error && <Text style={{ color: colors.red }}>{error}</Text>}
      </Card>
      {taking.length === 0 && <Text style={s.muted}>No medicines listed yet.</Text>}
      {taking.map(row)}
      {stopped.length > 0 && <Text style={[s.body, { fontWeight: '700', marginTop: 8 }]}>Stopped taking</Text>}
      {stopped.map(row)}
    </Page>
  );
}
