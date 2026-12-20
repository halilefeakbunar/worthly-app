import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateCostPerUse,
  isAnalysisResult,
  isComparisonResult,
  parseAnalysisInputs,
  parsePrice,
} from './analysis.ts';

test('parsePrice supports Turkish and decimal notation', () => {
  assert.equal(parsePrice('1.234,56'), 1234.56);
  assert.equal(parsePrice('1234.56'), 1234.56);
  assert.equal(parsePrice(' 5 490 '), 5490);
});

test('parseAnalysisInputs enforces product input boundaries', () => {
  assert.deepEqual(parseAnalysisInputs('5.490,50', '4', '12'), {
    price: 5490.5,
    monthlyUses: 4,
    lifespan: 12,
  });
  assert.equal(parseAnalysisInputs('0', '4', '12'), null);
  assert.equal(parseAnalysisInputs('100000001', '4', '12'), null);
  assert.equal(parseAnalysisInputs('5490', '4.5', '12'), null);
  assert.equal(parseAnalysisInputs('5490', '4', '1201'), null);
});

test('isAnalysisResult accepts valid AI responses and rejects malformed values', () => {
  const valid = {
    product_name: 'Kahve makinesi',
    category: 'Mutfak',
    detected_price: null,
    verdict: 'reasonable',
    reasoning: 'Kullanım varsayımlarına göre makul görünüyor.',
  };
  assert.equal(isAnalysisResult(valid), true);
  assert.equal(isAnalysisResult({ ...valid, detected_price: 0 }), false);
  assert.equal(isAnalysisResult({ ...valid, verdict: 'unknown' }), false);
  assert.equal(isAnalysisResult({ ...valid, reasoning: '   ' }), false);
  assert.equal(isAnalysisResult(null), false);
});

test('calculateCostPerUse calculates the expected estimate', () => {
  assert.equal(calculateCostPerUse(5490, 45, 48), 5490 / (45 * 48));
});

test('isComparisonResult validates source-linked alternatives', () => {
  const valid = {
    alternatives: [{
      name: 'Aynı ürün',
      price: 1200,
      currency: 'TRY',
      source_url: 'https://example.com/product',
      source_title: 'Örnek ilan',
    }],
    searched_at: '2026-12-20T12:00:00.000Z',
  };
  assert.equal(isComparisonResult(valid), true);
  assert.equal(isComparisonResult({ ...valid, alternatives: [{ ...valid.alternatives[0], source_url: 'http://example.com' }] }), false);
  assert.equal(isComparisonResult({ ...valid, alternatives: [{ ...valid.alternatives[0], price: 0 }] }), false);
});
