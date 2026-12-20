import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LogOut, ShieldAlert, Trash2 } from 'lucide-react-native';
import { ScreenContainer } from '../../components/ScreenContainer';
import { confirmAction } from '../../lib/confirm';
import { supabase } from '../../lib/supabase';
import { colors } from '../../lib/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.replace('/(auth)/login');
    } catch (error) {
      Alert.alert('Çıkış yapılamadı', error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    setBusy(true);
    try {
      const { error } = await supabase.functions.invoke('delete-account');
      if (error) throw error;

      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;

      Alert.alert('Hesap silindi', 'Hesabın ve ilişkili verilerin silinmesi tamamlandı.');
      router.replace('/(auth)/login');
    } catch (error) {
      Alert.alert('Hesap silinemedi', error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu.');
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete() {
    confirmAction(
      'Hesabını kalıcı olarak sil?',
      'Ürünlerin, kullanım kayıtların ve profilin kalıcı olarak silinir. Bu işlem geri alınamaz.',
      'Hesabı sil',
      () => void deleteAccount(),
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.headingBlock}>
        <Text style={styles.eyebrow}>HESAP VE GİZLİLİK</Text>
        <Text style={styles.title}>Ayarlar.</Text>
        <Text style={styles.subtitle}>Oturumunu kapat veya verilerini kalıcı olarak sil.</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeading}>
          <View style={styles.iconWrap}>
            <LogOut color={colors.primary} size={20} />
          </View>
          <View style={styles.cardCopy}>
            <Text style={styles.cardTitle}>Oturumu kapat</Text>
            <Text style={styles.cardText}>Bu cihazdaki Worthly oturumunu kapatır.</Text>
          </View>
        </View>
        <Pressable
          disabled={busy}
          onPress={() => void signOut()}
          style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed, busy && styles.disabled]}
        >
          <Text style={styles.secondaryButtonText}>Çıkış yap</Text>
        </Pressable>
      </View>

      <View style={[styles.card, styles.dangerCard]}>
        <View style={styles.cardHeading}>
          <View style={[styles.iconWrap, styles.dangerIconWrap]}>
            <ShieldAlert color={colors.danger} size={20} />
          </View>
          <View style={styles.cardCopy}>
            <Text style={[styles.cardTitle, styles.dangerTitle]}>Hesabı kalıcı olarak sil</Text>
            <Text style={styles.cardText}>
              Profil, ürün ve kullanım verilerin silinir. Bu işlem geri alınamaz.
            </Text>
          </View>
        </View>
        <Pressable
          disabled={busy}
          onPress={confirmDelete}
          style={({ pressed }) => [styles.dangerButton, pressed && styles.pressed, busy && styles.disabled]}
        >
          <Trash2 color={colors.danger} size={17} />
          <Text style={styles.dangerButtonText}>Hesabımı sil</Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headingBlock: {
    gap: 6,
    marginBottom: 12,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  title: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  card: {
    gap: 18,
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  dangerCard: {
    borderColor: '#F2C8C2',
  },
  cardHeading: {
    flexDirection: 'row',
    gap: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F2EB',
  },
  dangerIconWrap: {
    backgroundColor: '#FCEAE7',
  },
  cardCopy: {
    flex: 1,
    gap: 5,
  },
  cardTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '800',
  },
  dangerTitle: {
    color: colors.danger,
  },
  cardText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  secondaryButton: {
    minHeight: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F2EB',
  },
  secondaryButtonText: {
    color: colors.primaryDark,
    fontSize: 14,
    fontWeight: '800',
  },
  dangerButton: {
    minHeight: 48,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FCEAE7',
  },
  dangerButtonText: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.84,
  },
  disabled: {
    opacity: 0.55,
  },
});
