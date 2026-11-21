// My health / doctor visits. Members write down what happened at the doctor
// (a new diagnosis, a new medicine, test results) and can add a photo of the
// after-visit summary. This "what it really was" is the most valuable data and
// is paid extra. Only with the Health topic on; stored locked; deletable any time.
// Jax never tells anyone what the AI thinks someone has.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { addHealth, answerHealthCheckin, deleteHealth, fetchHealth, fetchTopics, healthCheckin, setTopic, type HealthEntry } from '../study';
import { Button, Card, Page, colors, s } from '../ui';
import { MedsScreen } from './MedsScreen';
import { WhyHealthScreen } from './WhyHealthScreen';

const KINDS: [string, string][] = [
  ['visit', 'Doctor visit'],
  ['diagnosis', 'Something new found'],
  ['medicine', 'New or changed medicine'],
  ['test', 'Test results'],
  ['other', 'Something else'],
];
const kindName = (k: string) => KINDS.find(([v]) => v === k)?.[1] ?? k;
const today = () => new Date().toISOString().slice(0, 10);
const box = { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, fontSize: 17, backgroundColor: '#fff' };

export function HealthScreen({ onBack }: { onBack: () => void }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [entries, setEntries] = useState<HealthEntry[]>([]);
  const [due, setDue] = useState(false);
  const [kind, setKind] = useState('visit');
  const [date, setDate] = useState(today());
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMeds, setShowMeds] = useState(false);
  const [showWhy, setShowWhy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const topics = await fetchTopics();
      const healthOn = !!topics.health;
      setOn(healthOn);
      if (healthOn) {
        setEntries(await fetchHealth());
        setDue((await healthCheckin()).due);
      }
    } catch (e) {
      setError(String((e as Error).message ?? e));
      setOn(false);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const pick = async (camera: boolean) => {
    const opts = { mediaTypes: ['images'] as ImagePicker.MediaType[], base64: true, quality: 0.6 };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = r.canceled ? null : r.assets[0];
    if (a?.base64) setPhoto(`data:${a.mimeType === 'image/png' ? 'image/png' : 'image/jpeg'};base64,${a.base64}`);
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await addHealth({ kind, visitDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined, text: text.trim(), photo: photo ?? undefined });
      setText('');
      setPhoto(null);
      Alert.alert('Saved', 'Thank you. This is locked and only you can see or delete it here.');
      await load();
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };

  if (showWhy) return <WhyHealthScreen onBack={() => setShowWhy(false)} />;
  if (on === null) return <Page title="My health" onBack={onBack}><ActivityIndicator /></Page>;
  if (!on) {
    return (
      <Page title="My health" onBack={onBack}>
        <Card>
          <Text style={s.body}>Here you can write down what happened at the doctor: something new they found, a new medicine, or test results. You can add a photo of the visit summary.</Text>
          <Text style={s.body}>This is the most valuable kind of data, and it's paid extra. It's kept locked, only with your yes, and you can delete it any time. Jax never tells anyone what the AI thinks you have.</Text>
          <Button label="Why we ask (a note from Shanon)" kind="secondary" onPress={() => setShowWhy(true)} />
          <Text style={s.muted}>It needs the Health topic turned on.</Text>
          {error && <Text style={{ color: colors.red }}>{error}</Text>}
          <Button
            label="Turn on Health"
            onPress={() =>
              Alert.alert('Turn on Health?', 'Jax may then keep your health answers and notes. They are only sold if you say Yes to that buyer.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Turn on', onPress: () => void setTopic('health', true).then(load).catch((e) => setError(String(e.message ?? e))) },
              ])
            }
          />
        </Card>
      </Page>
    );
  }

  if (showMeds) return <MedsScreen onBack={() => setShowMeds(false)} />;

  return (
    <Page title="My health" onBack={onBack}>
      <Button label="💊 My medicines" onPress={() => setShowMeds(true)} />
      <Button label="Why we ask (a note from Shanon)" kind="secondary" onPress={() => setShowWhy(true)} />
      {due && (
        <Card>
          <Text style={[s.body, { fontWeight: '700', fontSize: 18 }]}>Did you see a doctor this month? Anything new?</Text>
          <Text style={s.muted}>If yes, add it below. If not, tap Nothing new.</Text>
          <Button label="Nothing new this month" kind="secondary" onPress={() => void answerHealthCheckin('no').then(() => setDue(false))} />
        </Card>
      )}
      <Card>
        <Text style={[s.body, { fontWeight: '700', fontSize: 18 }]}>Add what happened</Text>
        {KINDS.map(([v, label]) => (
          <Button key={v} label={kind === v ? `✓ ${label}` : label} kind={kind === v ? 'primary' : 'secondary'} onPress={() => setKind(v)} />
        ))}
        <Text style={s.label}>Date (year-month-day)</Text>
        <TextInput value={date} onChangeText={setDate} style={box} placeholder="2026-11-21" />
        <Text style={s.label}>What happened, in your own words</Text>
        <TextInput value={text} onChangeText={setText} multiline maxLength={5000} style={[box, { minHeight: 110, textAlignVertical: 'top' }]} placeholder="For example: Eye doctor said dry eye. Drops twice a day." />
        {photo ? (
          <View style={{ gap: 6 }}>
            <Image source={{ uri: photo }} style={{ width: '100%', height: 200, borderRadius: 10 }} resizeMode="contain" />
            <Button label="Remove photo" kind="secondary" onPress={() => setPhoto(null)} />
          </View>
        ) : (
          <>
            <Button label="📷 Take a photo of the visit summary" kind="secondary" onPress={() => void pick(true)} />
            <Button label="🖼 Choose a photo" kind="secondary" onPress={() => void pick(false)} />
          </>
        )}
        {error && <Text style={{ color: colors.red }}>{error}</Text>}
        <Button label={busy ? 'Saving…' : 'Save'} disabled={busy || (!text.trim() && !photo)} onPress={() => void save()} />
      </Card>
      {entries.map((e) => (
        <Card key={e.id}>
          <Text style={[s.body, { fontWeight: '700' }]}>{kindName(e.kind)}{e.visitDate ? ` · ${e.visitDate}` : ''}</Text>
          {!!e.text && <Text style={s.body}>{e.text}</Text>}
          {e.hasPhoto && <Text style={s.muted}>📎 Photo saved</Text>}
          <Button
            label="Delete"
            kind="danger"
            onPress={() =>
              Alert.alert('Delete this?', 'It is deleted for good.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => void deleteHealth(e.id).then(load) },
              ])
            }
          />
        </Card>
      ))}
    </Page>
  );
}
