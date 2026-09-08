import assert from 'node:assert/strict';
import test from 'node:test';
import { dominantMarketDate, reconcileDailyQuote, tradingDate } from '../scanner-utils.mjs';

test('날짜 문자열에서 실제 거래일만 정규화한다', () => {
  assert.equal(tradingDate('2026-09-08T15:30:00+09:00'), '2026-09-08');
  assert.equal(tradingDate('20260907'), '2026-09-07');
});

test('목록 가격보다 최신 일봉 종가를 현재가로 사용한다', () => {
  const result = reconcileDailyQuote({
    price: 10_000, change: 0, changeRate: 0, volume: 1, marketCap: 100_000_000_000,
    tradedAt: '2026-09-07T16:00:00+09:00'
  }, [
    { localTradedAt: '2026-09-07', closePrice: '10,000', accumulatedTradingVolume: '140,000' },
    { localTradedAt: '2026-09-08', closePrice: '10,500', accumulatedTradingVolume: '220,000' }
  ]);

  assert.equal(result.price, 10_500);
  assert.equal(result.tradedAt, '2026-09-08');
  assert.equal(result.change, 500);
  assert.equal(result.changeRate, 5);
  assert.equal(result.volume, 140_000);
  assert.equal(result.todayVolume, 220_000);
  assert.equal(result.volumeDate, '2026-09-07');
  assert.equal(result.marketCap, 105_000_000_000);
});

test('가장 많은 종목이 가리키는 날짜를 시장 시세일로 선택한다', () => {
  assert.deepEqual(dominantMarketDate([
    { tradedAt: '2026-09-08T16:00:00+09:00' },
    { tradedAt: '2026-09-08' },
    { tradedAt: '2026-09-05' }
  ]), { marketDate: '2026-09-08', marketDateStockCount: 2 });
});
