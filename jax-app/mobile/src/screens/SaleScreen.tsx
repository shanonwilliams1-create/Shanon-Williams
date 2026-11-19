// Ask before sale: who wants the data, what for, and the pay. Yes or No.
// Not answering by the deadline counts as No (the server closes it).
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import { answerSaleRequest, fetchSaleRequests, topicName, type SaleRequest } from '../study';
import { Button, Card, Page, colors, s } from '../ui';

export function SaleScreen({ onBack }: { onBack: () => void }) {
  const [requests, setRequests] = useState<SaleRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Record<string, 'yes' | 'no'>>({});

  const load = useCallback(async () => {
    try {
      setRequests(await fetchSaleRequests());
    } catch (e) {
      setError(String((e as Error).message ?? e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (id: string, answer: 'yes' | 'no') => {
    setBusy(true);
    try {
      await answerSaleRequest(id, answer);
      setDone((d) => ({ ...d, [id]: answer }));
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Buyer requests" onBack={onBack}>
      <Text style={s.muted}>
        A buyer wants to use your sensitive data. Nothing is shared unless you tap Yes. If you don’t answer by the deadline, it counts
        as No.
      </Text>
      {error && <Text style={{ color: colors.red }}>{error}</Text>}
      {!requests && !error && <ActivityIndicator />}
      {requests?.length === 0 && (
        <Card>
          <Text style={s.body}>No requests waiting right now.</Text>
        </Card>
      )}
      {requests?.map((r) => (
        <Card key={r.id}>
          <Text style={s.label}>{topicName(r.topic)}</Text>
          <Text style={s.h}>Who: {r.buyerType}</Text>
          <Text style={s.body}>What for: {r.purpose}</Text>
          <Text style={[s.h, { color: colors.green }]}>You get: ${(r.payCents / 100).toFixed(2)}</Text>
          {r.groupSize ? (
            <Text style={s.body}>
              This is group data from {r.groupSize} people who were together. Everyone in the group must say yes before it is sold. One no stops it.
            </Text>
          ) : null}
          <Text style={s.muted}>Answer by {new Date(r.expiresAt).toLocaleString()}. No answer counts as No.</Text>
          {done[r.id] ? (
            <Text style={[s.body, { fontWeight: '700', color: done[r.id] === 'yes' ? colors.green : colors.red }]}>
              You said {done[r.id] === 'yes' ? 'Yes' : 'No'}. Saved.
            </Text>
          ) : (
            <>
              <Button label="Yes, sell this data" onPress={() => decide(r.id, 'yes')} disabled={busy} />
              <Button label="No" kind="secondary" onPress={() => decide(r.id, 'no')} disabled={busy} />
            </>
          )}
        </Card>
      ))}
    </Page>
  );
}
