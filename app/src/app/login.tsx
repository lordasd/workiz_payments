import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ApiError } from '@/api';
import { useAuth } from '@/auth';
import { copy } from '@/copy';
import { colors } from '@/theme';
import { Button, Field, Input, Text } from '@/ui';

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
          <Input
            invalid={!!errors.email}
            value={email}
            onChangeText={setEmail}
            placeholder={copy.login.emailPlaceholder}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
        </Field>
        <Field label={copy.login.password} error={errors.password}>
          <Input
            invalid={!!errors.password}
            value={password}
            onChangeText={setPassword}
            placeholder={copy.login.password}
            secureTextEntry
            onSubmitEditing={submit}
          />
        </Field>

        {errors.form && <Text style={styles.formError}>{errors.form}</Text>}

        <Button title={copy.login.submit} onPress={submit} busy={busy} />

        <Pressable onPress={() => (setEmail(DEMO.email), setPassword(DEMO.password))}>
          <Text style={styles.demo}>
            {copy.login.demo(DEMO.email, DEMO.password)}
            <Text style={styles.link}>{copy.login.tapToFill}</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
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
  formError: { color: colors.red, textAlign: 'center', marginBottom: 12 },
  demo: {
    color: colors.muted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 20,
  },
  link: { color: colors.blue },
});
