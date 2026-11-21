// The Jax agreement, one part at a time (same words as the computer and the
// family page): Shanon's note, then each part. "Next" waits long enough to read
// at a slow pace, or until "Read it to me" finishes. Each part needs its tick.
// At the end the person agrees; the record goes to the server as proof.
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import * as Speech from 'expo-speech';
import { CONSENT_TEXT } from '../consentText';
import { Button, Card, Checkbox, Page, colors, s } from '../ui';

export type PartLog = { id: string; seconds: number; listened: boolean; ticked: boolean };
export type ConsentReadRecord = { version: string; agreed: true; agreedAt: number; sections: PartLog[] };

type Part = { id: string; title: string; label?: string; body: readonly string[] };
const PARTS: Part[] = [
  { id: CONSENT_TEXT.note.id, title: CONSENT_TEXT.note.title, label: CONSENT_TEXT.note.label, body: CONSENT_TEXT.note.body },
  ...CONSENT_TEXT.sections.map((sec) => ({ id: sec.id, title: sec.title, body: Array.isArray(sec.body) ? (sec.body as readonly string[]) : (sec.body as { phone: readonly string[] }).phone })),
];
const pace = (body: readonly string[]) =>
  Math.min(CONSENT_TEXT.maxWaitSeconds, Math.max(4, Math.round((body.join(' ').split(/\s+/).filter(Boolean).length / CONSENT_TEXT.readingWordsPerMinute) * 60)));

export function ConsentScreen({ onBack, onAgree }: { onBack: () => void; onAgree: (r: ConsentReadRecord) => Promise<void> }) {
  const [i, setI] = useState(0);
  const [log, setLog] = useState<PartLog[]>(() => PARTS.map((p) => ({ id: p.id, seconds: 0, listened: false, ticked: false })));
  const [now, setNow] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const opened = useRef(Date.now());
  const done = i >= PARTS.length;

  useEffect(() => {
    opened.current = Date.now();
    setNow(0);
    const t = setInterval(() => setNow((Date.now() - opened.current) / 1000), 500);
    return () => clearInterval(t);
  }, [i]);
  useEffect(() => () => void Speech.stop(), []);

  const update = (patch: Partial<PartLog>) => setLog((l) => l.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const leave = () => {
    void Speech.stop();
    setSpeaking(false);
    if (!done) update({ seconds: Math.round(log[i].seconds + now) });
  };

  if (done) {
    return (
      <Page title="Last step" onBack={() => setI(PARTS.length - 1)}>
        <Card>
          <Checkbox checked={agreed} label={CONSENT_TEXT.agree} onPress={() => setAgreed(!agreed)} />
        </Card>
        <Button
          label={busy ? 'Saving…' : 'I agree'}
          disabled={!agreed || busy}
          onPress={async () => {
            setBusy(true);
            try {
              await onAgree({ version: CONSENT_TEXT.version, agreed: true, agreedAt: Date.now(), sections: log });
            } finally {
              setBusy(false);
            }
          }}
        />
        <Button label="Not now" kind="secondary" onPress={onBack} />
      </Page>
    );
  }

  const part = PARTS[i];
  const cur = log[i];
  const wait = Math.max(0, Math.ceil(pace(part.body) - (cur.seconds + now)));
  const canNext = cur.ticked && (wait === 0 || cur.listened);
  const read = () => {
    if (speaking) {
      void Speech.stop();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    Speech.speak([part.title, part.label, ...part.body].filter(Boolean).join('. '), {
      rate: 0.9,
      onDone: () => {
        setSpeaking(false);
        update({ listened: true });
      },
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  return (
    <Page title={part.title} onBack={i === 0 ? onBack : () => { leave(); setI(i - 1); }}>
      <Text style={s.muted}>Part {i + 1} of {PARTS.length}</Text>
      <Card>
        {part.label && <Text style={[s.muted, { fontStyle: 'italic', fontSize: 15 }]}>{part.label}</Text>}
        {part.body.map((t, k) => (
          <Text key={k} style={[s.body, { fontSize: 18, lineHeight: 27, color: colors.text }]}>{t}</Text>
        ))}
        <Button label={speaking ? '■ Stop reading' : '🔊 Read it to me'} onPress={read} />
        <View style={{ height: 6 }} />
        <Checkbox checked={cur.ticked} label="I read or listened to this part." onPress={() => update({ ticked: !cur.ticked })} />
      </Card>
      <Button
        label={!cur.ticked ? 'Tick the box to go on' : wait > 0 && !cur.listened ? `Next (in ${wait} s)` : 'Next'}
        disabled={!canNext}
        onPress={() => {
          leave();
          setI(i + 1);
        }}
      />
    </Page>
  );
}
