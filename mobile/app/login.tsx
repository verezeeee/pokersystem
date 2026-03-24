import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Platform,
  StyleSheet, KeyboardAvoidingView,
  ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { authApi } from '../lib/api';
import { Colors, Spacing, Radius, Typography } from '../lib/theme';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Campos obrigatórios', 'Preencha e-mail e senha.');
      return;
    }
    setLoading(true);
    try {
      const data = await authApi.login(email.trim(), password);
      const user = {
        ...data.user,
        clubId: data.user.club?.id ?? data.user.clubId,
      };
      await login(user, data.accessToken);

      if (['DEALER', 'MANAGER', 'OWNER'].includes(user.role)) {
        router.replace('/(dealer)/tables' as any);
      } else {
        router.replace('/(player)/tables' as any);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message ?? 'Verifique sua conexão e tente novamente.';
      Alert.alert('Falha no login', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          {/* Logo */}
          <View style={s.logoBox}>
            <View style={s.logoIcon}>
              <Text style={s.logoEmoji}>♠</Text>
            </View>
            <Text style={s.logoTitle}>PokerSystem</Text>
            <Text style={s.logoSub}>Gestão de Cash Game</Text>
          </View>

          {/* Card */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Entrar</Text>

            <View style={s.inputGroup}>
              <Text style={s.inputLabel}>E-mail</Text>
              <TextInput
                style={s.input}
                placeholder="seu@email.com"
                placeholderTextColor={Colors.textMuted}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />
            </View>

            <View style={s.inputGroup}>
              <Text style={s.inputLabel}>Senha</Text>
              <TextInput
                style={s.input}
                placeholder="••••••••"
                placeholderTextColor={Colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>

            <TouchableOpacity
              style={[s.btn, loading && s.btnDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <Text style={s.btnText}>Entrar →</Text>
              )}
            </TouchableOpacity>
          </View>

          <Text style={s.footer}>
            Sistema B2B White-Label para Poker Clubs
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: Spacing.lg },
  logoBox: { alignItems: 'center', marginBottom: Spacing.xl },
  logoIcon: {
    width: 72, height: 72, borderRadius: 20,
    backgroundColor: Colors.accent,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.md,
    ...(Platform.OS === 'web'
      ? { boxShadow: `0 0 20px ${Colors.accent}99` }
      : { shadowColor: Colors.accent, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6, shadowRadius: 20, elevation: 12 }),
  },
  logoEmoji: { fontSize: 36 },
  logoTitle: { fontSize: 28, fontWeight: '800', color: Colors.text, letterSpacing: -0.5 },
  logoSub: { fontSize: 14, color: Colors.textMuted, marginTop: 4 },
  card: {
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTitle: { fontSize: 22, fontWeight: '700', color: Colors.text, marginBottom: Spacing.lg },
  inputGroup: { marginBottom: Spacing.md },
  inputLabel: {
    fontSize: 12, fontWeight: '600', color: Colors.textSec,
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing.xs,
  },
  input: {
    backgroundColor: Colors.bg,
    borderWidth: 1, borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: Spacing.md,
    color: Colors.text,
    fontSize: 15,
  },
  btn: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.sm,
    padding: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: Colors.white, fontSize: 16, fontWeight: '700' },
  footer: { textAlign: 'center', color: Colors.textMuted, fontSize: 12, marginTop: Spacing.xl },
});
