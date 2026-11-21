// Share photos and videos from your gallery. You opt in once, then pick what to
// share from Android's own photo picker (you see the grid and choose; "select
// all" there is your choice). Jax never reads your gallery on its own. Each
// picked item is uploaded, then the server takes the location out of the file (kept locked separately) and removes anything
// with a child, more than one person, nudity or a personal document before it
// can be used.
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { keepAndQueue } from '../media';
import { uploadMedia } from '../samples';
import { isOn } from '../prefs';
import { Button, Card, Page, colors, s } from '../ui';

const MAX_BYTES = 70 * 1024 * 1024; // the server rejects larger uploads
const allowedImage = (m?: string) => (m && /^image\/(jpeg|png|webp)$/.test(m) ? m : 'image/jpeg');
const allowedVideo = (m?: string) => (m && /^video\/(mp4|3gpp|quicktime)$/.test(m) ? m : 'video/mp4');

export function GalleryScreen({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  const pickAndShare = async () => {
    setMsg(null);
    if (!(await isOn('gallery'))) return Alert.alert('Turn on photo sharing first', 'Go back and turn on "Share photos & videos".');
    // On Android 13+ this is the system photo picker: it needs no permission and
    // shows only what the person picks. Request anyway for older devices.
    await ImagePicker.requestMediaLibraryPermissionsAsync();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: 0, // 0 = as many as they want
      quality: 1,
      exif: false,
    });
    if (result.canceled || !result.assets?.length) return;

    setBusy(true);
    let ok = 0, skipped = 0;
    try {
      for (const a of result.assets) {
        if (a.fileSize && a.fileSize > MAX_BYTES) { skipped++; continue; }
        const isVideo = a.type === 'video';
        await keepAndQueue(a.uri, isVideo ? 'gallery_video' : 'gallery_photo', Date.now(), isVideo ? allowedVideo(a.mimeType) : allowedImage(a.mimeType));
        ok++;
      }
      await uploadMedia().catch(() => {});
      setShared((n) => n + ok);
      setMsg(`Shared ${ok} item${ok === 1 ? '' : 's'}.${skipped ? ` ${skipped} were too large and skipped.` : ''} They are being sent and checked now.`);
    } catch (e) {
      setMsg(`Something went wrong after ${ok}: ${String((e as Error).message ?? e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Share photos & videos" onBack={onBack}>
      <Text style={s.body}>
        Pick the photos and videos you want to share. You choose each time, from your phone’s own picker, so nothing is shared until
        you select it and tap Add.
      </Text>
      <Card>
        <Button label={busy ? 'Sharing…' : shared ? 'Share more photos or videos' : 'Choose photos or videos to share'} onPress={pickAndShare} disabled={busy} />
        {msg && <Text style={{ color: colors.green, fontWeight: '600' }}>{msg}</Text>}
        {shared > 0 && <Text style={s.muted}>You’ve shared {shared} item{shared === 1 ? '' : 's'} this visit. Come back any time to share more.</Text>}
      </Card>
      <Text style={s.muted}>
        Before anything is used, Jax takes the location out of the file (it keeps where it was taken locked, and never sells location alone) and deletes any photo or video with a child, more than one person,
        nudity, or an ID or document in it. You can stop sharing any time by turning off photo sharing in Live view.
      </Text>
    </Page>
  );
}
