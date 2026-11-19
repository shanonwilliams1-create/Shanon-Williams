// A pop-up question. True/false, multiple choice or a written answer, always with Skip.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, TextInput } from 'react-native';
import { answerQuestion, fetchQuestions, skipQuestion, type Question } from '../study';
import { isDriving } from '../../modules/usage-stats';
import { Button, Card, Page, colors, s } from '../ui';

export function QuestionScreen({ onDone }: { onDone: () => void }) {
  const [q, setQ] = useState<Question | null | undefined>(undefined);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [thanks, setThanks] = useState<string | null>(null);

  useEffect(() => {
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
  }, []);

  const send = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    try {
      await fn();
      setThanks(msg);
      setTimeout(onDone, 1200);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };
  const answer = (a: boolean | string) => q && send(() => answerQuestion(q.id, a), 'Thanks! Your answer was saved.');
  const skip = () => (q ? send(() => skipQuestion(q.id), 'Skipped.') : onDone());

  return (
    <Page title="Quick question" onBack={onDone}>
      {q === undefined && <ActivityIndicator />}
      {q === null && (
        <Card>
          <Text style={s.body}>{error ? error : 'No questions right now. Thanks!'}</Text>
          <Button label="Close" kind="secondary" onPress={onDone} />
        </Card>
      )}
      {q && (
        <Card>
          <Text style={[s.h, { fontSize: 20, lineHeight: 28 }]}>{q.prompt}</Text>
          {thanks ? (
            <Text style={[s.body, { color: colors.green, fontWeight: '600' }]}>{thanks}</Text>
          ) : (
            <>
              {q.kind === 'true_false' && (
                <>
                  <Button label="Yes" onPress={() => answer(true)} disabled={busy} />
                  <Button label="No" onPress={() => answer(false)} disabled={busy} />
                </>
              )}
              {q.kind === 'multiple_choice' &&
                (q.choices ?? []).map((c) => <Button key={c} label={c} kind="secondary" onPress={() => answer(c)} disabled={busy} />)}
              {q.kind === 'text' && (
                <>
                  <TextInput
                    value={text}
                    onChangeText={setText}
                    placeholder="Type your answer"
                    multiline
                    maxLength={2000}
                    style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, minHeight: 100, fontSize: 16, textAlignVertical: 'top' }}
                  />
                  <Button label="Send" onPress={() => answer(text)} disabled={busy || !text.trim()} />
                </>
              )}
              <Button label="Skip" kind="secondary" onPress={skip} disabled={busy} />
              {error && <Text style={{ color: colors.red }}>{error}</Text>}
              <Text style={s.muted}>
                {q.kind === 'text' ? 'A written answer counts 20 times a normal data point.' : 'This answer counts 5 times a normal data point.'}
              </Text>
            </>
          )}
        </Card>
      )}
    </Page>
  );
}
