import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import type { Product } from '../../types/database';

export default function ReportScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    const { data } = await supabase.from('products').select('*').eq('status', 'owned');
    const rows = (data ?? []) as Product[];
    setProducts(rows);
    if (rows.length) {
      const { data: usage } = await supabase
        .from('usage_logs')
        .select('product_id')
        .in('product_id', rows.map((item) => item.id));
      const nextCounts: Record<string, number> = {};
      for (const row of usage ?? []) nextCounts[row.product_id] = (nextCounts[row.product_id] ?? 0) + 1;
      setCounts(nextCounts);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const total = products.reduce((sum, item) => sum + Number(item.price), 0);
  const ranked = products.map((item) => ({
    product: item,
    cpu: Number(item.price) / Math.max(1, counts[item.id] ?? 0),
  })).sort((a, b) => a.cpu - b.cpu);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 28, fontWeight: '800' }}>Alışveriş Karnesi</Text>
      <View style={{ borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 16, padding: 16 }}>
        <Text>Toplam envanter değeri</Text>
        <Text style={{ fontSize: 24, fontWeight: '800' }}>{total.toFixed(2)} TRY</Text>
      </View>
      {ranked[0] && (
        <View style={{ borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 16, padding: 16 }}>
          <Text style={{ fontWeight: '700' }}>En verimli alışveriş</Text>
          <Text>{ranked[0].product.name} · {ranked[0].cpu.toFixed(2)} TRY/kullanım</Text>
        </View>
      )}
      {ranked.length > 1 && (
        <View style={{ borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 16, padding: 16 }}>
          <Text style={{ fontWeight: '700' }}>En az kullanılan ürün</Text>
          <Text>{ranked[ranked.length - 1].product.name}</Text>
        </View>
      )}
    </ScrollView>
  );
}
