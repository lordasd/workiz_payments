import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { copy } from '@/copy';
import { colors } from '@/theme';
import { Text } from '@/ui';

// Placeholder: the Add Payment flow (card or check) comes in the next PR.
export default function AddPayment() {
  return (
    <View style={styles.screen}>
      <Ionicons name="card-outline" size={48} color={colors.muted} />
      <Text weight="semibold" style={{ fontSize: 18 }}>
        {copy.addPayment.comingSoon}
      </Text>
      <Pressable style={styles.button} onPress={() => router.back()}>
        <Text weight="semibold">{copy.common.close}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 8 },
  button: {
    backgroundColor: colors.yellow,
    borderRadius: 8,
    paddingHorizontal: 32,
    paddingVertical: 12,
    marginTop: 16,
  },
});
