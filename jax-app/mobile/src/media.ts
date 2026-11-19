// Shared helpers for recordings, photos and videos: keep the file somewhere the
// system won't clear, then queue it for upload.
import { Directory, File, Paths } from 'expo-file-system';
import { RecordingPresets, type RecordingOptions } from 'expo-audio';
import { queueMedia, uploadMedia, type MediaKind } from './samples';

// Speech-quality audio: mono, 16 kHz, 32 kbps AAC, about 14 MB per hour.
export const VOICE_RECORDING: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  extension: '.m4a',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  isMeteringEnabled: true,
  android: { extension: '.m4a', outputFormat: 'mpeg4', audioEncoder: 'aac' },
};

const MIME: Record<MediaKind, string> = {
  microphone: 'audio/mp4',
  sleep_sounds: 'audio/mp4',
  photo: 'image/jpeg',
  video: 'video/mp4',
  gallery_photo: 'image/jpeg',
  gallery_video: 'video/mp4',
};

export async function keepAndQueue(uri: string, kind: MediaKind, recordedAt = Date.now(), mime?: string): Promise<void> {
  const dir = new Directory(Paths.document, 'jax-media');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const src = new File(uri);
  const ext = uri.split('.').pop()?.split('?')[0] ?? 'bin';
  const id = `${kind}-${recordedAt}-${Math.random().toString(36).slice(2, 8)}`;
  const dest = new File(dir, `${id}.${ext}`);
  src.move(dest);
  await queueMedia({ id, kind, uri: dest.uri, mime: mime ?? MIME[kind], recordedAt });
  // Send it now; if there's no signal it stays queued and goes with the next sync.
  void uploadMedia().catch(() => {});
}

export function deleteFile(uri: string | null | undefined) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {}
}
