import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { ApiError } from '@/api';
import { useAuth } from '@/auth';
import { copy } from '@/copy';
import { colors, fonts } from '@/theme';
import { MAX_FONT_SCALE, Text } from '@/ui';

const DEMO = { email: 'tech@workiz.com', password: 'Workiz123!' };

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const found: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = copy.login.invalidEmail;
    if (!password) found.password = copy.login.missingPassword;
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (error) {
      const e = error as ApiError;
      setErrors({ ...e.fieldErrors, form: e.message });
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      {/* Scrolls when the keyboard is open or the phone uses a large font. */}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <StatusBar style="dark" />
        <View style={styles.logo}>
          <Text weight="bold" style={styles.logoText}>
            {copy.login.logo}
          </Text>
        </View>
        <Text weight="semibold" style={styles.tagline}>
          {copy.login.tagline}
        </Text>

        <Field label={copy.login.email} error={errors.email}>
          <TextInput
            style={styles.input}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            value={email}
            onChangeText={setEmail}
            placeholder={copy.login.emailPlaceholder}
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
        </Field>
        <Field label={copy.login.password} error={errors.password}>
          <TextInput
            style={styles.input}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            value={password}
            onChangeText={setPassword}
            placeholder={copy.login.password}
            placeholderTextColor={colors.muted}
            secureTextEntry
            onSubmitEditing={submit}
          />
        </Field>

        {errors.form && <Text style={styles.formError}>{errors.form}</Text>}

        <Pressable style={[styles.button, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color={colors.text} /> : <Text weight="semibold">{copy.login.submit}</Text>}
        </Pressable>

        <Pressable onPress={() => (setEmail(DEMO.email), setPassword(DEMO.password))}>
          <Text style={styles.demo}>
            {copy.login.demo(DEMO.email, DEMO.password)}
            <Text style={{ color: colors.blue }}>{copy.login.tapToFill}</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text weight="medium" style={styles.label}>
        {label}
      </Text>
      {children}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logo: {
    alignSelf: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.header,
    borderWidth: 5,
    borderRadius: 40,
    paddingHorizontal: 28,
    paddingVertical: 8,
  },
  // Android adds uneven padding around Poppins, which pushes the text up; turn it off to center it.
  logoText: {
    fontSize: 28,
    color: colors.header,
    letterSpacing: 1,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  tagline: {
    textAlign: 'center',
    letterSpacing: 1.5,
    marginTop: 14,
    marginBottom: 40,
  },
  field: { marginBottom: 16 },
  label: { marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.text,
  },
  error: { color: colors.red, fontSize: 13, marginTop: 4 },
  formError: { color: colors.red, textAlign: 'center', marginBottom: 12 },
  button: {
    backgroundColor: colors.yellow,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  demo: {
    color: colors.muted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 20,
  },
});
