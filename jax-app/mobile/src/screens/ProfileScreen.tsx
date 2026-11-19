// Profile questionnaire. Every question is optional; skipping everything still
// collects data at base value. Shows an ESTIMATED data value now, and what each
// unanswered question would add.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, TextInput, View } from 'react-native';
import { answerQuestion, dollars, fetchProfile, fetchValue, type DataValue, type ProfileQuestion } from '../study';
import { Button, Card, Page, colors, s } from '../ui';

const SECTIONS: { id: ProfileQuestion['category']; title: string; note?: string }[] = [
  { id: 'lifestyle', title: 'Lifestyle' },
  { id: 'routine', title: 'Daily routine' },
  { id: 'health', title: 'Health habits', note: 'Shown because you turned on Health on the Sensitive Topics page.' },
];

export function ValueCard({ value }: { value: DataValue | null }) {
  if (!value) return null;
  return (
    <Card>
      <Text style={s.label}>Your data value (estimate)</Text>
      <Text style={[s.title, { color: colors.green }]}>About {dollars(value.monthlyNowCents)} a month</Text>
      {value.monthlyIfAllAnsweredCents > value.monthlyNowCents && (
        <Text style={s.body}>
          Could be about {dollars(value.monthlyIfAllAnsweredCents)} a month if you answer the open questions.
        </Text>
      )}
      <Text style={s.muted}>
        All amounts are estimates until real sale prices are in. They are not a promise of payment.
      </Text>
    </Card>
  );
}

function QuestionCard({ q, nowCents, addCents, onSaved }: { q: ProfileQuestion; nowCents: number; addCents?: number; onSaved: () => void }) {
  const [text, setText] = useState(typeof q.answer === 'string' && q.kind === 'text' ? q.answer : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (a: boolean | string) => {
    setBusy(true);
    setError(null);
    try {
      await answerQuestion(q.id, a);
      onSaved();
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };
  const answered = q.answer !== null && q.answer !== undefined;
  return (
    <Card>
      <Text style={s.h}>{q.prompt}</Text>
      {!answered && addCents ? (
        <Text style={[s.muted, { color: colors.green }]}>
          Your data is worth about {dollars(nowCents)} a month now. Answer this and it goes up (about +{dollars(addCents)}, estimate).
        </Text>
      ) : null}
      {answered && <Text style={[s.muted, { color: colors.green, fontWeight: '600' }]}>Your answer: {String(q.answer === true ? 'Yes' : q.answer === false ? 'No' : q.answer)}</Text>}
      {q.kind === 'true_false' && (
        <View style={[s.row, { gap: 8 }]}>
          <View style={{ flex: 1 }}><Button label="Yes" kind={q.answer === true ? 'primary' : 'secondary'} onPress={() => save(true)} disabled={busy} /></View>
          <View style={{ flex: 1 }}><Button label="No" kind={q.answer === false ? 'primary' : 'secondary'} onPress={() => save(false)} disabled={busy} /></View>
        </View>
      )}
      {q.kind === 'multiple_choice' &&
        (q.choices ?? []).map((c) => (
          <Button key={c} label={c} kind={q.answer === c ? 'primary' : 'secondary'} onPress={() => save(c)} disabled={busy} />
        ))}
      {q.kind === 'text' && (
        <>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Type your answer (optional)"
            multiline
            maxLength={2000}
            style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, minHeight: 80, fontSize: 16, textAlignVertical: 'top' }}
          />
          <Button label="Save" onPress={() => save(text)} disabled={busy || !text.trim()} />
        </>
      )}
      {error && <Text style={{ color: colors.red }}>{error}</Text>}
    </Card>
  );
}

export function ProfileScreen({ onBack }: { onBack: () => void }) {
  const [questions, setQuestions] = useState<ProfileQuestion[] | null>(null);
  const [value, setValue] = useState<DataValue | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [qs, v] = await Promise.all([fetchProfile(), fetchValue()]);
      setQuestions(qs);
      setValue(v);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Page title="Your profile" onBack={onBack}>
      <Text style={s.body}>
        Every question here is optional. If you skip them all, Jax still collects your data at its base value. Answering raises what
        your data is worth.
      </Text>
      <ValueCard value={value} />
      {error && <Text style={{ color: colors.red }}>Couldn’t load your profile: {error}</Text>}
      {!questions && !error && <ActivityIndicator />}
      {questions &&
        SECTIONS.map((sec) => {
          const qs = questions.filter((q) => q.category === sec.id);
          if (!qs.length) return null;
          return (
            <View key={sec.id} style={{ gap: 12 }}>
              <Text style={[s.label, { marginTop: 8 }]}>{sec.title}</Text>
              {sec.note && <Text style={s.muted}>{sec.note}</Text>}
              {qs.map((q) => (
                <QuestionCard key={q.id} q={q} nowCents={value?.monthlyNowCents ?? 0} addCents={value?.perQuestionCents[q.id]} onSaved={load} />
              ))}
            </View>
          );
        })}
      <Text style={s.muted}>Questions about religion, politics and sexual orientation are on the Sensitive Topics page, only if you turn them on.</Text>
    </Page>
  );
}

export { QuestionCard };
