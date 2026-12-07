import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '@/copy';
import { ocr } from '@/ocr';
import { useDraft } from '@/payment-draft';
import { colors } from '@/theme';
import { Button, Text } from '@/ui';

// Real card and US check proportions, so the guide frame matches what the technician holds.
const CARD_RATIO = 85.6 / 54;
const CHECK_RATIO = 6 / 2.75;

/** Full-screen camera: take a photo of the card or check and read it with the OCR service. */
export default function Scan() {
  const { kind } = useLocalSearchParams<{ kind: 'card' | 'check' }>();
  const isCard = kind !== 'check';
  const { update } = useDraft();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!permission) return <View style={styles.screen} />;

  if (!permission.granted) {
    return (
      <View style={[styles.screen, styles.permission]}>
        <Ionicons name="camera-outline" size={56} color="#fff" />
        <Text style={styles.light}>{copy.addPayment.cameraNeeded}</Text>
        {permission.canAskAgain ? (
          <Button title={copy.addPayment.allowCamera} onPress={requestPermission} />
        ) : (
          <Button title={copy.addPayment.openSettings} onPress={() => Linking.openSettings()} />
        )}
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.light}>{copy.common.cancel}</Text>
        </Pressable>
      </View>
    );
  }

  const capture = async () => {
    if (!camera.current || reading) return;
    setReading(true);
    setError(null);
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.7 });
      if (isCard) {
        const scannedCard = await ocr.recognizeCard(photo.uri);
        if (!scannedCard) throw new Error('unreadable');
        update({ scannedCard });
      } else {
        const check = await ocr.recognizeCheck(photo.uri);
        if (!check) throw new Error('unreadable');
        update({ check });
      }
      router.back();
    } catch {
      setError(copy.addPayment.unreadable);
      setReading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" onCameraReady={() => setReady(true)} />

      <View style={[styles.overlay, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.close}
          accessibilityLabel={copy.common.close}>
          <Ionicons name="close" size={30} color="#fff" />
        </Pressable>

        <View style={styles.middle}>
          <View style={[styles.frame, { aspectRatio: isCard ? CARD_RATIO : CHECK_RATIO }]} />
          <Text weight="medium" style={styles.light}>
            {isCard ? copy.addPayment.cardFrame : copy.addPayment.checkFrame}
          </Text>
          {error && <Text style={styles.error}>{error}</Text>}
        </View>

        <View style={styles.bottom}>
          {reading ? (
            <>
              <ActivityIndicator size="large" color={colors.yellow} />
              <Text style={styles.light}>{copy.addPayment.reading}</Text>
            </>
          ) : (
            <Pressable
              onPress={capture}
              disabled={!ready}
              style={[styles.shutter, !ready && styles.shutterDisabled]}
              accessibilityLabel={isCard ? copy.addPayment.scanCard : copy.addPayment.scanCheck}>
              <View style={styles.shutterInner} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  permission: { alignItems: 'center', justifyContent: 'center', gap: 20, padding: 32 },
  light: { color: '#fff', textAlign: 'center' },
  error: { color: '#fff', backgroundColor: colors.red, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'space-between', paddingHorizontal: 20 },
  close: { alignSelf: 'flex-start' },
  middle: { alignItems: 'center', gap: 14 },
  frame: { width: '100%', borderWidth: 3, borderColor: colors.yellow, borderRadius: 14 },
  bottom: { alignItems: 'center', gap: 10, minHeight: 80, justifyContent: 'center' },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.yellow },
  shutterDisabled: { opacity: 0.4 },
});
