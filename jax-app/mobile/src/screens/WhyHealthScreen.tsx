// "Why we ask for your health information": Shanon's note (his own story).
// Text comes from jax-app/consent/why-health-data.md (sync.js). Can be read aloud.
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import * as Speech from 'expo-speech';
import { WHY_HEALTH } from '../whyHealth';
import { Button, Card, Page, colors, s } from '../ui';

export function WhyHealthScreen({ onBack }: { onBack: () => void }) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => void Speech.stop(), []);
  const read = () => {
    if (speaking) { void Speech.stop(); setSpeaking(false); return; }
    setSpeaking(true);
    Speech.speak(WHY_HEALTH.map((b) => b.text).join('. '), { rate: 0.9, onDone: () => setSpeaking(false), onStopped: () => setSpeaking(false), onError: () => setSpeaking(false) });
  };
  return (
    <Page title="Why we ask" onBack={() => { void Speech.stop(); onBack(); }}>
      <Button label={speaking ? '■ Stop reading' : '🔊 Read it to me'} onPress={read} />
      <Card>
        {WHY_HEALTH.map((b, i) =>
          b.t === 'title' ? <Text key={i} style={[s.body, { fontSize: 22, fontWeight: '800', color: colors.text }]}>{b.text}</Text>
          : b.t === 'h' ? <Text key={i} style={[s.body, { fontSize: 19, fontWeight: '700', marginTop: 10, color: colors.text }]}>{b.text}</Text>
          : b.t === 'note' ? <Text key={i} style={[s.muted, { fontStyle: 'italic' }]}>{b.text}</Text>
          : <Text key={i} style={[s.body, { fontSize: 17, lineHeight: 25, color: colors.text }]}>{b.t === 'li' ? `•  ${b.text}` : b.text}</Text>
        )}
      </Card>
    </Page>
  );
}
