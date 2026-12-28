// Your data: a live workup of what this person has put in, how complete they
// are, and an ESTIMATED value. The value is a guess, not money earned — nothing
// has sold yet. Worked up fresh from the server each time this opens.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { fetchWorkup, type Workup } from '../study';
import { Card, Page, colors, s } from '../ui';


export function WorkupScreen({ onBack }: { onBack: () => void }) {
  const [w, setW] = useState<Workup | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchWorkup().then(setW).catch((e) => setError(String((e as Error).message ?? e)));
  }, []);

  if (error) return <Page title="Your data" onBack={onBack}><Card><Text style={{ color: colors.red }}>{error}</Text></Card></Page>;
  if (!w) return <Page title="Your data" onBack={onBack}><ActivityIndicator /></Page>;

  const rows: [string, number][] = [
    ['⭐ High-value items (rare/odd)', w.counts.highValue],
    ['Questions answered', w.counts.answered],
    ['Photos kept', w.counts.photos],
    ['Clips kept', w.counts.clips],
    ['Shared from gallery', w.counts.samples],
    ['Drives', w.counts.trips],
    ['Health notes', w.counts.healthEntries],
    ['Medicines', w.counts.medicines],
    ['Usage events', w.counts.events],
  ];

  return (
    <Page title="Your data" onBack={onBack}>
      <Card>
        <Text style={[s.body, { fontWeight: '700' }]}>You&rsquo;re {w.completion.percent}% set up</Text>
        <View style={{ height: 12, backgroundColor: colors.line, borderRadius: 6, overflow: 'hidden', marginVertical: 10 }}>
          <View style={{ width: `${w.completion.percent}%`, height: 12, backgroundColor: '#1d4ed8' }} />
        </View>
        {w.completion.items.map((it) => (
          <View key={it.key} style={{ flexDirection: 'row', paddingVertical: 6 }}>
            <Text style={{ fontSize: 18, marginRight: 8 }}>{it.done ? '✅' : '⬜'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.body}>{it.label}</Text>
              {!it.done ? <Text style={s.muted}>{it.hint}</Text> : null}
            </View>
          </View>
        ))}
      </Card>

      <Card>
        <Text style={[s.body, { fontWeight: '700', marginBottom: 6 }]}>What you&rsquo;ve put in</Text>
        {rows.filter(([label]) => Platform.OS !== 'ios' || !['Drives', 'Usage events'].includes(label)).map(([label, n]) => (
          <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
            <Text style={s.body}>{label}</Text>
            <Text style={[s.body, { fontWeight: '700' }]}>{n}</Text>
          </View>
        ))}
        <Text style={[s.muted, { marginTop: 8 }]}>The more you share and the more complete you are, the higher your estimate — and your share when it sells.</Text>
      </Card>
    </Page>
  );
}
