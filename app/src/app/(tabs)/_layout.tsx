import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/auth';
import { copy } from '@/copy';
import { colors, fonts } from '@/theme';

const TAB_BAR_HEIGHT = 56;

/** Filled icon on the active tab, outline on the others (our colors are always strings). */
const tabIcon =
  (name: 'home' | 'bar-chart') =>
  ({ color, focused }: { color: unknown; focused: boolean }) => (
    <Ionicons name={focused ? name : `${name}-outline`} size={24} color={color as string} />
  );

export default function TabsLayout() {
  const { logout } = useAuth();
  const insets = useSafeAreaInsets();

  const confirmLogout = () =>
    Alert.alert(copy.logout.title, copy.logout.message, [
      { text: copy.common.cancel, style: 'cancel' },
      { text: copy.logout.confirm, style: 'destructive', onPress: logout },
    ]);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: colors.header },
          headerShadowVisible: false,
          headerTintColor: colors.yellow,
          headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 20 },
          // Short labels in fixed-size bars: keep them fixed so large phone fonts don't cut them off.
          headerTitleAllowFontScaling: false,
          tabBarAllowFontScaling: false,
          headerRight: () => (
            <Pressable onPress={confirmLogout} hitSlop={12} style={styles.logout}>
              <Ionicons name="log-out-outline" size={24} color={colors.yellow} />
            </Pressable>
          ),
          tabBarActiveTintColor: colors.green,
          tabBarInactiveTintColor: colors.text,
          tabBarLabelStyle: { fontFamily: fonts.regular, fontSize: 12 },
          tabBarStyle: { height: TAB_BAR_HEIGHT + insets.bottom, paddingTop: 6 },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: copy.tabs.home,
            headerTitle: copy.tabs.homeTitle,
            tabBarIcon: tabIcon('home'),
          }}
        />
        <Tabs.Screen
          name="reports"
          options={{
            title: copy.tabs.reports,
            tabBarIcon: tabIcon('bar-chart'),
          }}
        />
      </Tabs>

      {/* Add Payment from any screen: the yellow button floats above every tab, like in Workiz. */}
      <Pressable
        accessibilityLabel="Add payment"
        style={[styles.fab, { bottom: TAB_BAR_HEIGHT + insets.bottom + 16 }]}
        onPress={() => router.push('/add-payment')}>
        <Ionicons name="add" size={34} color={colors.header} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  screen: { flex: 1 },
  logout: { marginRight: 16 },
});
