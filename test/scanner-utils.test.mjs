import assert from 'node:assert/strict';
import test from 'node:test';
import { dominantMarketDate, recentHighs, reconcileDailyQuote, tradingDate } from '../scanner-utils.mjs';

test('각 기간의 시작 월요일부터 전고점을 집계하고 기간 밖의 봉은 제외한다', () => {
  const daily = [
    { date: '20260102', high: 9500 },
    { date: '20260105', high: 8000 },
    { date: '20260605', high: 6500 },
    { date: '20260608', high: 4500 },
    { date: '20260814', high: 3600 },
    { date: '20260817', high: 3100 },
    { date: '20261230', high: 3050, close: 3000 },
    { date: '20261231', high: 9900 }
  ];
  assert.deepEqual(recentHighs(daily, '2026-12-30'), {
    high20: 3100, high30: 4500, priorHigh20: 3100, priorHigh30: 4500, priorHigh52: 8000, sessionHigh: 3050
  });
});

test('월요일 장중에 전고점에 닿거나 돌파해도 비교 기준은 직전 거래일까지의 고가다', () => {
  for (const sessionHigh of [1000, 1050]) {
    const daily = [
      { date: '20260814', high: 1100 }, // 20주 구간에서 제외되는 금요일
      { date: '20261224', high: 1000 },
      { date: '20261228', high: sessionHigh, close: 980 }
    ];
    assert.deepEqual(recentHighs(daily, '20261228'), {
      high20: sessionHigh, high30: 1100, priorHigh20: 1000, priorHigh30: 1100,
      priorHigh52: 1100, sessionHigh
    });
  }
});

test('상장 첫날에는 당일 고가만 있고 비교할 전고점은 없다', () => {
  assert.deepEqual(recentHighs([{ date: '20261230', high: 500 }], '20261230'), {
    high20: 500, high30: 500, priorHigh20: null, priorHigh30: null, priorHigh52: null, sessionHigh: 500
  });
});

test('유효하지 않은 과거 고가는 제외하고 당일 고가가 없으면 미판정한다', () => {
  const daily = [
    { date: '20261228', high: 450 },
    { date: '20261229', high: Infinity },
    { date: '20261230', high: 500 }
  ];
  assert.deepEqual(recentHighs(daily, '20261230'), {
    high20: 500, high30: 500, priorHigh20: 450, priorHigh30: 450, priorHigh52: 450, sessionHigh: 500
  });
  assert.equal(recentHighs(daily, '20261231'), null);
  for (const invalidHigh of [0, -1, NaN, Infinity]) {
    assert.equal(recentHighs([...daily, { date: '20261231', high: invalidHigh, close: 520 }], '20261231'), null);
  }
});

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
