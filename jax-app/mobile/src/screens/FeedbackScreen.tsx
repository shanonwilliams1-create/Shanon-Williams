// Ideas & problems: members tell Brantvale what to add, fix or change. Goes
// straight to the owner. They choose whether it's OK to contact them about it.
import { useState } from 'react';
import { Alert, Text, TextInput } from 'react-native';
import { sendFeedback } from '../study';
import { Button, Card, Checkbox, Page, colors, s } from '../ui';

const KINDS: [string, string][] = [['idea', 'An idea or something to add'], ['problem', 'Something is wrong'], ['question', 'A question'], ['other', 'Something else']];
const box = { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, fontSize: 17, backgroundColor: '#fff', minHeight: 140, textAlignVertical: 'top' as const };

export function FeedbackScreen({ onBack }: { onBack: () => void }) {
  const [kind, setKind] = useState('idea');
  const [text, setText] = useState('');
  const [canReply, setCanReply] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await sendFeedback({ kind, text: text.trim(), canReply });
      setText('');
      Alert.alert('Thank you', 'Shanon reads every one of these.', [{ text: 'OK', onPress: onBack }]);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Ideas & problems" onBack={onBack}>
      <Card>
        <Text style={s.body}>See something we could do better, or something we should add? Tell us. We read everything. We're not like everybody else, and we appreciate everyone who's part of this.</Text>
        <Text style={[s.body, { fontWeight: '700' }]}>Got an idea for Jax? If Shanon uses your idea in the app, he'll pay you for it. How much is up to Shanon. By sending an idea, you agree Brantvale can use it.</Text>
      </Card>
      <Card>
        {KINDS.map(([v, label]) => (
          <Button key={v} label={kind === v ? `✓ ${label}` : label} kind={kind === v ? 'primary' : 'secondary'} onPress={() => setKind(v)} />
        ))}
        <TextInput value={text} onChangeText={setText} multiline maxLength={5000} style={box} placeholder="Write it here, in your own words." accessibilityLabel="Your message" />
        <Checkbox checked={canReply} label="It's OK to contact me about this (using my About me info)" onPress={() => setCanReply(!canReply)} />
        {error && <Text style={{ color: colors.red }}>{error}</Text>}
        <Button label={busy ? 'Sending…' : 'Send'} disabled={busy || text.trim().length < 3} onPress={() => void send()} />
      </Card>
    </Page>
  );
}
