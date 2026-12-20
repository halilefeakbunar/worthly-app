import { useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ImageSourcePropType, TextInputProps } from 'react-native';
import { Asset } from 'expo-asset';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { ArrowLeft, ArrowRight, Camera, Check, ImagePlus, Sparkles } from 'lucide-react-native';
import { ScreenContainer } from '../../components/ScreenContainer';
import {
  calculateCostPerUse,
  isAnalysisResult,
  isComparisonResult,
  parseAnalysisInputs,
  parsePrice,
  type AnalysisResult,
  type ComparisonResult,
} from '../../lib/analysis';
import { demoProducts, type DemoProduct } from '../../lib/demoProducts';
import { supabase } from '../../lib/supabase';
import { colors } from '../../lib/theme';
import type { ProductStatus, VerdictType } from '../../types/database';

const verdictLabels: Record<VerdictType, string> = {
  worth_it: 'Değer',
  reasonable: 'Makul',
  rethink: 'Tekrar düşün',
};

const verdictColors: Record<VerdictType, string> = {
  worth_it: colors.primary,
  reasonable: colors.warning,
  rethink: colors.danger,
};

function isResponseError(value: unknown): value is Error & { context: Response } {
  return value instanceof Error &&
    'context' in value &&
    value.context instanceof Response;
}

async function getAnalysisErrorMessage(error: unknown) {
  if (isResponseError(error)) {
    const body: unknown = await error.context.clone().json().catch(() => null);
    if (typeof body === 'object' && body !== null && 'error' in body) {
      if (body.error === 'Server configuration missing') {
        return 'Yerel AI yapılandırması eksik. Gemini anahtarı Supabase Edge Function’a eklenmeli.';
      }
      if (body.error === 'Unauthorized') {
        return 'Oturum doğrulanamadı. Tekrar giriş yap.';
      }
    }
    if (typeof body === 'object' && body !== null && 'providerStatus' in body) {
      const status = body.providerStatus;
      if (typeof status === 'number') {
        if (status === 429) return 'Gemini ücretsiz kullanım kotası veya hız sınırına ulaştı (429).';
        return `Gemini isteği başarısız oldu (${status}).`;
      }
    }
  }
  return error instanceof Error ? error.message : 'AI analizi tamamlanamadı.';
}

async function loadDemoImage(moduleId: number) {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();

  if (Platform.OS === 'web') {
    const response = await fetch(asset.uri);
    if (!response.ok) throw new Error('Örnek ürün görseli yüklenemedi.');
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    return btoa(binary);
  }

  if (!asset.localUri) throw new Error('Örnek ürün görseli cihazda bulunamadı.');
  const fileSystem = await import('expo-file-system/legacy');
  return fileSystem.readAsStringAsync(asset.localUri, { encoding: 'base64' });
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: TextInputProps['keyboardType'];
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#97A29B"
        keyboardType={keyboardType}
        style={styles.input}
      />
    </View>
  );
}

