import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { useAuth } from '../lib/auth';
import { Colors } from '../lib/theme';

export default function Index() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const mounted = useRef(false);

  useEffect(() => {
    // Ensure navigation only fires after component is fully mounted
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (isLoading) return;
    const timer = setTimeout(() => {
      if (!mounted.current) return;
      if (!user) {
        router.replace('/login');
      } else if (['DEALER', 'MANAGER', 'OWNER'].includes(user.role)) {
        router.replace('/(dealer)/tables' as any);
      } else {
        router.replace('/(player)/tables' as any);
      }
    }, 10);
    return () => clearTimeout(timer);
  }, [user, isLoading]);

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg, justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" color={Colors.accent} />
    </View>
  );
}

