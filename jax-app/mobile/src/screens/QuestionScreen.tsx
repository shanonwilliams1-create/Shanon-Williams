// A pop-up question: true/false, multiple choice or a written answer, always
// with Skip. Under every tick-box question there is a write-in box: the person
// can add their own words (worth more), or answer with words only.
// Questions from the observer agents come first and show what Jax noticed.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, TextInput } from 'react-native';
import { answerQuestion, fetchQuestions, skipQuestion, type Question } from '../study';
import { isDriving } from '../../modules/usage-stats';
import { Button, Card, Page, colors, s } from '../ui';

const box = { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, minHeight: 100, fontSize: 16, textAlignVertical: 'top' as const };

export function QuestionScreen({ onDone }: { onDone: () => void }) {
  const [q, setQ] = useState<Question | null | undefined>(undefined);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<boolean | string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [thanks, setThanks] = useState<string | null>(null);

  const [answered, setAnswered] = useState(0);
  // Load the next question. After each answer the next one comes up right away;
  // "Done" goes back home whenever the person wants to stop.
  const load = () => {
    setQ(undefined);
    setText('');
    setPicked(null);
    setThanks(null);
    setError(null);
    if (isDriving()) {
      setError('Questions are paused while you are driving.');
      setQ(null);
      return;
    }
    fetchQuestions()
      .then((qs) => setQ(qs[0] ?? null))
      .catch((e) => {
        setError(String(e.message ?? e));
        setQ(null);
      });
  };
  useEffect(load, []);

  const send = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    try {
      await fn();
      setThanks(msg);
      setAnswered((n) => n + 1);
      setTimeout(load, 900);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };
  const submit = () => {
    if (!q) return;
    if (q.kind === 'text') return send(() => answerQuestion(q.id, text), 'Thanks! Your answer was saved.');
    return send(() => answerQuestion(q.id, picked, text), text.trim() ? 'Thanks! Your words were saved too.' : 'Thanks! Your answer was saved.');
  };
  const skip = () => (q ? send(() => skipQuestion(q.id), 'Skipped.') : onDone());
  const choices: [string, boolean | string][] =
    q?.kind === 'true_false' ? [['Yes', true], ['No', false]] : q?.kind === 'multiple_choice' ? (q.choices ?? []).map((c) => [c, c]) : [];
  const canSend = q?.kind === 'text' ? !!text.trim() : picked !== null || !!text.trim();

  return (
    <Page title={q?.category === 'ai' ? 'Jax has a question' : 'Quick question'} onBack={onDone}>
      {q === undefined && <ActivityIndicator />}
      {q === null && (
        <Card>
          <Text style={s.body}>{error ? error : 'No questions right now. Thanks!'}</Text>
          <Button label="Close" kind="secondary" onPress={onDone} />
        </Card>
      )}
      {q && (
        <Card>
          {q.forName && <Text style={[s.body, { color: colors.red, fontWeight: '700' }]}>For {q.forName}</Text>}
          {q.about && <Text style={s.muted}>{q.about}</Text>}
          <Text style={[s.h, { fontSize: 20, lineHeight: 28 }]}>{q.prompt}</Text>
          {thanks ? (
            <Text style={[s.body, { color: colors.green, fontWeight: '600' }]}>{thanks}</Text>
          ) : (
            <>
              {choices.map(([label, value]) => (
                <Button key={label} label={picked === value ? `✓ ${label}` : label} kind={picked === value ? 'primary' : 'secondary'} onPress={() => setPicked(value)} disabled={busy} />
              ))}
              {q.kind !== 'text' && <Text style={[s.body, { fontWeight: '600' }]}>Add your own words (optional). Written answers earn more.</Text>}
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={q.kind === 'text' ? 'Type your answer' : 'Tell us more…'}
                multiline
                maxLength={5000}
                style={box}
              />
              <Button label="Send" onPress={submit} disabled={busy || !canSend} />
              <Button label="Skip" kind="secondary" onPress={skip} disabled={busy} />
              <Button label={answered ? `Done for now (${answered} answered)` : 'Done for now'} kind="secondary" onPress={onDone} disabled={busy} />
              {error && <Text style={{ color: colors.red }}>{error}</Text>}
              <Text style={s.muted}>
                {q.kind === 'text'
                  ? 'A written answer counts 20 times a normal data point.'
                  : 'A tick counts 5 times a normal data point. Your own words add 20 more.'}
              </Text>
            </>
          )}
        </Card>
      )}
    </Page>
  );
}
