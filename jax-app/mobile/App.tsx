import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  hasUsageAccess,
  isUsageStatsAvailable,
  openUsageAccessSettings,
} from './modules/usage-stats';
import { API_URL } from './src/config';
import { grantConsent, withdrawConsent } from './src/consent';
import { collectEvents } from './src/collector';
import { syncEvents } from './src/sync';
import { collectSensors } from './src/sensors';
import { collectWearable } from './src/wearable';
import { syncSamples, uploadMedia } from './src/samples';
import {
  getConsent,
  getLastSync,
  getParticipant,
  resetDeviceId,
  getQueuedEvents,
  hasActiveConsent,
  idToWatermark,
} from './src/storage';
import { isBackgroundCollectionRegistered, registerBackgroundCollection } from './src/backgroundTask';
import type { ConsentRecord, Participant } from './src/types';
import { ErrorBoundary, ErrorScreen, useFatalError } from './src/ErrorScreen';
import * as Notifications from 'expo-notifications';
import { scheduleQuestionReminders, setupNotifications, type Screen } from './src/nudges';
import { LiveScreen } from './src/screens/LiveScreen';
import { QuestionScreen } from './src/screens/QuestionScreen';
import { ConsentScreen } from './src/screens/ConsentScreen';
import { StartScreen } from './src/screens/StartScreen';
import { HealthScreen } from './src/screens/HealthScreen';
import { SensitiveScreen } from './src/screens/SensitiveScreen';
import { SaleScreen } from './src/screens/SaleScreen';
import { RecordScreen } from './src/screens/RecordScreen';
import { CameraScreen } from './src/screens/CameraScreen';
import { SleepScreen } from './src/screens/SleepScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { AboutMeScreen } from './src/screens/AboutMeScreen';
import { WorkupScreen } from './src/screens/WorkupScreen';
import { ProofScreen } from './src/screens/ProofScreen';
import { ReferralScreen } from './src/screens/ReferralScreen';
import { claimSavedFriendCode, codeFromLink, saveFriendCode } from './src/referral';
import { FeedbackScreen } from './src/screens/FeedbackScreen';
import { GalleryScreen } from './src/screens/GalleryScreen';
import { allOn, onDataTypeChange } from './src/prefs';
import { fetchWorkup, syncSettings } from './src/study';
import { setCarEnabled } from './modules/usage-stats';
import * as Application from 'expo-application';
import { Linking } from 'react-native';
import { ensureOn } from './src/optin';
import { API_BASE } from './src/config';
import type { DataType } from './src/prefs';
import * as Updates from 'expo-updates';

// Silently download and restart when an OTA update is available.
// ON_LOAD in app.json handles the startup download; this hook:
//   - immediately applies any pending download (flips isUpdatePending → reloads)
//   - checks every 2 hours while the app is running
function useAutoUpdate() {
  const { isUpdatePending } = Updates.useUpdates();

  useEffect(() => {
    if (!isUpdatePending) return;
    Updates.reloadAsync().catch(() => {});
  }, [isUpdatePending]);

  useEffect(() => {
    if (!Updates.isEnabled) return;
    const check = async () => {
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) await Updates.fetchUpdateAsync();
      } catch {}
    };
    const id = setInterval(check, 2 * 60 * 60 * 1000);
    return () => clearInterval(id);
  }, []);
}

type Snapshot = {
  update: { build: number; url: string } | null;
  participant: Participant;
  consent: ConsentRecord | null;
  consentActive: boolean;
  usageAccess: boolean;
  backgroundRegistered: boolean;
  queued: number;
  lastSync: { at: number; ok: boolean; message: string } | null;
  done: Partial<Record<string, boolean>>;
};

