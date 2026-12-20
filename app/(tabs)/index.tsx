import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useInventoryStore } from '../../store/useInventoryStore';
import type { Product } from '../../types/database';

export default function InventoryScreen() {
  const products = useInventoryStore((state) => state.products);
  const setProducts = useInventoryStore((state) => state.setProducts);
  const [usageCounts, setUsageCounts] = useState<Record<string, number>>({});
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

    if (rows.length) {
      const { data: usageData, error: usageError } = await supabase
        .from('usage_logs')
        .select('product_id')
        .in('product_id', rows.map((item) => item.id));
      if (!usageError) {
        const counts: Record<string, number> = {};
        for (const row of usageData ?? []) {
          counts[row.product_id] = (counts[row.product_id] ?? 0) + 1;
        }
        setUsageCounts(counts);
      }
    } else {
      setUsageCounts({});
    }
  }, [setProducts]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function useToday(product: Product) {
    setBusyId(product.id);
    const today = new Date().toISOString().slice(0, 10);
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

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 28, fontWeight: '800' }}>Envanter</Text>
      {products.length === 0 && <Text>Henüz envanterinde ürün yok.</Text>}
      {products.map((product) => {
        const count = usageCounts[product.id] ?? 0;
        const realCpu = count ? product.price / count : null;
        return (
          <View key={product.id} style={{ borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 16, padding: 16, gap: 8 }}>
            <Text style={{ fontSize: 18, fontWeight: '700' }}>{product.name}</Text>
            <Text>{product.category ?? 'Kategori belirtilmedi'} · {Number(product.price).toFixed(2)} {product.currency}</Text>
            <Text>{count ? `Gerçek kullanım maliyeti: ${realCpu?.toFixed(2)} ${product.currency}` : 'Henüz kullanılmadı'}</Text>
            <Pressable disabled={busyId === product.id} onPress={() => useToday(product)}
              style={{ backgroundColor: '#0f766e', borderRadius: 10, padding: 12 }}>
              <Text style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>Bugün kullandım</Text>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}
