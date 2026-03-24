import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { Colors, Spacing, Radius } from '../../lib/theme';

const ROLE_LABELS: Record<string, string> = {
  OWNER: '👑 Owner',
  MANAGER: '🔑 Manager',
  DEALER: '🃏 Dealer',
  PLAYER: '♟️ Player',
};

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    Alert.alert('Sair', 'Deseja sair da sua conta?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair', style: 'destructive', onPress: async () => {
          await logout();
          router.replace('/login');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.headerTitle}>Perfil</Text>
      </View>

      <View style={s.avatarBox}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>
            {user?.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}
          </Text>
        </View>
        <Text style={s.name}>{user?.name}</Text>
        <Text style={s.email}>{user?.email}</Text>
        <View style={s.roleBadge}>
          <Text style={s.roleText}>{ROLE_LABELS[user?.role ?? ''] ?? user?.role}</Text>
        </View>
      </View>

      <View style={s.infoCard}>
        {[
          { label: 'Clube', value: user?.club?.name ?? user?.clubId ?? '—' },
          { label: 'ID do Usuário', value: user?.id?.slice(-8) ?? '—' },
          { label: 'Função', value: (ROLE_LABELS[user?.role ?? ''] ?? user?.role) || '—' },
        ].map(item => (
          <View key={item.label} style={s.infoRow}>
            <Text style={s.infoLabel}>{item.label}</Text>
            <Text style={s.infoValue}>{item.value}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={s.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
        <Text style={s.logoutBtnText}>🚪 Sair da Conta</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { padding: Spacing.lg, paddingBottom: Spacing.sm },
  headerTitle: { fontSize: 26, fontWeight: '800', color: Colors.text },
  avatarBox: { alignItems: 'center', paddingVertical: Spacing.xl },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md, shadowColor: Colors.accent, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.5, shadowRadius: 16, elevation: 8 },
  avatarText: { fontSize: 28, fontWeight: '800', color: Colors.white },
  name: { fontSize: 22, fontWeight: '700', color: Colors.text, marginBottom: 4 },
  email: { fontSize: 14, color: Colors.textMuted },
  roleBadge: { marginTop: 10, backgroundColor: Colors.accentGlow, borderWidth: 1, borderColor: Colors.accent, borderRadius: Radius.full, paddingHorizontal: 14, paddingVertical: 5 },
  roleText: { color: Colors.accent, fontWeight: '700', fontSize: 13 },
  infoCard: { marginHorizontal: Spacing.lg, backgroundColor: Colors.bgCard, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  infoLabel: { fontSize: 13, color: Colors.textMuted },
  infoValue: { fontSize: 14, fontWeight: '600', color: Colors.text },
  logoutBtn: { margin: Spacing.lg, marginTop: Spacing.xl, backgroundColor: 'rgba(239,68,68,0.15)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)', borderRadius: Radius.md, padding: Spacing.md, alignItems: 'center' },
  logoutBtnText: { color: Colors.red, fontWeight: '700', fontSize: 16 },
});