async function loadSnapshot(): Promise<Snapshot> {
  const [participant, consent, consentActive, queue, lastSync, backgroundRegistered] =
    await Promise.all([
      getParticipant(),
      getConsent(),
      hasActiveConsent(),
      getQueuedEvents(),
      getLastSync(),
      isBackgroundCollectionRegistered(),
    ]);
  const workup = consentActive ? await fetchWorkup().catch(() => null) : null;
  const done: Partial<Record<string, boolean>> = {};
  for (const item of workup?.completion?.items ?? []) done[item.key] = item.done;
  return {
    update: await checkForUpdate(),
    participant,
    consent,
    consentActive,
    usageAccess: hasUsageAccess(),
    backgroundRegistered,
    queued: queue.length,
    lastSync,
    done,
  };
}

const fmt = (ms: number) => new Date(ms).toLocaleString();

// Asks the server for the newest app build; returns it if this phone is behind.
async function checkForUpdate(): Promise<{ build: number; url: string } | null> {
  try {
    // The download is an Android APK; iPhones update through TestFlight.
    if (!API_BASE || Platform.OS !== 'android') return null;
    const res = await fetch(`${API_BASE}/app-latest`);
    if (!res.ok) return null;
    const latest = (await res.json()) as { build: number; url: string };
    const mine = Number(Application.nativeBuildVersion);
    return Number.isFinite(mine) && latest.build > mine ? latest : null;
  } catch {
    return null;
  }
}

const SCREENS: Screen[] = ['home', 'live', 'question', 'sensitive', 'sale', 'record', 'camera', 'sleep', 'profile', 'gallery', 'consent', 'health', 'me', 'feedback', 'workup', 'proof', 'referral'];

// Every on/off change is sent to the server (logged with a date there), and the
// Car switch is passed to the native trip recorder.
onDataTypeChange((t, on) => {
  if (t === 'car') setCarEnabled(on);
  if (t === 'questions') void scheduleQuestionReminders().catch(() => {});
  void syncSettings({ [t]: on }).catch(() => {});
});
async function syncAllSettings() {
  const all = await allOn();
  setCarEnabled(all.car);
  await syncSettings(all).catch(() => {});
}

