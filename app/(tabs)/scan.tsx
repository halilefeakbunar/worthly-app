import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View, ScrollView } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';

export default function ScanScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [monthlyUses, setMonthlyUses] = useState('4');
  const [lifespan, setLifespan] = useState('12');
  const [imageBase64, setImageBase64] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function pickImage() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.6,
    });
    if (!result.canceled) setImageBase64(result.assets[0].base64 ?? undefined);
  }

  async function analyze(status: 'considering' | 'owned' | 'skipped' | 'deferred') {
    const numericPrice = Number(price);
    const numericUses = Number(monthlyUses);
    const numericLifespan = Number(lifespan);
    if (!numericPrice || numericPrice <= 0 || !Number.isInteger(numericUses) || !Number.isInteger(numericLifespan)) {
      Alert.alert('Eksik bilgi', 'Fiyat, aylık kullanım ve ömür pozitif sayılar olmalı.');
      return;
    }

    setBusy(true);
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      setBusy(false);
      router.replace('/(auth)/login');
      return;
    }

    let aiResult: any = null;
    if (imageBase64) {
      const response = await supabase.functions.invoke('analyze-product', {
        body: {
          price: numericPrice,
          currency: 'TRY',
          estimated_uses_per_month: numericUses,
          estimated_lifespan_months: numericLifespan,
          image_base64: imageBase64,
        },
      });
      if (response.error) {
        Alert.alert('AI kullanılamadı', 'Ürünü AI olmadan kayıt edebilirsiniz.');
      } else {
        aiResult = response.data;
      }
    }

    const estimatedCpu = numericPrice / (numericUses * numericLifespan);
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) {
      setBusy(false);
      Alert.alert('Oturum bulunamadı', 'Tekrar giriş yapın.');
      return;
    }

    const { error } = await supabase.from('products').insert({
      user_id: userId,
      name: aiResult?.product_name || name || 'İsimsiz ürün',
      category: aiResult?.category ?? null,
      price: aiResult?.detected_price && !imageBase64 ? aiResult.detected_price : numericPrice,
      currency: 'TRY',
      estimated_uses_per_month: numericUses,
      estimated_lifespan_months: numericLifespan,
      ai_verdict: aiResult?.verdict ?? null,
      ai_reasoning: aiResult?.reasoning ?? null,
      cost_per_use_estimate: estimatedCpu,
      status,
    });
    setBusy(false);
    if (error) {
      Alert.alert('Ürün kaydedilemedi', error.message);
      return;
    }
    Alert.alert('Kaydedildi', status === 'owned' ? 'Ürün envantere eklendi.' : 'Ürün kararı kaydedildi.');
    router.replace('/(tabs)');
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 28, fontWeight: '800' }}>Ürünü Değerlendir</Text>
      <Text>Ürün adı (opsiyonel)</Text>
      <TextInput value={name} onChangeText={setName} style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, padding: 14 }} />
      <Text>Fiyat (TRY)</Text>
      <TextInput value={price} onChangeText={setPrice} keyboardType="decimal-pad"
        style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, padding: 14 }} />
      <Text>Aylık tahmini kullanım</Text>
      <TextInput value={monthlyUses} onChangeText={setMonthlyUses} keyboardType="number-pad"
        style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, padding: 14 }} />
      <Text>Tahmini ömür (ay)</Text>
      <TextInput value={lifespan} onChangeText={setLifespan} keyboardType="number-pad"
        style={{ borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, padding: 14 }} />
      <Pressable onPress={pickImage} style={{ borderWidth: 1, borderColor: '#0f766e', borderRadius: 12, padding: 14 }}>
        <Text style={{ color: '#0f766e', textAlign: 'center' }}>{imageBase64 ? 'Fotoğraf seçildi' : 'Fotoğraf seç'}</Text>
      </Pressable>
      <Pressable disabled={busy} onPress={() => analyze('owned')} style={{ backgroundColor: '#0f766e', borderRadius: 12, padding: 15 }}>
        <Text style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>Aldım, Envantere Ekle</Text>
      </Pressable>
      <Pressable disabled={busy} onPress={() => analyze('deferred')} style={{ borderWidth: 1, borderColor: '#64748b', borderRadius: 12, padding: 15 }}>
        <Text style={{ color: '#334155', textAlign: 'center', fontWeight: '700' }}>Sonra Karar Ver</Text>
      </Pressable>
      <Pressable disabled={busy} onPress={() => analyze('skipped')} style={{ borderWidth: 1, borderColor: '#dc2626', borderRadius: 12, padding: 15 }}>
        <Text style={{ color: '#dc2626', textAlign: 'center', fontWeight: '700' }}>Vazgeçtim</Text>
      </Pressable>
    </ScrollView>
  );
}
