import { useCallback, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { ArrowRight, PackageOpen, Sparkles } from 'lucide-react-native';
import { ScreenContainer } from '../../components/ScreenContainer';
import { confirmAction } from '../../lib/confirm';
import { getLocalDateKey } from '../../lib/date';
import { demoProducts } from '../../lib/demoProducts';
import { supabase } from '../../lib/supabase';
import { colors } from '../../lib/theme';
import { useInventoryStore } from '../../store/useInventoryStore';
import type { Product } from '../../types/database';

const previewProducts = demoProducts.slice(0, 4);

export default function InventoryScreen() {
  const router = useRouter();
  const products = useInventoryStore((state) => state.products);
  const setProducts = useInventoryStore((state) => state.setProducts);
  const [usageCounts, setUsageCounts] = useState<Record<string, number>>({});
  const [todayUsage, setTodayUsage] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: productData, error } = await supabase
      .from('products')
      .select('*')
      .eq('status', 'owned')
      .order('created_at', { ascending: false });
    if (error) {
      Alert.alert('Envanter yüklenemedi', error.message);
      return;
    }

    const rows = (productData ?? []) as Product[];
    setProducts(rows);
    if (!rows.length) {
      setUsageCounts({});
      setTodayUsage({});
      return;
    }

    const { data: usageData, error: usageError } = await supabase
      .from('usage_logs')
      .select('product_id, used_at')
      .in('product_id', rows.map((item) => item.id));
    if (usageError) {
      Alert.alert('Kullanım verileri yüklenemedi', usageError.message);
      return;
    }

    const counts: Record<string, number> = {};
    const todayUsageRows: Record<string, boolean> = {};
    const today = getLocalDateKey();
    for (const row of usageData ?? []) {
      counts[row.product_id] = (counts[row.product_id] ?? 0) + 1;
      if (row.used_at === today) todayUsageRows[row.product_id] = true;
    }
    setUsageCounts(counts);
    setTodayUsage(todayUsageRows);
  }, [setProducts]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function logUsageToday(product: Product) {
    setBusyId(product.id);
    const today = getLocalDateKey();
    const { error } = await supabase.from('usage_logs').insert({
      product_id: product.id,
      used_at: today,
    });
    setBusyId(null);
    if (error) {
      Alert.alert('Kullanım eklenemedi', error.code === '23505'
        ? 'Bugün bu ürünü zaten kullandın.'
        : error.message);
      return;
    }
    await load();
  }

  async function undoUsageToday(product: Product) {
    setBusyId(product.id);
    const today = getLocalDateKey();
    const { data, error } = await supabase
      .from('usage_logs')
      .delete()
      .eq('product_id', product.id)
      .eq('used_at', today)
      .select('id');
    setBusyId(null);
    if (error) {
      Alert.alert('Kullanım geri alınamadı', error.message);
      return;
    }
    if (!data?.length) {
      Alert.alert('Kullanım bulunamadı', 'Bugün için kayıtlı kullanım zaten kaldırılmış.');
      return;
    }
    await load();
  }

  function confirmUndoUsage(product: Product) {
    confirmAction(
      'Bugünün kullanımını geri al?',
      'Bu ürüne bugün eklediğin kullanım kaydı kaldırılacak.',
      'Geri al',
      () => void undoUsageToday(product),
    );
  }

  const totalValue = products.reduce((sum, product) => sum + Number(product.price), 0);

  return (
    <ScreenContainer>
      <View style={styles.topline}>
        <View style={styles.brandMark}><Text style={styles.brandMarkText}>w</Text></View>
        <Text style={styles.brandName}>worthly</Text>
        <View style={styles.toplineBadge}><Sparkles color={colors.primary} size={13} /><Text style={styles.badgeText}>DAHA BİLİNÇLİ</Text></View>
      </View>

      <View style={styles.headingBlock}>
        <Text style={styles.eyebrow}>KENDİNE İYİ BAKMANIN BİR YOLU</Text>
        <Text style={styles.title}>Sahip oldukların.</Text>
        <Text style={styles.subtitle}>Her eşyanın gerçek değerini, kullandıkça keşfet.</Text>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryCopy}>
          <Text style={styles.summaryLabel}>ENVANTER DEĞERİ</Text>
          <Text style={styles.summaryValue}>
            {new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(totalValue)} <Text style={styles.currency}>₺</Text>
          </Text>
          <Text style={styles.summaryNote}>{products.length} ürün · kullanımına göre değer kazanır</Text>
        </View>
        <View style={styles.summaryOrb}><PackageOpen color={colors.primaryDark} size={25} /></View>
      </View>

      {products.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyImages}>
            {previewProducts.map((item) => (
              <Image key={item.id} source={item.image} style={styles.emptyImage} />
            ))}
          </View>
          <View style={styles.emptyCopy}>
            <Text style={styles.emptyEyebrow}>YENİ BİR BAŞLANGIÇ</Text>
            <Text style={styles.emptyTitle}>İyi seçimler burada başlar.</Text>
            <Text style={styles.emptyBody}>
              Aklındaki ürünü değerlendir, ne kadar işine yarayacağını gör ve
              sana uygun kararı ver.
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/(tabs)/scan')}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>İlk ürününü değerlendir</Text>
            <ArrowRight color={colors.accent} size={18} />
          </Pressable>
          <Text style={styles.helperText}>Ürün fotoğrafları eklemeden de başlayabilirsin.</Text>
        </View>
      ) : (
        <View style={styles.listBlock}>
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>Ürünlerin</Text>
            <Text style={styles.sectionCount}>{products.length} ÜRÜN</Text>
          </View>
          {products.map((product) => {
            const count = usageCounts[product.id] ?? 0;
            const realCostPerUse = count ? Number(product.price) / count : null;
            return (
              <View key={product.id} style={styles.productCard}>
                <View style={styles.productTopline}>
                  <View style={styles.productIcon}><PackageOpen color={colors.primary} size={20} /></View>
                  <View style={styles.productTitleWrap}>
                    <Text style={styles.productName}>{product.name}</Text>
                    <Text style={styles.productCategory}>{product.category ?? 'Kategorisiz ürün'}</Text>
                  </View>
                  <Text style={styles.productPrice}>
                    {new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Number(product.price))} ₺
                  </Text>
                </View>
                <View style={styles.costRow}>
                  <Text style={styles.costLabel}>GERÇEK KULLANIM MALİYETİ</Text>
                  <Text style={styles.costValue}>
                    {realCostPerUse === null ? 'Henüz kullanım yok' : `${realCostPerUse.toFixed(2)} ${product.currency}/kullanım`}
                  </Text>
                </View>
                <Pressable
                  disabled={busyId === product.id}
                  onPress={() => todayUsage[product.id]
                    ? confirmUndoUsage(product)
                    : void logUsageToday(product)}
                  style={({ pressed }) => [
                    styles.usageButton,
                    todayUsage[product.id] && styles.undoButton,
                    pressed && styles.pressed,
                    busyId === product.id && styles.disabled,
                  ]}
                >
                  <Text style={[
                    styles.usageButtonText,
                    todayUsage[product.id] && styles.undoButtonText,
                  ]}>
                    {busyId === product.id
                      ? todayUsage[product.id] ? 'Geri alınıyor…' : 'Ekleniyor…'
                      : todayUsage[product.id] ? 'Bugünün kullanımını geri al' : 'Bugün kullandım'}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandMark: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  brandMarkText: {
    color: colors.primaryDark,
    fontSize: 21,
    fontWeight: '900',
    lineHeight: 24,
  },
  brandName: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  toplineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
  },
  badgeText: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  headingBlock: {
    gap: 6,
    marginTop: 6,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  title: {
    color: colors.ink,
    fontSize: 31,
    fontWeight: '800',
    letterSpacing: -1.2,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  summaryCard: {
    minHeight: 134,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 21,
    borderRadius: 24,
    backgroundColor: colors.primaryDark,
  },
  summaryCopy: {
    gap: 7,
  },
  summaryLabel: {
    color: '#BFD4C6',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  summaryValue: {
    color: colors.surface,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -1,
  },
  currency: {
    color: colors.accent,
    fontSize: 25,
  },
  summaryNote: {
    color: '#D5E2D9',
    fontSize: 11,
  },
  summaryOrb: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 27,
    backgroundColor: colors.accent,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 16,
    padding: 21,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 24,
    backgroundColor: colors.surface,
  },
  emptyImages: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emptyImage: {
    width: 58,
    height: 72,
    borderRadius: 13,
    backgroundColor: colors.background,
  },
  emptyCopy: {
    alignItems: 'center',
    gap: 7,
  },
  emptyEyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  emptyTitle: {
    color: colors.ink,
    textAlign: 'center',
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  emptyBody: {
    maxWidth: 300,
    color: colors.muted,
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 19,
  },
  primaryButton: {
    width: '100%',
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    backgroundColor: colors.primary,
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '800',
  },
  helperText: {
    color: colors.muted,
    fontSize: 11,
    textAlign: 'center',
  },
  listBlock: {
    gap: 12,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: '800',
  },
  sectionCount: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  productCard: {
    gap: 15,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 20,
    backgroundColor: colors.surface,
  },
  productTopline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  productIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
  },
  productTitleWrap: {
    flex: 1,
    gap: 3,
  },
  productName: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  productCategory: {
    color: colors.muted,
    fontSize: 12,
  },
  productPrice: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  costRow: {
    gap: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  costLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  costValue: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  usageButton: {
    minHeight: 43,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
  },
  usageButtonText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  undoButton: {
    backgroundColor: '#FCEAE7',
  },
  undoButtonText: {
    color: colors.danger,
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.55,
  },
});