export default function App() {
  useAutoUpdate();
  const fatal = useFatalError();
  const [screen, setScreen] = useState<Screen>('home');

  // Pause / Stop / Open Jax come first whenever someone is taking part.
  useEffect(() => {
    void hasActiveConsent().then((on) => {
      if (on) setScreen((cur) => (cur === 'home' ? 'start' : cur));
    });
  }, []);

  // A friend's link (brantvalejax://ref/CODE): keep the code, and use it now if we've said yes.
  useEffect(() => {
    const take = async (url: string | null | undefined) => {
      const code = codeFromLink(url);
      if (!code) return;
      await saveFriendCode(code);
      if (await hasActiveConsent()) setScreen('referral');
    };
    void Linking.getInitialURL().then(take);
    const sub = Linking.addEventListener('url', (e) => void take(e.url));
    return () => sub.remove();
  }, []);

  // Tapping a Jax notification opens its screen (also when it launched the app).
  useEffect(() => {
    const open = (r: Notifications.NotificationResponse | null) => {
      const target = r?.notification.request.content.data?.screen as Screen | undefined;
      if (target && SCREENS.includes(target)) setScreen(target);
    };
    void Notifications.getLastNotificationResponseAsync().then(open);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);

  if (fatal) return <ErrorScreen error={fatal.error} where={fatal.where} />;
  const home = () => setScreen('home');
  return (
    <ErrorBoundary>
      {screen === 'live' && <LiveScreen onBack={home} onOpen={setScreen} />}
      {screen === 'record' && <RecordScreen onBack={home} />}
      {screen === 'camera' && <CameraScreen onBack={home} />}
      {screen === 'sleep' && <SleepScreen onBack={home} />}
      {screen === 'profile' && <ProfileScreen onBack={home} />}
      {screen === 'me' && <AboutMeScreen onBack={home} />}
      {screen === 'workup' && <WorkupScreen onBack={home} />}
      {screen === 'proof' && <ProofScreen onBack={home} />}
      {screen === 'feedback' && <FeedbackScreen onBack={home} />}
      {screen === 'gallery' && <GalleryScreen onBack={home} />}
      {screen === 'start' && <StartScreen onOpen={home} onInvite={() => setScreen('referral')} />}
      {screen === 'referral' && <ReferralScreen onBack={home} onPayInfo={() => setScreen('me')} />}
      {screen === 'health' && <HealthScreen onBack={home} />}
      {screen === 'question' && <QuestionScreen onDone={home} />}
      {screen === 'consent' && (
        <ConsentScreen
          onBack={home}
          onAgree={async (record) => {
            try {
              await grantConsent(record);
              await setupNotifications();
              await scheduleQuestionReminders().catch(() => {});
              await claimSavedFriendCode().catch(() => {});
              home();
            } catch (err) {
              Alert.alert('Error', String(err));
            }
          }}
        />
      )}
      {screen === 'sensitive' && <SensitiveScreen onBack={home} />}
      {screen === 'sale' && <SaleScreen onBack={home} />}
      {screen === 'home' && <Home onOpen={setScreen} />}
    </ErrorBoundary>
  );
}

function Home({ onOpen }: { onOpen: (s: Screen) => void }) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);

  const refresh = useCallback(async () => {
    try {
      setSnap(await loadSnapshot());
    } catch (err) {
      setLoadError(err);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        // Re-register if consent is active but the OS dropped the task (e.g. after reinstall).
        if (await hasActiveConsent()) {
          await registerBackgroundCollection();
          await setupNotifications();
          await syncAllSettings();
          await claimSavedFriendCode().catch(() => {});
          await scheduleQuestionReminders().catch(() => {});
        }
      } catch (err) {
        console.warn('[bvjax] background registration failed', err);
      }
      await refresh();
    })();
    // Usage access is granted in system Settings; re-check when the user returns.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      Alert.alert('Error', String(err));
    } finally {
      await refresh();
      setBusy(false);
    }
  };

  // The read-through agreement (its own screen): every part read or listened to.
  const onConsent = () => onOpen('consent');

  const onWithdraw = () =>
    Alert.alert('Withdraw consent?', 'Collection stops and unsent data on this phone is deleted.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Withdraw', style: 'destructive', onPress: () => run(async () => { const told = await withdrawConsent(); await scheduleQuestionReminders().catch(() => {}); if (!told) Alert.alert('Brantvale could not be told', 'Collection stopped on this device. Please also email hello@brantvale.com so our record shows you withdrew.'); }) },
    ]);

  const onCollectAndSync = () =>
    run(async () => {
      const c = await collectEvents();
      await collectSensors().catch(() => 0);
      await collectWearable().catch(() => 0);
      const s = await syncEvents();
      await syncSamples().catch(() => 0);
      await uploadMedia().catch(() => 0);
      const collectMsg = c.status === 'collected' ? `Collected ${c.added} new events.` : c.reason;
      Alert.alert('Collect & sync', `${collectMsg}\n${s.message}`);
    });

  if (loadError) return <ErrorScreen error={loadError} where="loading" />;

  if (!snap) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <StatusBar style="dark" />
      <Text style={styles.brand}>Brantvale Jax</Text>
      <Pressable style={[styles.card, { backgroundColor: '#1a7f37', borderColor: '#1a7f37' }]} onPress={() => onOpen(snap.consentActive ? 'referral' : 'consent')}>
        <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800' }}>Get $10 per friend</Text>
        <Text style={{ color: '#dcfce7', fontSize: 17 }}>
          {snap.consentActive ? 'Tap to share your link. Paid when data sells.' : 'Say yes to Jax, then share your link. Paid when data sells.'}
        </Text>
      </Pressable>
      {snap.update && (
        <Pressable style={[styles.card, { backgroundColor: '#fef3c7', borderColor: '#f59e0b' }]} onPress={() => Linking.openURL(snap.update!.url)}>
          <Text style={[styles.status, { color: '#92400e' }]}>A new version of Jax is ready</Text>
          <Text style={{ color: '#92400e' }}>Tap to download and install it over this one. Your ID and settings are kept.</Text>
        </Pressable>
      )}

      <View style={styles.card}>
        <Text style={styles.label}>Your device ID</Text>
        <Text selectable style={styles.name}>{snap.participant.id}</Text>
        <Text style={styles.label}>Your watermark</Text>
        <Text selectable style={[styles.name, { letterSpacing: 2 }]}>{idToWatermark(snap.participant.id)}</Text>
        <Text style={styles.muted}>
          This ID is unique to this phone. Give it to Brantvale so your data and payments are matched to you.
        </Text>
        <Pressable
          onPress={() =>
            Alert.alert(
              'Give this phone its own ID?',
              'Use this only if this phone shares an ID with another phone. This phone gets a new ID and starts its own record; the other phone keeps the old ID and its history. This cannot be undone.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'New ID for this phone',
                  style: 'destructive',
                  onPress: () =>
                    run(async () => {
                      const p = await resetDeviceId();
                      Alert.alert('New ID set', `This phone is now ${p.id}.`);
                    }),
                },
              ]
            )
          }
        >
          <Text style={[styles.muted, { color: '#1d4ed8', fontWeight: '600', marginTop: 4 }]}>This is a second phone — give it its own ID</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Consent</Text>
        <View style={styles.row}>
          <View style={[styles.dot, { backgroundColor: snap.consentActive ? '#1a7f37' : '#b42318' }]} />
          <Text style={styles.status}>{snap.consentActive ? 'Consent given' : 'Not consented'}</Text>
        </View>
        {snap.consent && (
          <Text style={styles.muted}>
            {snap.consent.granted ? 'Given' : 'Withdrawn'} {fmt(snap.consent.updatedAt)} · v
            {snap.consent.version}
          </Text>
        )}
        <Pressable
          style={[styles.button, snap.consentActive && styles.buttonSecondary]}
          onPress={snap.consentActive ? onWithdraw : onConsent}
          disabled={busy}
        >
          <Text style={[styles.buttonText, snap.consentActive && styles.buttonTextSecondary]}>
            {snap.consentActive ? 'Withdraw consent' : 'Review & give consent'}
          </Text>
        </Pressable>
      </View>

      {snap.consentActive && (
        <Pressable style={[styles.card, { backgroundColor: '#fff7ed', borderColor: '#d97706' }]} onPress={() => onOpen('start')}>
          <Text style={{ color: '#9a3412', fontSize: 20, fontWeight: '800' }}>⏸ Pause or Stop Jax</Text>
        </Pressable>
      )}

      {snap.consentActive && (
        <Pressable style={[styles.card, { backgroundColor: '#1d4ed8', borderColor: '#1d4ed8' }]} onPress={() => onOpen('question')}>
          <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Answer questions</Text>
          <Text style={{ color: '#dbeafe', fontSize: 16 }}>Tap to answer. Every answer adds to your payout. You can skip any question.</Text>
        </Pressable>
      )}

      {snap.consentActive && (
        <View style={styles.card}>
          <Text style={styles.label}>Collection</Text>
          {Platform.OS === 'android' && <Line k="Usage access" v={!isUsageStatsAvailable ? 'Unavailable in this build' : snap.usageAccess ? 'Granted' : 'Not granted'} />}
          <Line k="Background task" v={snap.backgroundRegistered ? Platform.OS === 'ios' ? 'On' : 'Scheduled (~15 min)' : Platform.OS === 'ios' ? 'Off' : 'Not scheduled'} />
          <Line k="Events waiting to send" v={String(snap.queued)} />
          <Line
            k="Last sync"
            v={snap.lastSync ? `${fmt(snap.lastSync.at)} · ${snap.lastSync.message}` : 'Never'}
          />
          {!API_URL && <Text style={styles.warn}>EXPO_PUBLIC_API_URL is not set, so sync is disabled.</Text>}

          {isUsageStatsAvailable && !snap.usageAccess && (
            <Pressable style={styles.button} onPress={openUsageAccessSettings}>
              <Text style={styles.buttonText}>Grant usage access</Text>
            </Pressable>
          )}
          <Pressable style={[styles.button, styles.buttonSecondary]} onPress={onCollectAndSync} disabled={busy}>
            <Text style={[styles.buttonText, styles.buttonTextSecondary]}>
              {busy ? 'Working…' : 'Collect & sync now'}
            </Text>
          </Pressable>
        </View>
      )}


      {snap.consentActive && (
        <View style={styles.card}>
          <Text style={styles.label}>Record</Text>
          <Text style={styles.muted}>Optional. Each one asks for your OK the first time.</Text>
          {(
            [
              ['microphone', 'record', 'Record sound'],
              ['camera', 'camera', 'Take a photo or video'],
              ['sleep_sounds', 'sleep', 'Sleep sounds (tonight)'],
              ['gallery', 'gallery', 'Share photos & videos'],
            ] as const
          ).map(([type, target, title]) => (
            <Pressable
              key={type}
              style={styles.navRow}
              onPress={async () => {
                if (await ensureOn(type as DataType)) onOpen(target);
              }}
            >
              <Text style={[styles.status, { flex: 1 }]}>{title}</Text>
              <Text style={styles.chev}>›</Text>
            </Pressable>
          ))}
        </View>
      )}

      {snap.consentActive && (
        <View style={styles.card}>
          <Text style={styles.label}>More</Text>
          {(
            [
              ['workup', 'Your data & value', "What you've put in, how complete you are, and an estimate", null],
              ['proof', 'Permission & chain of custody', 'Your yes, who touched your data, and proof to send a company', null],
              ['live', 'Live view & pause', 'See what Jax collects and turn things off', null],
              ['me', 'About me', 'How to reach and pay you. Kept private', 'aboutMe'],
              ['profile', 'Your profile', 'Optional questions. Each one raises your data value', 'questions'],
              ['health', 'My health / doctor visits', 'What the doctor said. Paid extra. Only with Health on', 'health'],
              ['question', 'Answer a question', 'Quick questions add to your payout', 'questions'],
              ['sensitive', 'Sensitive topics', 'Optional. Off unless you turn them on', null],
              ['sale', 'Buyer requests', 'Say Yes or No before your sensitive data is sold', null],
              ['feedback', 'Ideas & problems', 'Tell Shanon what to add or fix. He reads every one', null],
            ] as const
          ).map(([target, title, sub, doneKey]) => (
            <Pressable key={target} style={styles.navRow} onPress={() => onOpen(target)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.status}>{doneKey && snap.done[doneKey] ? `${title} ✅` : title}</Text>
                <Text style={styles.muted}>{sub}</Text>
              </View>
              <Text style={styles.chev}>›</Text>
            </Pressable>
          ))}
        </View>
      )}
      <Text style={[styles.muted, { textAlign: 'center' }]}>
        Jax {Application.nativeApplicationVersion} (build {Application.nativeBuildVersion})
      </Text>
    </ScrollView>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.line}>
      <Text style={styles.muted}>{k}</Text>
      <Text style={styles.value}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f7f9' },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: 20, paddingTop: 64, gap: 16 },
  brand: { fontSize: 28, fontWeight: '700', color: '#0f172a' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 8, borderWidth: 1, borderColor: '#e5e7eb' },
  label: { fontSize: 12, fontWeight: '600', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6 },
  name: { fontSize: 22, fontWeight: '600', color: '#0f172a' },
  status: { fontSize: 18, fontWeight: '600', color: '#0f172a' },
  muted: { color: '#64748b', fontSize: 14 },
  value: { color: '#0f172a', fontSize: 14, flexShrink: 1, textAlign: 'right' },
  warn: { color: '#b45309', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  button: { marginTop: 8, backgroundColor: '#1d4ed8', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  buttonSecondary: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1' },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  buttonTextSecondary: { color: '#0f172a' },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#e5e7eb' },
  chev: { fontSize: 28, color: '#94a3b8' },
});
