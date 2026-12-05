// Microphone: a sound recording the person starts and stops (up to 10 minutes).
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { VOICE_RECORDING, keepAndQueue } from '../media';
import { uploadMedia } from '../samples';
import { isOn } from '../prefs';
import { Button, Card, Page, colors, s } from '../ui';

const MAX_MS = 10 * 60 * 1000;
const mmss = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

export function RecordScreen({ onBack }: { onBack: () => void }) {
  const recorder = useAudioRecorder(VOICE_RECORDING);
  const state = useAudioRecorderState(recorder, 500);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    (async () => {
      setAllowed((await isOn('microphone')) && (await requestRecordingPermissionsAsync()).granted);
    })();
  }, []);

  const stop = async () => {
    await recorder.stop();
    if (recorder.uri) {
      await keepAndQueue(recorder.uri, 'microphone', startedAt.current);
      setMsg('Sending…');
      try {
        await uploadMedia();
        setMsg('Sent ✓ The AI filter will check it.');
      } catch {
        setMsg('Saved. Could not send right now — it will retry when you have signal.');
      }
    }
  };
  useEffect(() => {
    if (state.isRecording && state.durationMillis >= MAX_MS) void stop();
  }, [state.isRecording, state.durationMillis]);

  const start = async () => {
    setMsg(null);
    await setAudioModeAsync({ allowsRecording: true });
    await recorder.prepareToRecordAsync();
    startedAt.current = Date.now();
    recorder.record();
  };

  return (
    <Page title="Record sound" onBack={onBack}>
      {allowed === false && (
        <Card>
          <Text style={s.body}>Turn on Microphone in the Live view first, and allow microphone access.</Text>
        </Card>
      )}
      {allowed && (
        <Card>
          <Text style={[s.title, { textAlign: 'center' }]}>{mmss(state.durationMillis)}</Text>
          <Text style={[s.muted, { textAlign: 'center' }]}>Up to 10 minutes per recording</Text>
          {state.isRecording ? (
            <Button label="Stop and save" kind="danger" onPress={stop} />
          ) : (
            <Button label="Start recording" onPress={start} />
          )}
          {msg && <Text style={{ color: colors.green, fontWeight: '600' }}>{msg}</Text>}
        </Card>
      )}
      <Text style={s.muted}>
        Only record where the people around you have agreed. Before anything is used, AI removes children and other people’s voices.
      </Text>
    </Page>
  );
}
