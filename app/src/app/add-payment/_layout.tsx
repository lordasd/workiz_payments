import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { copy } from '@/copy';
import { DraftProvider } from '@/payment-draft';
import { colors } from '@/theme';
import { Text } from '@/ui';

/** The Add Payment flow: details → card or check (→ camera) → result. The draft lives as long as this stack. */
export default function AddPaymentLayout() {
  return (
    <DraftProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.header },
          headerTintColor: colors.yellow,
          // Our own title so it doesn't grow with the phone's font size (the icons beside it don't either).
          headerTitle: ({ children }) => (
            <Text weight="semibold" allowFontScaling={false} numberOfLines={1} style={styles.title}>
              {children}
            </Text>
          ),
          contentStyle: { backgroundColor: colors.bg },
        }}>
        <Stack.Screen
          name="index"
          options={{
            title: copy.addPayment.title,
            headerLeft: () => (
              <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel={copy.common.close}>
                <Ionicons name="close" size={26} color={colors.yellow} />
              </Pressable>
            ),
          }}
        />
        <Stack.Screen name="card" options={{ title: copy.addPayment.cardTitle }} />
        <Stack.Screen name="check" options={{ title: copy.addPayment.checkTitle }} />
        <Stack.Screen name="scan" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="result" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack>
    </DraftProvider>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.yellow, fontSize: 20 },
});
