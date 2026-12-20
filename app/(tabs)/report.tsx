import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { ArrowRight, ChartNoAxesColumnIncreasing, CircleCheck, TrendingUp } from 'lucide-react-native';
import { ScreenContainer } from '../../components/ScreenContainer';
import { supabase } from '../../lib/supabase';
import { colors } from '../../lib/theme';
import type { Product } from '../../types/database';

export default function ReportScreen() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('products').select('*').eq('status', 'owned');
    if (error) {
      Alert.alert('Rapor yüklenemedi', error.message);
      return;
    }

    const rows = (data ?? []) as Product[];
    setProducts(rows);
    if (!rows.length) {
      setCounts({});
      return;
    }

    const { data: usage, error: usageError } = await supabase
      .from('usage_logs')
      .select('product_id')
      .in('product_id', rows.map((item) => item.id));
    if (usageError) {
      Alert.alert('Kullanım verileri yüklenemedi', usageError.message);
      return;
    }

    const nextCounts: Record<string, number> = {};
    for (const row of usage ?? []) {
      nextCounts[row.product_id] = (nextCounts[row.product_id] ?? 0) + 1;
    }
    setCounts(nextCounts);
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const total = products.reduce((sum, item) => sum + Number(item.price), 0);
  const totalUses = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const ranked = products
    .map((product) => ({
      product,
      count: counts[product.id] ?? 0,
      costPerUse: counts[product.id] ? Number(product.price) / counts[product.id] : null,
    }))
    .sort((a, b) => b.count - a.count);
  const usedProducts = ranked.filter((item) => item.count > 0);

  return (
    <ScreenContainer>
      <View style={styles.headingBlock}>
        <Text style={styles.eyebrow}>KULLANIMIN, SENİN HİKÂYEN</Text>
        <Text style={styles.title}>Alışveriş karnen.</Text>
        <Text style={styles.subtitle}>Gerçek değer, aldıklarında değil; onlardan aldığında.</Text>
      </View>

      <View style={styles.heroCard}>
        <View style={styles.heroIcon}><ChartNoAxesColumnIncreasing color={colors.primaryDark} size={22} /></View>
        <Text style={styles.heroLabel}>ENVANTERİNDEKİ TOPLAM DEĞER</Text>
        <Text style={styles.heroValue}>
          {new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(total)} <Text style={styles.currency}>₺</Text>
        </Text>
        <View style={styles.heroFooter}>
          <Text style={styles.heroNote}>{products.length} ürün</Text>
          <View style={styles.heroDot} />
          <Text style={styles.heroNote}>{totalUses} toplam kullanım</Text>
        </View>
      </View>

      {products.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}><TrendingUp color={colors.primary} size={22} /></View>
          <Text style={styles.emptyTitle}>İlk verin seni bekliyor.</Text>
          <Text style={styles.emptyBody}>
            Ürünlerini ekleyip kullandıkça, paranı en iyi karşılayan seçimleri burada göreceksin.
          </Text>
          <Pressable
            onPress={() => router.push('/(tabs)/scan')}
            style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
          >
            <Text style={styles.actionButtonText}>Ürün değerlendir</Text>
            <ArrowRight color={colors.accent} size={17} />
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.metricsRow}>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>KULLANIM</Text>
              <Text style={styles.metricValue}>{totalUses}</Text>
              <Text style={styles.metricCaption}>kayıtlı gün</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>AKTİF ÜRÜNLER</Text>
              <Text style={styles.metricValue}>{usedProducts.length}<Text style={styles.metricSmall}>/{products.length}</Text></Text>
              <Text style={styles.metricCaption}>en az bir kullanım</Text>
            </View>
          </View>

          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>En çok kullandıkların</Text>
              <Text style={styles.sectionCaption}>Kullanım başına gerçek maliyet</Text>
            </View>
            <View style={styles.sectionIcon}><CircleCheck color={colors.primary} size={18} /></View>
          </View>

          {ranked.map((item, index) => {
            const progress = totalUses ? item.count / totalUses : 0;
            return (
              <View key={item.product.id} style={styles.rankCard}>
                <View style={styles.rankTopline}>
                  <View style={[styles.rankNumber, index === 0 && styles.rankNumberTop]}>
                    <Text style={[styles.rankNumberText, index === 0 && styles.rankNumberTextTop]}>{index + 1}</Text>
                  </View>
                  <View style={styles.rankCopy}>
                    <Text style={styles.productName}>{item.product.name}</Text>
                    <Text style={styles.productDetail}>{item.count} kullanım · {item.product.category ?? 'Kategorisiz'}</Text>
                  </View>
                  <Text style={styles.rankCost}>
                    {item.costPerUse === null ? '—' : `${item.costPerUse.toFixed(2)} ₺`}
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
                </View>
                <Text style={styles.progressLabel}>
                  {item.costPerUse === null ? 'Kullanım ekledikçe maliyet hesaplanacak' : `${Math.round(progress * 100)}% · toplam kullanımlar içindeki payı`}
                </Text>
              </View>
            );
          })}
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headingBlock: {
    gap: 6,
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
    letterSpacing: -1,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  heroCard: {
    gap: 10,
    padding: 21,
    borderRadius: 24,
    backgroundColor: colors.primaryDark,
  },
  heroIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.accent,
    marginBottom: 5,
  },
  heroLabel: {
    color: '#BFD4C6',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  heroValue: {
    color: colors.surface,
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -1,
  },
  currency: {
    color: colors.accent,
    fontSize: 25,
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 1,
  },
  heroNote: {
    color: '#D5E2D9',
    fontSize: 11,
  },
  heroDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 13,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 22,
    backgroundColor: colors.surface,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: colors.accentSoft,
  },
  emptyTitle: {
    color: colors.ink,
    textAlign: 'center',
    fontSize: 19,
    fontWeight: '800',
  },
  emptyBody: {
    color: colors.muted,
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 19,
  },
  actionButton: {
    width: '100%',
    minHeight: 47,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 13,
    backgroundColor: colors.primary,
  },
  actionButtonText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '800',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metricCard: {
    flex: 1,
    gap: 5,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  metricValue: {
    color: colors.ink,
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  metricSmall: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: '600',
  },
  metricCaption: {
    color: colors.muted,
    fontSize: 10,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '800',
  },
  sectionCaption: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 3,
  },
  sectionIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
  },
  rankCard: {
    gap: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  rankTopline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rankNumber: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: colors.background,
  },
  rankNumberTop: {
    backgroundColor: colors.accent,
  },
  rankNumberText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '800',
  },
  rankNumberTextTop: {
    color: colors.primaryDark,
  },
  rankCopy: {
    flex: 1,
    gap: 3,
  },
  productName: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  productDetail: {
    color: colors.muted,
    fontSize: 10,
  },
  rankCost: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  progressTrack: {
    height: 6,
    overflow: 'hidden',
    borderRadius: 3,
    backgroundColor: colors.background,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  progressLabel: {
    color: colors.muted,
    fontSize: 10,
  },
  pressed: {
    opacity: 0.82,
  },
});
