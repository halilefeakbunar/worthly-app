import { useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react-native';
import { ScreenContainer } from '../../components/ScreenContainer';
import { colors } from '../../lib/theme';
import { supabase } from '../../lib/supabase';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const redirectTo = Linking.createURL('auth/callback');

  async function submit(mode: 'signIn' | 'signUp') {
    setBusy(true);
    try {
      const { data, error } = mode === 'signIn'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
      if (error) throw error;

      if (mode === 'signUp' && !data.session) {
        Alert.alert('E-postanı doğrula', 'Kayıt işlemini tamamlamak için e-posta adresine gönderilen bağlantıyı aç.');
        return;
      }

      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Giriş başarısız', error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu.');
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });
      if (error) throw error;
      if (!data.url) throw new Error('Google giriş bağlantısı oluşturulamadı.');

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return;

      const callbackUrl = new URL(result.url);
      const callbackError = callbackUrl.searchParams.get('error_description');
      if (callbackError) throw new Error(callbackError);

      const code = callbackUrl.searchParams.get('code');
      if (!code) throw new Error('Google giriş yanıtında yetkilendirme kodu bulunamadı.');

      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;

      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Google ile giriş başarısız', error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenContainer contentStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.brand}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>w</Text>
          </View>
          <Text style={styles.brandName}>worthly</Text>
        </View>
        <View style={styles.heroCopy}>
          <View style={styles.eyebrow}>
            <Sparkles color={colors.accent} size={14} />
            <Text style={styles.eyebrowText}>BİLİNÇLİ ALIŞVERİŞ</Text>
          </View>
          <Text style={styles.heroTitle}>Daha az eşya.{'\n'}Daha çok değer.</Text>
          <Text style={styles.heroBody}>
            Bir sonraki alışverişinden önce dur, düşün ve sana gerçekten ne
            kattığını gör.
          </Text>
        </View>
        <View style={styles.trustLine}>
          <ShieldCheck color={colors.accent} size={17} />
          <Text style={styles.trustText}>Kararların ve verilerin senin kontrolünde.</Text>
        </View>
      </View>

      <View style={styles.formCard}>
        <Text style={styles.formTitle}>Hesabına giriş yap</Text>
        <Text style={styles.formCaption}>Kaldığın yerden devam et.</Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>E-posta adresi</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            placeholder="ornek@mail.com"
            placeholderTextColor="#97A29B"
            style={styles.input}
          />
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Şifre</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Şifreni gir"
            placeholderTextColor="#97A29B"
            style={styles.input}
          />
        </View>

        <Pressable
          disabled={busy}
          onPress={signInWithGoogle}
          style={({ pressed }) => [styles.googleButton, pressed && styles.pressed, busy && styles.disabled]}
        >
          <Text style={styles.googleButtonText}>Google ile devam et</Text>
        </Pressable>
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>veya e-posta ile</Text>
          <View style={styles.dividerLine} />
        </View>
        <Pressable
          disabled={busy}
          onPress={() => void submit('signIn')}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, busy && styles.disabled]}
        >
          <Text style={styles.primaryButtonText}>Giriş yap</Text>
          <ArrowRight color={colors.accent} size={18} />
        </Pressable>
        <Pressable
          disabled={busy}
          onPress={() => void submit('signUp')}
          style={({ pressed }) => [styles.createButton, pressed && styles.pressed, busy && styles.disabled]}
        >
          <Text style={styles.createButtonText}>Yeni hesap oluştur</Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    maxWidth: 520,
    paddingTop: 22,
    paddingBottom: 28,
    flexGrow: 1,
    justifyContent: 'center',
    gap: 16,
  },
  hero: {
    minHeight: 300,
    justifyContent: 'space-between',
    padding: 24,
    borderRadius: 28,
    backgroundColor: colors.primaryDark,
    overflow: 'hidden',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  brandMarkText: {
    color: colors.primaryDark,
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 25,
  },
  brandName: {
    color: colors.surface,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  heroCopy: {
    gap: 12,
    marginTop: 34,
    marginBottom: 28,
  },
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  eyebrowText: {
    color: colors.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  heroTitle: {
    color: colors.surface,
    fontSize: 33,
    fontWeight: '800',
    letterSpacing: -1.3,
    lineHeight: 38,
  },
  heroBody: {
    maxWidth: 350,
    color: '#D5E2D9',
    fontSize: 14,
    lineHeight: 21,
  },
  trustLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trustText: {
    color: '#D5E2D9',
    fontSize: 11,
  },
  formCard: {
    gap: 13,
    padding: 22,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  formTitle: {
    color: colors.ink,
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  formCaption: {
    color: colors.muted,
    fontSize: 13,
    marginTop: -8,
    marginBottom: 3,
  },
  fieldGroup: {
    gap: 7,
  },
  label: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#FBFCF9',
    color: colors.ink,
    fontSize: 14,
  },
  googleButton: {
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  googleButtonText: {
    color: colors.ink,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.line,
  },
  dividerText: {
    color: colors.muted,
    fontSize: 11,
  },
  primaryButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 14,
    backgroundColor: colors.primary,
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '800',
  },
  createButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createButtonText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.83,
  },
  disabled: {
    opacity: 0.55,
  },
});
