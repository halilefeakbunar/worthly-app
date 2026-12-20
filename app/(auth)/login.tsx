import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(mode: 'signIn' | 'signUp') {
    setBusy(true);
    const { error } = mode === 'signIn'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (error) {
      Alert.alert('Giriş başarısız', error.message);
      return;
    }
    router.replace('/(tabs)');
  }

  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: 12, padding: 24, backgroundColor: '#fff' }}>
      <Text style={{ fontSize: 32, fontWeight: '800' }}>Worthly</Text>
      <Text>E-posta adresi</Text>
      <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address"
        style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, padding: 14 }} />
      <Text>Şifre</Text>
      <TextInput value={password} onChangeText={setPassword} secureTextEntry
        style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, padding: 14 }} />
      <Pressable disabled={busy} onPress={() => submit('signIn')} style={{ backgroundColor: '#0f766e', padding: 15, borderRadius: 12 }}>
        <Text style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>Giriş Yap</Text>
      </Pressable>
      <Pressable disabled={busy} onPress={() => submit('signUp')} style={{ borderWidth: 1, borderColor: '#0f766e', padding: 15, borderRadius: 12 }}>
        <Text style={{ color: '#0f766e', textAlign: 'center', fontWeight: '700' }}>Yeni Hesap Oluştur</Text>
      </Pressable>
    </View>
  );
}
