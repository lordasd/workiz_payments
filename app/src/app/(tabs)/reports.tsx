import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { copy } from '@/copy';
import { colors } from '@/theme';
import { Text } from '@/ui';

// Placeholder: payment reports with filters and totals come in the next PRs.
export default function Reports() {
  return (
    <View style={styles.screen}>
      <Ionicons name="bar-chart-outline" size={48} color={colors.muted} />
      <Text weight="semibold" style={styles.title}>
        {copy.reports.comingSoon}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: 18 },
});