export default function ScanScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [monthlyUses, setMonthlyUses] = useState('4');
  const [lifespan, setLifespan] = useState('12');
  const [imageBase64, setImageBase64] = useState<string | undefined>();
  const [imagePreview, setImagePreview] = useState<ImageSourcePropType>();
  const [selectedDemoId, setSelectedDemoId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [comparisonError, setComparisonError] = useState<string | null>(null);
  const [comparisonBusy, setComparisonBusy] = useState(false);
  const [reviewName, setReviewName] = useState('');
  const [reviewPrice, setReviewPrice] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);

  async function chooseDemo(product: DemoProduct) {
    setBusy(true);
    setSelectedDemoId(product.id);
    setName(product.name);
    setPrice(product.price);
    setMonthlyUses(product.monthlyUses);
    setLifespan(product.lifespan);
    setImagePreview(product.image);
    setAnalysis(null);
    setAnalysisError(null);
    setReviewing(false);
    try {
      setImageBase64(await loadDemoImage(product.image));
    } catch (error) {
      setSelectedDemoId(null);
      setImageBase64(undefined);
      setImagePreview(undefined);
      Alert.alert('Örnek görsel yüklenemedi', error instanceof Error ? error.message : 'Bilinmeyen bir hata oluştu.');
    } finally {
      setBusy(false);
    }
  }

  async function pickImage() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.6,
      });
      if (!result.canceled) {
        const base64 = result.assets[0].base64 ?? undefined;
        setSelectedDemoId(null);
        setImageBase64(base64);
        setImagePreview({ uri: result.assets[0].uri });
        setAnalysis(null);
        setAnalysisError(null);
        setComparison(null);
        setComparisonError(null);
        if (reviewing && base64) {
          await analyzeReviewImage(base64);
        }
      }

      async function analyzeReviewImage(base64: string) {
        const numericPrice = parsePrice(reviewPrice);
        const numericUses = Number(monthlyUses);
        const numericLifespan = Number(lifespan);
        if (!Number.isFinite(numericPrice) || numericPrice <= 0 ||
          !Number.isInteger(numericUses) || numericUses <= 0 ||
          !Number.isInteger(numericLifespan) || numericLifespan <= 0) {
          setAnalysisError('Fotoğraf tanıma için geçerli fiyat, kullanım ve ömür bilgisi gerekli.');
          return;
        }

        setBusy(true);
        try {
          const { data, error } = await supabase.functions.invoke('analyze-product', {
            body: {
              price: numericPrice,
              currency: 'TRY',
              estimated_uses_per_month: numericUses,
              estimated_lifespan_months: numericLifespan,
              image_base64: base64,
            },
          });
          if (error) throw error;
          if (!isAnalysisResult(data)) throw new Error('AI yanıtı beklenen biçimde değil.');
          setAnalysis(data);
          setReviewName((current) => current.trim() || data.product_name);
        } catch (error) {
          setAnalysisError(await getAnalysisErrorMessage(error));
        } finally {
          setBusy(false);
        }
      }
    } catch (error) {
      Alert.alert('Fotoğraf seçilemedi', error instanceof Error ? error.message : 'Galeri açılamadı.');
    }
  }

  async function prepareReview() {
    const inputs = parseAnalysisInputs(price, monthlyUses, lifespan);
    if (!inputs) {
      Alert.alert('Bilgileri kontrol et', 'Fiyat pozitif olmalı; kullanım ve ömür değerleri tanımlı sınırlar içinde tam sayı olmalı.');
      return;
    }
    const { price: numericPrice, monthlyUses: numericUses, lifespan: numericLifespan } = inputs;

    setBusy(true);
    setAnalysis(null);
    setAnalysisError(null);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) {
        router.replace('/(auth)/login');
        return;
      }

      let result: AnalysisResult | null = null;
      let errorMessage: string | null = null;
      if (imageBase64) {
        try {
          const { data, error } = await supabase.functions.invoke('analyze-product', {
            body: {
              price: numericPrice,
              currency: 'TRY',
              estimated_uses_per_month: numericUses,
              estimated_lifespan_months: numericLifespan,
              image_base64: imageBase64,
            },
          });
          if (error) throw error;
          if (!isAnalysisResult(data)) throw new Error('AI yanıtı beklenen biçimde değil.');
          result = data;
        } catch (error) {
          errorMessage = await getAnalysisErrorMessage(error);
        }
      }

      setAnalysis(result);
      setAnalysisError(errorMessage);
      setReviewName(name.trim() || result?.product_name || '');
      setReviewPrice(String(numericPrice));
      setReviewing(true);
    } catch (error) {
      Alert.alert('Değerlendirme başlatılamadı', error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu.');
    } finally {
      setBusy(false);
    }
  }

  async function save(status: ProductStatus) {
    if (selectedDemoId) {
      Alert.alert('Test ürünü kaydedilemez', 'Örnek görseller yalnızca AI denemesi içindir; envanterine eklenmez.');
      return;
    }

    const confirmedPrice = parsePrice(reviewPrice);
    const confirmedName = reviewName.trim();
    if (!Number.isFinite(confirmedPrice) || confirmedPrice <= 0 || confirmedPrice > 100_000_000) {
      Alert.alert('Fiyatı kontrol et', 'Kaydetmeden önce geçerli bir fiyat gir.');
      return;
    }
    if (!confirmedName || confirmedName.length > 120) {
      Alert.alert('Ürün adını kontrol et', 'Ürün adı 1–120 karakter arasında olmalı.');
      return;
    }

    setBusy(true);
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData.user) {
        router.replace('/(auth)/login');
        return;
      }

      const estimatedCostPerUse = calculateCostPerUse(
        confirmedPrice,
        Number(monthlyUses),
        Number(lifespan),
      );
      const { error } = await supabase.from('products').insert({
        user_id: userData.user.id,
        name: confirmedName,
        category: analysis?.category ?? null,
        price: confirmedPrice,
        currency: 'TRY',
        estimated_uses_per_month: Number(monthlyUses),
        estimated_lifespan_months: Number(lifespan),
        ai_verdict: analysis?.verdict ?? null,
        ai_reasoning: analysis?.reasoning ?? null,
        cost_per_use_estimate: estimatedCostPerUse,
        status,
      });
      if (error) throw error;

      Alert.alert('Kaydedildi', status === 'owned'
        ? 'Ürün envantere eklendi.'
        : status === 'deferred' ? 'Ürün daha sonra karar vermek üzere kaydedildi.' : 'Kararın kaydedildi.');
      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Ürün kaydedilemedi', error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu.');
    } finally {
      setBusy(false);
    }
  }

  async function compareAlternatives() {
    const currentPrice = parsePrice(reviewPrice);
    const productName = reviewName.trim();
    if (!productName || !Number.isFinite(currentPrice) || currentPrice <= 0) {
      setComparisonError('Alternatif araması için ürün adı ve geçerli fiyat gerekli.');
      return;
    }

    setComparisonBusy(true);
    setComparison(null);
    setComparisonError(null);
    try {
      const { data, error } = await supabase.functions.invoke('compare-products', {
        body: {
          product_name: productName,
          category: analysis?.category ?? null,
          current_price: currentPrice,
          currency: 'TRY',
        },
      });
      if (error) throw error;
      if (!isComparisonResult(data)) throw new Error('Karşılaştırma yanıtı beklenen biçimde değil.');
      setComparison(data);
    } catch (error) {
      setComparisonError(await getAnalysisErrorMessage(error));
    } finally {
      setComparisonBusy(false);
    }
  }

  function resetForm() {
    setReviewing(false);
    setSelectedDemoId(null);
    setImageBase64(undefined);
    setImagePreview(undefined);
    setAnalysis(null);
    setAnalysisError(null);
    setComparison(null);
    setComparisonError(null);
    setComparisonBusy(false);
    setName('');
    setPrice('');
    setMonthlyUses('4');
    setLifespan('12');
  }

  if (reviewing) {
    const estimatedCostPerUse = calculateCostPerUse(
      parsePrice(reviewPrice),
      Number(monthlyUses),
      Number(lifespan),
    );

    return (
      <ScreenContainer>
        <Pressable onPress={() => setReviewing(false)} style={styles.backButton}>
          <ArrowLeft color={colors.primary} size={17} />
          <Text style={styles.backText}>Bilgileri düzenle</Text>
        </Pressable>
        <View style={styles.headingBlock}>
          <Text style={styles.eyebrow}>SON BİR KONTROL</Text>
          <Text style={styles.title}>Karar senin.</Text>
          <Text style={styles.subtitle}>Kaydetmeden önce ürün adını ve fiyatı doğrula.</Text>
        </View>

        {selectedDemoId && (
          <View style={styles.demoNotice}>
            <Sparkles color={colors.primary} size={17} />
            <Text style={styles.demoNoticeText}>Bu bir AI görsel testi. Hiçbir ürün hesabına kaydedilmeyecek.</Text>
          </View>
        )}
        <Pressable
          disabled={busy}
          onPress={() => void pickImage()}
          style={({ pressed }) => [styles.photoCard, pressed && styles.pressed, busy && styles.disabled]}
        >
          {imagePreview ? (
            <Image source={imagePreview} resizeMode="contain" style={styles.reviewImage} />
          ) : (
            <View style={styles.photoPlaceholder}>
              <ImagePlus color={colors.primary} size={24} />
            </View>
          )}
          <View style={styles.photoCopy}>
            <Text style={styles.photoTitle}>{imagePreview ? 'Fotoğrafı değiştir' : 'Ürün fotoğrafı ekle'}</Text>
            <Text style={styles.photoCaption}>
              Fotoğraf eklenirse ürün tanınır ve daha ucuz seçenekler aranabilir.
            </Text>
          </View>
        </Pressable>
        {analysisError && (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>AI analizi tamamlanamadı</Text>
            <Text style={styles.errorText}>{analysisError} Bilgileri yine de manuel olarak gözden geçirebilirsin.</Text>
          </View>
        )}
        {!imageBase64 && (
          <View style={styles.infoCard}>
            <Text style={styles.infoText}>Fotoğraf eklenmedi; bu değerlendirme AI kullanmadan, girdiğin bilgilere göre hazırlanıyor.</Text>
          </View>
        )}
        {analysis && (
          <View style={[styles.resultCard, { borderLeftColor: verdictColors[analysis.verdict] }]}>
            <View style={styles.resultTopline}>
              <View style={[styles.resultBadge, { backgroundColor: `${verdictColors[analysis.verdict]}18` }]}>
                <Text style={[styles.resultBadgeText, { color: verdictColors[analysis.verdict] }]}>
                  {verdictLabels[analysis.verdict]}
                </Text>
              </View>
              <Text style={styles.resultCaption}>WORTHLY AI</Text>
            </View>
            <Text style={styles.resultName}>{analysis.product_name}</Text>
            <Text style={styles.resultText}>{analysis.reasoning}</Text>
          </View>
        )}

        {imageBase64 && (
          <View style={styles.comparisonCard}>
            <Text style={styles.comparisonTitle}>Daha ucuz seçenekleri ara</Text>
            <Text style={styles.comparisonCaption}>
              Güncel internet ilanlarını kaynak bağlantılarıyla kontrol eder. Fiyat ve kaynak doğrulaması kullanıcıya bırakılır.
            </Text>
            <Pressable
              disabled={comparisonBusy}
              onPress={() => void compareAlternatives()}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed, comparisonBusy && styles.disabled]}
            >
              <Text style={styles.secondaryButtonText}>
                {comparisonBusy ? 'İlanlar aranıyor…' : 'İnternetteki seçenekleri ara'}
              </Text>
            </Pressable>
            {comparisonError && <Text style={styles.errorText}>{comparisonError}</Text>}
            {comparison?.alternatives.map((item) => (
              <Pressable
                key={`${item.source_url}-${item.price}`}
                onPress={() => void Linking.openURL(item.source_url)}
                style={styles.alternativeRow}
              >
                <View style={styles.alternativeCopy}>
                  <Text style={styles.alternativeName}>{item.name}</Text>
                  <Text style={styles.alternativeSource}>{item.source_title}</Text>
                </View>
                <Text style={styles.alternativePrice}>{item.price.toFixed(2)} ₺</Text>
              </Pressable>
            ))}
            {comparison && comparison.alternatives.length === 0 && (
              <Text style={styles.comparisonEmpty}>Daha ucuz doğrulanmış bir seçenek bulunamadı.</Text>
            )}
          </View>
        )}

        <View style={styles.formCard}>
          <Field label="Ürün adı" value={reviewName} onChangeText={setReviewName} placeholder="Örn. Kahve makinesi" />
          <Field label="Kaydedilecek fiyat (₺)" value={reviewPrice} onChangeText={setReviewPrice} keyboardType="decimal-pad" />
          {analysis?.detected_price !== null && analysis && (
            <View style={styles.detectedPrice}>
              <Text style={styles.detectedPriceText}>
                Görselde okunan fiyat: {analysis.detected_price?.toFixed(2) ?? 'Belirlenemedi'} ₺
              </Text>
              {analysis.detected_price !== null && (
                <Pressable onPress={() => setReviewPrice(String(analysis.detected_price))}>
                  <Text style={styles.usePriceText}>Tahmini kullan</Text>
                </Pressable>
              )}
            </View>
          )}
          <View style={styles.costEstimate}>
            <Text style={styles.costLabel}>TAHMİNİ KULLANIM MALİYETİ</Text>
            <Text style={styles.costValue}>
              {Number.isFinite(estimatedCostPerUse) ? `${estimatedCostPerUse.toFixed(2)} ₺ / kullanım` : '—'}
            </Text>
          </View>
        </View>

        {selectedDemoId ? (
          <Pressable
            onPress={resetForm}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>Başka bir ürün dene</Text>
            <ArrowRight color={colors.accent} size={18} />
          </Pressable>
        ) : (
          <View style={styles.saveActions}>
            <Pressable
              disabled={busy}
              onPress={() => void save('owned')}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, busy && styles.disabled]}
            >
              <Text style={styles.primaryButtonText}>Aldım, envantere ekle</Text>
              <Check color={colors.accent} size={18} />
            </Pressable>
            <Pressable disabled={busy} onPress={() => void save('deferred')} style={styles.secondaryButton}>
              <Text style={styles.secondaryButtonText}>Sonra karar ver</Text>
            </Pressable>
            <Pressable disabled={busy} onPress={() => void save('skipped')} style={styles.textButton}>
              <Text style={styles.textButtonText}>Vazgeçtim</Text>
            </Pressable>
          </View>
        )}
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.headingBlock}>
        <Text style={styles.eyebrow}>BİR DURAKLA, DAHA İYİ SEÇ</Text>
        <Text style={styles.title}>Almaya değer mi?</Text>
        <Text style={styles.subtitle}>Ürünü tanı, kullanımını düşün; sana uygun kararı birlikte değerlendirelim.</Text>
      </View>

      <View style={styles.demoSection}>
        <View style={styles.sectionHeading}>
          <View style={styles.sectionIcon}><Sparkles color={colors.primary} size={17} /></View>
          <View style={styles.sectionCopy}>
            <Text style={styles.sectionTitle}>Örnek ürünlerle dene</Text>
            <Text style={styles.sectionCaption}>AI analizini örnek görsellerle test et</Text>
          </View>
          <Text style={styles.demoTag}>TEST</Text>
        </View>
        <View style={styles.demoGrid}>
          {demoProducts.map((product) => (
            <Pressable
              key={product.id}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={`${product.name} örnek görselini seç`}
              onPress={() => void chooseDemo(product)}
              style={({ pressed }) => [
                styles.demoCard,
                selectedDemoId === product.id && styles.demoCardSelected,
                pressed && styles.pressed,
                busy && selectedDemoId !== product.id && styles.disabled,
              ]}
            >
              <View style={styles.demoImageWrap}>
                <Image source={product.image} resizeMode="contain" style={styles.demoImage} />
                {selectedDemoId === product.id && <View style={styles.selectedCheck}><Check color={colors.surface} size={14} /></View>}
              </View>
              <Text style={styles.demoName} numberOfLines={1}>{product.name}</Text>
              <Text style={styles.demoCategory}>{product.category} · test fiyatı</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.disclaimer}>Örnek fiyatlar yalnızca test içindir; görseller hesaba kaydedilmez.</Text>
      </View>

      <View style={styles.formCard}>
        <View style={styles.formTitleRow}>
          <Text style={styles.formTitle}>Ürün bilgileri</Text>
          {selectedDemoId && <Text style={styles.selectedLabel}>ÖRNEK SEÇİLDİ</Text>}
        </View>
        <Field label="Ürün adı (isteğe bağlı)" value={name} onChangeText={setName} placeholder="Örn. Kablosuz süpürge" />
        <Field label="Fiyat (₺)" value={price} onChangeText={setPrice} placeholder="0" keyboardType="decimal-pad" />
        <View style={styles.fieldRow}>
          <View style={styles.fieldColumn}>
            <Field label="Aylık kullanım" value={monthlyUses} onChangeText={setMonthlyUses} keyboardType="number-pad" />
          </View>
          <View style={styles.fieldColumn}>
            <Field label="Ömür (ay)" value={lifespan} onChangeText={setLifespan} keyboardType="number-pad" />
          </View>
        </View>

        <Pressable
          onPress={() => void pickImage()}
          style={({ pressed }) => [styles.photoButton, pressed && styles.pressed]}
        >
          {imagePreview ? <Image source={imagePreview} style={styles.photoPreview} /> : <View style={styles.photoIcon}><ImagePlus color={colors.primary} size={18} /></View>}
          <View style={styles.photoCopy}>
            <Text style={styles.photoTitle}>{imagePreview ? 'Ürün fotoğrafı seçildi' : 'Ürün fotoğrafı ekle'}</Text>
            <Text style={styles.photoCaption}>{imagePreview ? 'Değiştirmek için dokun' : 'İsteğe bağlı · Galerinden seç'}</Text>
          </View>
          <Camera color={colors.muted} size={18} />
        </Pressable>

        <View style={styles.privacyNote}>
          <Text style={styles.privacyText}>Fotoğraf yalnızca analiz için gönderilir. Kaydetmeden önce tüm bilgileri sen gözden geçirirsin.</Text>
        </View>
        <Pressable
          disabled={busy}
          onPress={() => void prepareReview()}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, busy && styles.disabled]}
        >
          <Text style={styles.primaryButtonText}>
            {busy ? 'Hazırlanıyor…' : imageBase64 ? 'AI ile değerlendir' : 'Bilgileri gözden geçir'}
          </Text>
          <ArrowRight color={colors.accent} size={18} />
        </Pressable>
      </View>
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
  demoSection: {
    gap: 13,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
  },
  sectionCopy: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  sectionCaption: {
    color: colors.muted,
    fontSize: 10,
  },
  demoTag: {
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.accent,
    color: colors.primaryDark,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  demoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  demoCard: {
    flexGrow: 1,
    flexBasis: '47%',
    minWidth: '47%',
    overflow: 'hidden',
    padding: 8,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 17,
    backgroundColor: colors.surface,
  },
  demoCardSelected: {
    borderColor: colors.primary,
    borderWidth: 2,
    padding: 7,
  },
  demoImageWrap: {
    position: 'relative',
  },
  demoImage: {
    width: '100%',
    height: 92,
    borderRadius: 11,
    backgroundColor: colors.background,
  },
  selectedCheck: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  demoName: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 8,
  },
  demoCategory: {
    color: colors.muted,
    fontSize: 9,
    marginTop: 3,
  },
  disclaimer: {
    color: colors.muted,
    fontSize: 10,
    lineHeight: 14,
  },
  formCard: {
    gap: 14,
    padding: 17,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 22,
    backgroundColor: colors.surface,
  },
  formTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  formTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '800',
  },
  selectedLabel: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  fieldGroup: {
    flex: 1,
    gap: 7,
  },
  fieldLabel: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: '700',
  },
  input: {
    minHeight: 47,
    paddingHorizontal: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#FBFCF9',
    color: colors.ink,
    fontSize: 13,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 11,
  },
  fieldColumn: {
    flex: 1,
  },
  photoButton: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#C8D2C9',
    borderRadius: 14,
    backgroundColor: '#FAFBF7',
  },
  photoIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
  },
  photoPreview: {
    width: 42,
    height: 42,
    borderRadius: 11,
  },
  photoCopy: {
    flex: 1,
    gap: 3,
  },
  photoTitle: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: '800',
  },
  photoCaption: {
    color: colors.muted,
    fontSize: 10,
  },
  privacyNote: {
    paddingHorizontal: 2,
  },
  privacyText: {
    color: colors.muted,
    fontSize: 10,
    lineHeight: 15,
  },
  primaryButton: {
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
    fontSize: 12,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.55,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingVertical: 2,
  },
  backText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  demoNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 13,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
  },
  demoNoticeText: {
    flex: 1,
    color: colors.primaryDark,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600',
  },
  reviewImage: {
    width: 74,
    height: 74,
    borderRadius: 14,
    backgroundColor: colors.surface,
  },
  photoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  photoPlaceholder: {
    width: 74,
    height: 74,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  errorCard: {
    gap: 5,
    padding: 14,
    borderRadius: 15,
    backgroundColor: '#FCEDEA',
  },
  errorTitle: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '800',
  },
  errorText: {
    color: '#713B36',
    fontSize: 11,
    lineHeight: 16,
  },
  infoCard: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
  },
  infoText: {
    color: colors.primaryDark,
    fontSize: 11,
    lineHeight: 16,
  },
  resultCard: {
    gap: 9,
    padding: 16,
    borderLeftWidth: 4,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  resultTopline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
  },
  resultBadgeText: {
    fontSize: 10,
    fontWeight: '900',
  },
  resultCaption: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  resultName: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '800',
  },
  resultText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  comparisonCard: {
    gap: 12,
    padding: 16,
    borderRadius: 17,
    backgroundColor: colors.surface,
  },
  comparisonTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  comparisonCaption: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  alternativeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderRadius: 13,
    backgroundColor: colors.accentSoft,
  },
  alternativeCopy: {
    flex: 1,
    gap: 3,
  },
  alternativeName: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  alternativeSource: {
    color: colors.muted,
    fontSize: 10,
  },
  alternativePrice: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '900',
  },
  comparisonEmpty: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  detectedPrice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detectedPriceText: {
    color: colors.muted,
    fontSize: 11,
  },
  usePriceText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  costEstimate: {
    gap: 5,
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
    color: colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  saveActions: {
    gap: 9,
  },
  secondaryButton: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 13,
    backgroundColor: colors.surface,
  },
  secondaryButtonText: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  textButton: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textButtonText: {
    color: colors.danger,
    fontSize: 11,
    fontWeight: '700',
  },
});
