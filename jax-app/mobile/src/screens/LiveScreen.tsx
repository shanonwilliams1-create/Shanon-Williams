// Live view: what Jax is collecting right now, with an on/off switch per data
// type. Optional types are off until turned on here, one by one, on this device.
import { useCallback, useEffect, useState } from 'react';
import { Platform, Switch, Text, View } from 'react-native';
import type { Screen } from '../nudges';
import { DATA_TYPES, getPaused, getRecent, getRemindersOn, isOn, setOn, setRemindersOn, type DataType, type RecentEvent } from '../prefs';
import { pendingCounts } from '../samples';
import { CONSENT, enableWithConsent } from '../optin';
import { Button, Card, Page, colors, s } from '../ui';

const EVENT_WORDS: Record<string, string> = {
  APP_FOREGROUND: 'Opened',
  APP_BACKGROUND: 'Left',
  SCREEN_ON: 'Screen on',
  SCREEN_OFF: 'Screen off',
  KEYGUARD_SHOWN: 'Locked',
  KEYGUARD_HIDDEN: 'Unlocked',
};
const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });


export function LiveScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (s: Screen) => void }) {
  const [on, setOnState] = useState<Partial<Record<DataType, boolean>>>({});
  const [pausedAt, setPausedAt] = useState<Partial<Record<DataType, number>>>({});
  const [recent, setRecent] = useState<RecentEvent[]>([]);
  const [reminders, setReminders] = useState(true);
  const [pending, setPending] = useState({ samples: 0, media: 0 });

  const load = useCallback(async () => {
    const entries = await Promise.all(DATA_TYPES.map(async (d) => [d.type, await isOn(d.type)] as const));
    setOnState(Object.fromEntries(entries));
    setPausedAt(await getPaused());
    setRecent(await getRecent());
    setReminders(await getRemindersOn());
    setPending(await pendingCounts());
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (t: DataType, value: boolean) => {
    if (value && CONSENT[t]) await enableWithConsent(t);
    else await setOn(t, value);
    await load();
  };

  const action: Partial<Record<DataType, [string, Screen]>> = {
    microphone: ['Record sound', 'record'],
    camera: ['Take a photo or video', 'camera'],
    sleep_sounds: ['Start sleep sounds', 'sleep'],
  };

  return (
    <Page title="Live view" onBack={onBack}>
      <Text style={s.muted}>Turn any of these off at any time. Turned-off data is not collected, even later.</Text>

      <Card>
        <Text style={s.label}>What Jax collects on this device</Text>
        {DATA_TYPES.map((d) => (
          <View key={d.type} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 2 }}>
            <View style={s.row}>
              <Text style={s.h}>{d.name}</Text>
              <Switch value={!!on[d.type]} onValueChange={(v) => void toggle(d.type, v)} />
            </View>
            <Text style={s.muted}>{d.desc}</Text>
            <Text style={[s.muted, { fontWeight: '600', color: on[d.type] ? colors.green : pausedAt[d.type] ? colors.red : colors.muted }]}>
              {on[d.type]
                ? 'On'
                : pausedAt[d.type]
                  ? `Paused since ${new Date(pausedAt[d.type]!).toLocaleString()}`
                  : 'Off. Turn on to opt in'}
            </Text>
            {on[d.type] && action[d.type] && (
              <Button label={action[d.type]![0]} kind="secondary" onPress={() => onOpen(action[d.type]![1])} />
            )}
          </View>
        ))}
      </Card>

      <Card>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.h}>Reminders</Text>
            <Text style={s.muted}>If something stays paused for a day, Jax reminds you to turn it back on.</Text>
          </View>
          <Switch
            value={reminders}
            onValueChange={async (v) => {
              await setRemindersOn(v);
              setReminders(v);
            }}
          />
        </View>
      </Card>

      <Card>
        <Text style={s.label}>Waiting to send</Text>
        <Text style={s.body}>
          {pending.samples} {Platform.OS === 'ios' ? 'sensor' : 'sensor/wearable'} reading{pending.samples === 1 ? '' : 's'} · {pending.media} recording
          {pending.media === 1 ? '' : 's'}/photo{pending.media === 1 ? '' : 's'}
        </Text>
      </Card>

      {Platform.OS !== 'ios' && <Card>
        <Text style={s.label}>Recently collected</Text>
        {recent.length === 0 ? (
          <Text style={s.muted}>Nothing yet. Tap Collect & sync now on the home screen.</Text>
        ) : (
          recent.slice(0, 25).map((e, i) => (
            <Text key={i} style={s.body}>
              {time(e.timestamp)} · {EVENT_WORDS[e.type] ?? e.type}
              {e.packageName ? ` ${e.packageName}` : ''}
            </Text>
          ))
        )}
      </Card>}
    </Page>
  );
}
