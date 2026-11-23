// About me: how to reach and pay this person. Kept locked. Phone, email, address
// and payment details are never sold; age range and state can go into sets, and
// the name only if they turn on "Put my name on my data".
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, TextInput } from 'react-native';
import { fetchMe, saveMe, type Me } from '../study';
import { Button, Card, Checkbox, Page, colors, s } from '../ui';

const EMPTY: Me = { fullName: '', phone: '', email: '', street: '', city: '', state: '', zip: '', birthDate: '', payMethod: '', payHandle: '' };
const PAY: [string, string][] = [['venmo', 'Venmo'], ['paypal', 'PayPal']];
const box = { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, fontSize: 17, backgroundColor: '#fff' };
const FIELDS: [Exclude<keyof Me, 'nameOnData'>, string, string, 'default' | 'phone-pad' | 'email-address' | 'number-pad'][] = [
  ['fullName', 'Full name', 'Jane Smith', 'default'],
  ['phone', 'Phone number', '214 555 0100', 'phone-pad'],
  ['email', 'Email', 'jane@example.com', 'email-address'],
  ['street', 'Mailing address', '123 Main St', 'default'],
  ['city', 'City', 'Dallas', 'default'],
  ['state', 'State (2 letters)', 'TX', 'default'],
  ['zip', 'ZIP code', '75001', 'number-pad'],
  ['birthDate', 'Birth date (month/day/year)', '2/11/1957', 'default'],
];

// Accept the natural American way (2/11/1957 or 02/11/1957) and send it as the
// year-month-day the server expects. Already-correct dates pass through.
function normalizeBirthDate(v: string): string {
  const t = (v || '').trim();
  if (!t) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(t);
  if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return t; // leave as typed; server returns a friendly error
}

export function AboutMeScreen({ onBack }: { onBack: () => void }) {
  const [me, setMe] = useState<Me | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMe().then((m) => setMe({ ...EMPTY, ...(m ?? {}) })).catch((e) => { setError(String(e.message ?? e)); setMe(EMPTY); });
  }, []);

  const save = async () => {
    if (!me) return;
    setBusy(true);
    setError(null);
    try {
      await saveMe({ ...me, birthDate: normalizeBirthDate(me.birthDate) });
      Alert.alert('Saved', 'Thank you. This is kept locked.');
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };

  if (!me) return <Page title="About me" onBack={onBack}><ActivityIndicator /></Page>;
  return (
    <Page title="About me" onBack={onBack}>
      <Card>
        <Text style={s.body}>This is how Brantvale reaches you and pays you. It's kept locked. Your phone, email, address and payment details are never sold.</Text>
        <Text style={s.muted}>Your age range (like 35–44) and your state can go into data sets, along with your other data. Your name only goes in if you turn it on below.</Text>
      </Card>
      <Card>
        {FIELDS.map(([k, label, hint, kb]) => (
          <TextInput key={k} value={me[k]} onChangeText={(v) => setMe({ ...me, [k]: v })} placeholder={`${label}: ${hint}`} accessibilityLabel={label}
            keyboardType={kb} autoCapitalize={k === 'email' ? 'none' : k === 'state' ? 'characters' : 'words'} style={box} />
        ))}
        <Text style={[s.body, { fontWeight: '700', marginTop: 8 }]}>How you want to get paid</Text>
        {PAY.map(([v, label]) => (
          <Button key={v} label={me.payMethod === v ? `✓ ${label}` : label} kind={me.payMethod === v ? 'primary' : 'secondary'}
            onPress={() => setMe({ ...me, payMethod: me.payMethod === v ? '' : v })} />
        ))}
        {!!me.payMethod && (
          <TextInput value={me.payHandle} onChangeText={(v) => setMe({ ...me, payHandle: v })} autoCapitalize="none" style={box}
            placeholder={me.payMethod === 'paypal' ? 'PayPal email or phone' : 'Venmo name, like @jane-smith'} />
        )}
        <Text style={[s.body, { fontWeight: '700', marginTop: 8 }]}>Your name on your data</Text>
        <Checkbox checked={!!me.nameOnData} label="Put my name on my data in the sets Brantvale sells. (Off means buyers only see a code.)" onPress={() => setMe({ ...me, nameOnData: !me.nameOnData })} />
        <Text style={s.muted}>Brantvale will never call or text you asking for card numbers, codes or passwords.</Text>
        {error && <Text style={{ color: colors.red }}>{error}</Text>}
        <Button label={busy ? 'Saving…' : 'Save'} disabled={busy || !me.fullName.trim()} onPress={() => void save()} />
      </Card>
    </Page>
  );
}
