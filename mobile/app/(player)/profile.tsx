import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { Colors, Spacing, Radius } from '../../lib/theme';

export default function PlayerProfileScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    Alert.alert('Sair', 'Deseja sair da sua conta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: async () => { await logout(); router.replace('/login'); } },
    ]);
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}><Text style={s.title}>Perfil</Text></View>
      <View style={s.avatarBox}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>{user?.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}</Text>
        </View>
        <Text style={s.name}>{user?.name}</Text>
        <Text style={s.email}>{user?.email}</Text>
      </View>
      <View style={s.card}>
        <View style={s.row}><Text style={s.label}>Clube</Text><Text style={s.value}>{user?.club?.name ?? '—'}</Text></View>
        <View style={s.row}><Text style={s.label}>Função</Text><Text style={s.value}>Jogador</Text></View>
      </View>
      <TouchableOpacity style={s.logoutBtn} onPress={handleLogout}>
        <Text style={s.logoutText}>🚪 Sair da Conta</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { padding: Spacing.lg, paddingBottom: Spacing.sm },
  title: { fontSize: 26, fontWeight: '800', color: Colors.text },
  avatarBox: { alignItems: 'center', paddingVertical: Spacing.xl },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md },
  avatarText: { fontSize: 28, fontWeight: '800', color: Colors.white },
  name: { fontSize: 22, fontWeight: '700', color: Colors.text, marginBottom: 4 },
  email: { fontSize: 14, color: Colors.textMuted },
  card: { marginHorizontal: Spacing.lg, backgroundColor: Colors.bgCard, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', justifyContent: 'space-between', padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  label: { fontSize: 13, color: Colors.textMuted },
  value: { fontSize: 14, fontWeight: '600', color: Colors.text },
  logoutBtn: { margin: Spacing.lg, marginTop: Spacing.xl, backgroundColor: 'rgba(239,68,68,0.15)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)', borderRadius: Radius.md, padding: Spacing.md, alignItems: 'center' },
  logoutText: { color: Colors.red, fontWeight: '700', fontSize: 16 },
});
