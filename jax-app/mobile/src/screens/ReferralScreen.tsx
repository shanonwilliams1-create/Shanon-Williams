// "Get $10 for each friend": my link, a big Share button, and what I've earned.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Share, Text, TextInput } from 'react-native';
import { claimFriendCode, fetchReferral, getFriendCode, type Referral } from '../referral';
import { Button, Card, Page, colors, s } from '../ui';

const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
const why = (e: unknown) => String((e as Error).message ?? e);

export function ReferralScreen({ onBack, onPayInfo }: { onBack: () => void; onPayInfo: () => void }) {
  const [r, setR] = useState<Referral | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchReferral().then(setR).catch((e) => setError(why(e)));
    void getFriendCode().then((c) => c && setCode(c));
  }, []);

  if (error) return <Page title="Invite friends" onBack={onBack}><Card><Text style={{ color: colors.red }}>{error}</Text></Card></Page>;
  if (!r) return <Page title="Invite friends" onBack={onBack}><ActivityIndicator /></Page>;

  const share = () =>
    Share.share({ message: `Join me on Brantvale Jax. It pays you a share when your data sells. ${r.link}` }).catch(() => {});
  const claim = async () => {
    setBusy(true);
    try {
      setR(await claimFriendCode(code));
      Alert.alert('Done', 'Your friend gets the credit.');
    } catch (e) {
      Alert.alert('Not added', why(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Invite friends" onBack={onBack}>
      <Card>
        <Text style={{ fontSize: 34, fontWeight: '800', color: colors.green }}>{money(r.perFriendCents)} for each friend</Text>
        <Text style={s.body}>Your friend joins with your link and says yes to Jax. You get credit.</Text>
        <Text style={[s.body, { fontWeight: '700' }]}>You are paid when data sells. No sale yet means no payment yet.</Text>
        <Button label="Share my link" onPress={share} />
        <Text style={s.label}>My code</Text>
        <Text selectable style={{ fontSize: 34, fontWeight: '800', letterSpacing: 4, color: colors.text }}>{r.code}</Text>
        <Text selectable style={s.muted}>{r.link}</Text>
      </Card>
      <Card>
        <Text style={s.h}>Friends who joined: {r.friends}</Text>
        <Text style={s.body}>Waiting for a sale: {money(r.waitingCents)}</Text>
        <Text style={s.body}>Ready to pay you: {money(r.readyCents)}</Text>
        <Text style={s.body}>Paid to you: {money(r.paidCents)}</Text>
        <Button label="Add my Venmo or PayPal so I can be paid" kind="secondary" onPress={onPayInfo} />
      </Card>
      {r.canEnterCode && (
        <Card>
          <Text style={s.h}>Did a friend send you?</Text>
          <TextInput
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            placeholder="Friend's code"
            autoCapitalize="characters"
            autoCorrect={false}
            style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, fontSize: 20, color: colors.text }}
          />
          <Button label="Give my friend credit" onPress={claim} disabled={busy || code.length < 4} />
        </Card>
      )}
    </Page>
  );
}
