// Sensitive Topics: separate from normal sign-up. Each topic is off until ticked.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text } from 'react-native';
import { TOPICS, deleteTopicAnswers, fetchProfile, fetchTopics, fetchValue, setTopic, type DataValue, type ProfileQuestion, type TopicId } from '../study';
import { QuestionCard } from './ProfileScreen';
import { Button, Card, Checkbox, Page, colors, s } from '../ui';

export function SensitiveScreen({ onBack }: { onBack: () => void }) {
  const [topics, setTopics] = useState<Record<TopicId, boolean> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<TopicId | null>(null);
  const [views, setViews] = useState<ProfileQuestion[]>([]);
  const [value, setValue] = useState<DataValue | null>(null);

  const load = useCallback(async () => {
    try {
      setTopics(await fetchTopics());
      const [qs, v] = await Promise.all([fetchProfile(), fetchValue()]);
      setViews(qs.filter((q) => q.category === 'views'));
      setValue(v);
      setError(null);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (t: TopicId, fn: () => Promise<unknown>) => {
    setBusy(t);
    try {
      await fn();
      await load();
    } catch (e) {
      Alert.alert('Something went wrong', String((e as Error).message ?? e));
    } finally {
      setBusy(null);
    }
  };

  const deleteAnswers = (t: TopicId, name: string) =>
    Alert.alert(`Delete your ${name.toLowerCase()} answers?`, 'This permanently deletes every answer you gave on this topic.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          run(t, async () => {
            const n = await deleteTopicAnswers(t);
            Alert.alert('Deleted', `${n} answer${n === 1 ? '' : 's'} deleted.`);
          }),
      },
    ]);

  const toggle = (t: TopicId, name: string, on: boolean) => {
    if (on) return run(t, () => setTopic(t, true));
    Alert.alert(`Turn off ${name.toLowerCase()}?`, 'You will stop getting questions on this topic. Do you also want to delete the answers you already gave?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Turn off, keep answers', onPress: () => run(t, () => setTopic(t, false)) },
      {
        text: 'Turn off and delete',
        style: 'destructive',
        onPress: () =>
          run(t, async () => {
            await setTopic(t, false);
            await deleteTopicAnswers(t);
          }),
      },
    ]);
  };

  return (
    <Page title="Sensitive topics" onBack={onBack}>
      <Text style={s.notice}>NOTICE: We may sell your sensitive personal data.</Text>
      <Text style={s.body}>
        These topics are separate from your normal sign-up. Each one is off unless you tick it. You only get questions on topics you
        turn on. Before any buyer gets your sensitive data, Jax asks you first, and you can say No.
      </Text>
      <Text style={s.muted}>You can turn any topic off, and delete your answers on it, at any time.</Text>

      {error && (
        <Card>
          <Text style={{ color: colors.red }}>Couldn’t load your topics: {error}</Text>
          <Button label="Try again" kind="secondary" onPress={load} />
        </Card>
      )}
      {!topics && !error && <ActivityIndicator />}
      {topics &&
        TOPICS.map((t) => (
          <Card key={t.id}>
            <Text style={s.h}>{t.name}</Text>
            <Text style={s.muted}>{t.explain}</Text>
            <Checkbox
              checked={topics[t.id]}
              disabled={busy !== null}
              label={topics[t.id] ? 'On: I agree to questions on this topic' : 'Tick to agree to questions on this topic'}
              onPress={() => toggle(t.id, t.name, !topics[t.id])}
            />
            {topics[t.id] &&
              views
                .filter((q) => q.topic === t.id)
                .map((q) => (
                  <QuestionCard key={q.id} q={q} nowCents={value?.monthlyNowCents ?? 0} addCents={value?.perQuestionCents[q.id]} onSaved={load} />
                ))}
            <Button label="Delete my answers on this topic" kind="danger" disabled={busy !== null} onPress={() => deleteAnswers(t.id, t.name)} />
          </Card>
        ))}
    </Page>
  );
}
