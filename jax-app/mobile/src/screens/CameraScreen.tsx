// Camera: photos and short videos the person takes inside Jax.
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { keepAndQueue } from '../media';
import { isOn } from '../prefs';
import { Button, Card, Page, colors, s } from '../ui';

export function CameraScreen({ onBack }: { onBack: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);

  const capture = async (kind: 'photo' | 'video') => {
    setMsg(null);
    if (!(await isOn('camera'))) return Alert.alert('Camera is off', 'Turn on Camera in the Live view first.');
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return Alert.alert('Camera access needed', 'Allow camera access for Brantvale Jax in your phone settings.');
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: kind === 'photo' ? ['images'] : ['videos'],
      quality: 0.7,
      videoMaxDuration: 30,
      exif: false, // no GPS or camera details in the file
    });
    if (result.canceled || !result.assets[0]) return;
    await keepAndQueue(result.assets[0].uri, kind);
    setMsg(`${kind === 'photo' ? 'Photo' : 'Video'} saved and sending now. If you have no signal, it sends later by itself.`);
  };

  return (
    <Page title="Photo or video" onBack={onBack}>
      <Card>
        <Button label="Take a photo" onPress={() => capture('photo')} />
        <Button label="Record a video (up to 30 seconds)" kind="secondary" onPress={() => capture('video')} />
        {msg && <Text style={{ color: colors.green, fontWeight: '600' }}>{msg}</Text>}
      </Card>
      <Text style={s.muted}>
        Jax only uses the camera when you tap a button here. Before anything is used, AI removes any photo or video with a child in
        it.
      </Text>
    </Page>
  );
}
