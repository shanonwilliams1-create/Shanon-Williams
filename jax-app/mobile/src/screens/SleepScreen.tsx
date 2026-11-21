// Sleep sounds: records through the night in 5-minute pieces and keeps only
// the pieces with sound in them (talking, snoring, night terrors). Quiet
// pieces are deleted on the phone and never sent. Keeps recording with the
// screen off (Android shows a "recording" notification while it runs).
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { VOICE_RECORDING, deleteFile, keepAndQueue } from '../media';
import { isHeld, isOn } from '../prefs';
import { Button, Card, Page, colors, s } from '../ui';

const CHUNK_MS = 5 * 60 * 1000;
// Peak loudness (dBFS) a piece must reach to be kept. A quiet bedroom sits
// around -50 to -60; talking or snoring near the phone is well above -35.
const KEEP_ABOVE_DB = -35;

export function SleepScreen({ onBack }: { onBack: () => void }) {
  const peak = useRef(-160);
  const recorder = useAudioRecorder(VOICE_RECORDING);
  // Track the loudest moment of the current piece.
  useEffect(() => {
    const t = setInterval(() => {
      const m = recorder.getStatus().metering;
      if (typeof m === 'number' && m > peak.current) peak.current = m;
    }, 500);
    return () => clearInterval(t);
  }, [recorder]);
  const [running, setRunning] = useState(false);
  const [kept, setKept] = useState(0);
  const [dropped, setDropped] = useState(0);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runningRef = useRef(false);
  const chunkStart = useRef(0);

  useEffect(() => {
    (async () => setAllowed((await isOn('sleep_sounds')) && (await requestRecordingPermissionsAsync()).granted))();
    return () => {
      runningRef.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const startChunk = async () => {
    peak.current = -160;
    chunkStart.current = Date.now();
    await recorder.prepareToRecordAsync();
    recorder.record();
    timer.current = setTimeout(() => void endChunk(true), CHUNK_MS);
  };

  const endChunk = async (continueAfter: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    await recorder.stop();
    const loud = peak.current >= KEEP_ABOVE_DB;
    if (recorder.uri) {
      if (loud) {
        await keepAndQueue(recorder.uri, 'sleep_sounds', chunkStart.current);
        setKept((n) => n + 1);
      } else {
        deleteFile(recorder.uri);
        setDropped((n) => n + 1);
      }
    }
    if (continueAfter && runningRef.current && (await isOn('sleep_sounds')) && !(await isHeld())) await startChunk();
    else stopAll();
  };

  const start = async () => {
    await setAudioModeAsync({ allowsRecording: true, allowsBackgroundRecording: true, shouldPlayInBackground: true });
    runningRef.current = true;
    setRunning(true);
    setKept(0);
    setDropped(0);
    await startChunk();
  };
  const stopAll = () => {
    runningRef.current = false;
    setRunning(false);
  };
  const stop = async () => {
    runningRef.current = false;
    await endChunk(false);
  };
  // Back always works. If a recording is running, finish the current piece
  // cleanly first so nothing is lost, then leave.
  const leave = () => {
    if (runningRef.current) void stop().finally(onBack);
    else onBack();
  };

  return (
    <Page title="Sleep sounds" onBack={leave}>
      {allowed === false && (
        <Card>
          <Text style={s.body}>Turn on Sleep sounds in the Live view first, and allow microphone access.</Text>
        </Card>
      )}
      {allowed && (
        <Card>
          <Text style={s.body}>
            Put your phone near your bed, plugged in, and tap Start. You can turn the screen off. Tap Stop when you wake up.
          </Text>
          {running ? (
            <>
              <Text style={[s.h, { color: colors.green }]}>Recording through the night…</Text>
              <Text style={s.muted}>
                {kept} piece{kept === 1 ? '' : 's'} with sound kept · {dropped} quiet piece{dropped === 1 ? '' : 's'} deleted
              </Text>
              <Button label="Stop" kind="danger" onPress={stop} />
            </>
          ) : (
            <Button label="Start sleep sounds" onPress={start} />
          )}
        </Card>
      )}
      <Text style={s.muted}>
        Only turn this on where everyone in the room has agreed. Quiet stretches are deleted on your phone. Before anything is used, AI
        removes other people’s voices and any child’s voice.
      </Text>
    </Page>
  );
}
