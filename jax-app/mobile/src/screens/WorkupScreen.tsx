// Your data: a live workup of what this person has put in, how complete they
// are, and an ESTIMATED value. The value is a guess, not money earned — nothing
// has sold yet. Worked up fresh from the server each time this opens.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { fetchWorkup, type Workup } from '../study';
import { Card, Page, colors, s } from '../ui';

const money = (c: number) => `$${(c / 100).toFixed(2)}`;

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
        <Text style={[s.body, { fontWeight: '700' }]}>Your data has a price tag</Text>
        <Text style={[s.muted, { marginTop: 4 }]}>This is what your data is worth on the market right now. Think of it like a price tag on something you own. You get paid your half when a buyer purchases it. Nothing has sold yet — the number below is the price, not a check.</Text>
        <Text style={{ fontSize: 44, fontWeight: '800', color: '#0f172a', marginTop: 12 }}>{money(w.estimate.cents)}</Text>
        <Text style={[s.body, { marginTop: 10, fontWeight: '700' }]}>Paid to you so far: {money(w.paidSoFarCents)}</Text>
      </Card>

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
        {rows.map(([label, n]) => (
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
