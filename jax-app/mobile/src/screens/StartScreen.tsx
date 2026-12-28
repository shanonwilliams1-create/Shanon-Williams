// The first thing you see when you open Jax: Pause, Stop, or go into the app.
// While paused or stopped, nothing is collected (see holds in prefs.ts).
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { currentHold, endHold, startHold, type Hold } from '../prefs';
import { colors } from '../ui';

const HOUR = 60 * 60 * 1000;
const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

function Big({ label, sub, color, onPress }: { label: string; sub?: string; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ backgroundColor: color, borderRadius: 18, paddingVertical: 26, paddingHorizontal: 18, opacity: pressed ? 0.85 : 1 })}>
      <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800', textAlign: 'center' }}>{label}</Text>
      {sub && <Text style={{ color: '#f1f5f9', fontSize: 16, textAlign: 'center', marginTop: 4 }}>{sub}</Text>}
    </Pressable>
  );
}

export function StartScreen({ onOpen, onInvite }: { onOpen: () => void; onInvite: () => void }) {
  const [hold, setHold] = useState<Hold | null | undefined>(undefined);
  const refresh = () => void currentHold().then(setHold);
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 30 * 1000);
    return () => clearInterval(t);
  }, []);

  const pause = () =>
    Alert.alert('Pause Jax', 'For how long? Nothing is recorded while paused. It starts again by itself.', [
      { text: 'Cancel', style: 'cancel' },
      { text: '1 hour', onPress: () => void startHold(HOUR).then(refresh) },
      { text: '3 hours (company)', onPress: () => void startHold(3 * HOUR).then(refresh) },
    ]);
  const stop = () =>
    Alert.alert('Stop Jax?', 'Nothing is recorded until you tap Resume. Your answers and earnings stay.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stop', style: 'destructive', onPress: () => void startHold(null).then(refresh) },
    ]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 22, paddingTop: 70, paddingBottom: 40, gap: 18 }}>
      <StatusBar style="dark" />
      <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text, textAlign: 'center' }}>Brantvale Jax</Text>
      {hold === undefined ? null : hold ? (
        <>
          <View style={{ backgroundColor: colors.warnBg, borderRadius: 14, padding: 16 }}>
            <Text style={{ color: colors.warnText, fontSize: 20, fontWeight: '700', textAlign: 'center' }}>
              {hold.to === null ? 'Jax is stopped' : `Jax is paused until ${time(hold.to)}`}
            </Text>
            <Text style={{ color: colors.warnText, fontSize: 15, textAlign: 'center', marginTop: 4 }}>Nothing is being recorded.</Text>
          </View>
          <Big label="Resume now" color={colors.green} onPress={() => void endHold().then(refresh)} />
        </>
      ) : (
        <>
          <Big label="Pause" sub="1 hour, or 3 hours for company" color="#d97706" onPress={pause} />
          <Big label="Stop" sub="Until you turn it back on" color={colors.red} onPress={stop} />
        </>
      )}
      <Big label="Open Jax" sub="Questions, family, health, settings" color={colors.blue} onPress={onOpen} />
      <Big label="Get $10 per friend" sub="Share your link. Paid when data sells." color={colors.green} onPress={onInvite} />
    </ScrollView>
  );
}
