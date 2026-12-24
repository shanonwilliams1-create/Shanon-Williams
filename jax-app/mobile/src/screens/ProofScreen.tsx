// "Do you really have a yes?" — this phone's or tablet's permission notice,
// consent record and chain of custody, with a proof code a company can check.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Share, Text } from 'react-native';
import { fetchProof, type Proof } from '../study';
import { Card, Page, colors, s } from '../ui';

const when = (d: string | null) => (d ? new Date(d).toLocaleString() : 'not recorded');

function List({ title, lines }: { title: string; lines: string[] }) {
  return (
    <Card>
      <Text style={[s.body, { fontWeight: '700', marginBottom: 6 }]}>{title}</Text>
      {lines.length ? lines.map((l, i) => <Text key={i} style={[s.body, { paddingVertical: 2 }]}>{l}</Text>) : <Text style={s.muted}>Nothing yet.</Text>}
    </Card>
  );
}

export function ProofScreen({ onBack }: { onBack: () => void }) {
  const [p, setP] = useState<Proof | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchProof().then(setP).catch((e) => setError(String((e as Error).message ?? e)));
  }, []);

  if (error) return <Page title="Permission" onBack={onBack}><Card><Text style={{ color: colors.red }}>{error}</Text></Card></Page>;
  if (!p) return <Page title="Permission" onBack={onBack}><ActivityIndicator /></Page>;

  const c = p.consent;
  const send = (m: Proof['messages'][number]) => Share.share({ title: m.subject, message: m.body }, { subject: m.subject }).catch(() => {});

  return (
    <Page title="Permission" onBack={onBack}>
      <Card>
        {p.allowed ? (
          <>
            <Text style={[s.body, { fontWeight: '700' }]}>{p.notice}</Text>
            {p.messages.map((m) => (
              <Pressable key={m.title} onPress={() => send(m)} style={{ backgroundColor: '#1d4ed8', borderRadius: 10, padding: 14, marginTop: 12 }}>
                <Text style={{ color: '#fff', fontWeight: '700', textAlign: 'center', fontSize: 16 }}>Send: {m.title}</Text>
              </Pressable>
            ))}
          </>
        ) : (
          <Text style={[s.body, { color: colors.red }]}>No yes is on file for this device. Brantvale cannot show permission. Give consent again, or contact Brantvale.</Text>
        )}
      </Card>
      {c ? (
        <>
          <List title="The consent" lines={[`Agreed: ${when(c.agreedAt)}`, `Saved by Brantvale: ${when(c.receivedAt)}`, `Agreement version: ${c.version}`,
            ...(c.withdrawnAt ? [`Withdrawn: ${when(c.withdrawnAt)}`] : [])]} />
          <List title="Each part that was read" lines={c.parts.map((x) => `${x.title} — ${x.listened ? 'read out loud' : `${x.seconds} seconds`}`)} />
        </>
      ) : null}
      <List title="What Brantvale holds from this device" lines={p.received.map((r) => `${r.what}: ${r.count}`)} />
      <List title="Chain of custody: who touched it" lines={p.log.map((x) => `${when(x.at)} — ${x.who} — ${x.did} ${x.what} (${x.records})`)} />
      <Text style={s.muted}>This is our proof. It cannot stop or talk to another company by itself. Send it to them.</Text>
    </Page>
  );
}
