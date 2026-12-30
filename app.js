const $ = id => document.getElementById(id);
let all = [], visible = [], sort = { key: 'distanceFromHigh', dir: -1 };
const periodInputs = document.querySelectorAll('input[name="weeks"]');
const modeInputs = document.querySelectorAll('input[name="mode"]');
const selectedWeeks = () => Number(document.querySelector('input[name="weeks"]:checked').value);
let snapshotTime = '', marketDate = '';
const hosted = location.hostname.endsWith('github.io');
const fmt = n => Number(n).toLocaleString('ko-KR');
const eok = won => `${fmt(Math.round(won / 100_000_000))}억`;
const compact = won => won >= 1e12 ? `${(won/1e12).toFixed(1)}조` : `${Math.round(won/1e8)}억`;

function candleChart(daily, large=false, periodHigh=0, weeks=52, breakout=false) {
  const count=large?300:20, data = (daily || []).filter(d => d.high && d.low).slice(0, count);
  if (!large) data.reverse();
  if (!data.length) return '<span class="chart-empty">갱신 필요</span>';
  const W=large?840:142,H=large?320:42,left=large?68:3,right=large?12:3,topPad=large?12:3,bottom=large?18:3;
  const rawMax=Math.max(...data.map(d=>d.high),periodHigh||0), rawMin=Math.min(...data.map(d=>d.low));
  const margin=(rawMax-rawMin)*.04, max=rawMax+margin, min=Math.max(0,rawMin-margin);
  const y=v=>topPad+(max-v)/Math.max(1,max-min)*(H-topPad-bottom), step=(W-left-right)/data.length, bw=Math.max(large?1:2,step*.64);
  const candles=data.map((d,i)=>{const x=left+step*i+step/2, up=d.close>=d.open, c=up?'#eb4a58':'#3979d1', yo=y(d.open),yc=y(d.close), bodyTop=Math.min(yo,yc), h=Math.max(1,Math.abs(yo-yc));return `<line x1="${x.toFixed(1)}" y1="${y(d.high).toFixed(1)}" x2="${x.toFixed(1)}" y2="${y(d.low).toFixed(1)}" stroke="${c}" stroke-width="1"/><rect x="${(x-bw/2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${c}" rx=".5"/>`}).join('');
  let guides='';
  if(large){guides=Array.from({length:6},(_,i)=>{const value=max-(max-min)*i/5,py=y(value);return `<line x1="${left}" y1="${py.toFixed(1)}" x2="${W-right}" y2="${py.toFixed(1)}" stroke="#29405c" stroke-width="1"/><text x="${left-7}" y="${(py+3).toFixed(1)}" text-anchor="end" fill="#9fb0c5" font-size="10">${Math.round(value).toLocaleString('ko-KR')}</text>`}).join('');if(periodHigh){const hy=y(periodHigh);guides+=`<line x1="${left}" y1="${hy.toFixed(1)}" x2="${W-right}" y2="${hy.toFixed(1)}" stroke="#f5b942" stroke-width="1.5" stroke-dasharray="5 4"/><rect x="${W-142}" y="${(hy-15).toFixed(1)}" width="130" height="16" rx="4" fill="#f5b942"/><text x="${W-18}" y="${(hy-4).toFixed(1)}" text-anchor="end" fill="#17263b" font-size="10" font-weight="700">${weeks}주 ${breakout ? '전고점' : '최고'} ${Math.round(periodHigh).toLocaleString('ko-KR')}</text>`}}
  return `<svg class="candle-chart${large?' candle-chart-large':''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 ${data.length}거래일 일봉 차트">${guides}${candles}</svg>`;
}

async function load() {
  try {
    const res = await fetch((hosted ? './data/stocks.json' : '/api/stocks') + '?t=' + Date.now());
    if (!res.ok) throw new Error();
    const data = await res.json();
    all = data.stocks || [];
    snapshotTime = data.updatedAt || '';
    const fallbackMarketDate = all.map(s => String(s.tradedAt || '').slice(0, 10)).filter(Boolean).sort().at(-1);
    marketDate = data.marketDate || fallbackMarketDate;
    $('dataDate').textContent = marketDate ? `시세일 ${marketDate.replaceAll('-', '.')}` : '시세일 확인 불가';
    const generated = data.updatedAt ? new Date(data.updatedAt).toLocaleString('ko-KR', {
      timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'
    }) : '확인 불가';
    $('statusText').textContent = `${fmt(data.totalMarketStocks)}개 종목 · 파일 생성 ${generated}`;
    apply();
  } catch {
    $('statusText').textContent = '시세를 불러오지 못했습니다.';
    apply();
  }
}

function apply() {
  hideTooltip();
  const weeks = selectedWeeks();
  const breakout = $('breakout').checked;
  const maxD = Number($(breakout ? 'breakoutDistance' : 'distance').value);
  const highKey = `${breakout ? 'priorHigh' : 'high'}${weeks}`;
  // Compare in tenths of a percent so prices exactly on the lower bound are included.
  const minRatio = 1000 - Math.round(maxD * 10);
  const cap = Number($('cap').value) * 1e8;
  const vol = Number($('volume').value);
  const market = $('market').value;
  const q = $('search').value.trim().toLowerCase();
  $('highFilter').hidden = breakout;
  $('breakoutFilter').hidden = !breakout;
  $('sessionHeader').hidden = !breakout;
  $('highHeader').textContent = `${weeks}주 ${breakout ? '전고점' : '최고가'}`;
  $('distanceHeader').textContent = breakout ? '전고점 대비' : '고점 대비';
  $('nearLabel').textContent = `${weeks}주 ${breakout ? '전고점' : '고점'} 5% 이내`;
  if (breakout) {
    $('breakoutLabel').textContent = `${weeks}주 전고점 대비`;
    $('breakoutRange').textContent = `0% 미만 ~ -${maxD}%`;
    $('breakoutDistance').setAttribute('aria-valuetext', $('breakoutRange').textContent);
  } else {
    if (sort.key === 'sessionHigh') sort = { key: 'distanceFromHigh', dir: -1 };
    $('highLabel').textContent = `${weeks}주 최고가 대비`;
    $('distanceLabel').textContent = maxD ? `-${maxD}% 이상` : '신고가만';
    $('distance').setAttribute('aria-valuetext', $('distanceLabel').textContent);
  }

  visible = [];
  let missing = 0;
  for (const stock of all) {
    const periodHigh = stock[highKey];
    const validSession = !breakout || (marketDate && String(stock.tradedAt).slice(0, 10) === marketDate &&
      stock.price > 0 && stock.sessionHigh >= stock.price);
    if (!(periodHigh > 0) || !validSession) {
      missing++;
      continue;
    }
    if (breakout && stock.sessionHigh >= periodHigh) continue;
    if (stock.price * 1000 < periodHigh * minRatio || stock.marketCap < cap || stock.volume < vol) continue;
    if (market !== 'ALL' && market !== stock.market) continue;
    if (q && !stock.name.toLowerCase().includes(q) && !stock.code.toLowerCase().includes(q)) continue;
    const distanceFromHigh = (stock.price - periodHigh) * 100 / periodHigh;
    visible.push({ ...stock, periodHigh, distanceFromHigh });
  }

  const notes = [];
  if (breakout) {
    notes.push(`이번 주를 포함한 ${weeks}주 일봉에서 전 거래일까지의 최고가를 구해 당일 종가와 비교합니다. 장중에 이 가격에 닿거나 넘은 종목은 제외합니다.`);
  } else if (weeks !== 52) notes.push(`이번 주를 포함한 최근 ${weeks}주 장중 최고가 기준입니다. 신규 상장주는 상장일부터 계산합니다.`);
  if (missing) notes.push(`시세 자료가 부족한 ${fmt(missing)}종목은 제외했습니다.`);
  $('coverage').hidden = !notes.length;
  $('coverage').textContent = notes.join(' ');
  $('empty').textContent = !all.length ? '시세를 불러오지 못했습니다.' :
    missing === all.length ? `${weeks}주 고가는 다음 데이터 갱신 후 확인할 수 있습니다.` : '검색 조건에 맞는 종목이 없습니다.';
  visible.sort((a,b) => { const x=a[sort.key], y=b[sort.key]; return (typeof x==='string' ? x.localeCompare(y,'ko') : x-y) * sort.dir; });
  render(weeks, breakout);
}

function render(weeks, breakout) {
  $('matchCount').textContent = `${fmt(visible.length)}개`; $('nearCount').textContent = `${fmt(visible.filter(s=>s.distanceFromHigh>=-5).length)}개`;
  const avg = visible.length ? visible.reduce((a,s)=>a+s.price*s.volume,0)/visible.length : 0; $('avgValue').textContent = compact(avg); $('resultBadge').textContent = visible.length;
  $('empty').style.display = visible.length ? 'none' : 'block';
  $('rows').innerHTML = visible.map(s => `<tr>
    <td><div class="stock"><span class="ticker">${s.market==='KOSPI'?'KS':'KQ'}</span><div>${s.name}<small>${s.code} · ${s.market}</small></div></div></td>
    <td>${fmt(s.price)}원</td>
    <td class="${s.changeRate>=0?'up':'down'}">${s.changeRate>=0?'+':''}${s.changeRate.toFixed(2)}%</td>
    ${breakout ? `<td>${fmt(s.sessionHigh)}원</td>` : ''}
    <td>${fmt(s.periodHigh)}원</td>
    <td><span class="distance ${s.distanceFromHigh < -10?'mid':''}">${s.distanceFromHigh.toFixed(breakout ? 2 : 1)}%</span></td>
    <td>${fmt(s.volume)}</td><td>${eok(s.marketCap)}</td>
    <td class="chart-cell"><div class="chart chart-hover" data-code="${s.code}" data-name="${s.name}" data-high="${s.periodHigh}" data-weeks="${weeks}" title="마우스를 올리면 300봉 일봉">${candleChart(s.daily)}</div></td>
  </tr>`).join('');
}

let hoverTimer=0, hoverController=null;
function positionTooltip(e){const tip=$('chartTooltip'), gap=16, w=Math.min(880,innerWidth-24), h=390;let x=e.clientX+gap,y=e.clientY+gap;if(x+w>innerWidth-8)x=e.clientX-w-gap;if(y+h>innerHeight-8)y=Math.max(8,e.clientY-h-gap);tip.style.left=`${Math.max(8,x)}px`;tip.style.top=`${y}px`}
function hideTooltip() {
  clearTimeout(hoverTimer);
  hoverController?.abort();
  $('chartTooltip').classList.remove('show');
  $('chartTooltip').setAttribute('aria-hidden', 'true');
}

document.addEventListener('mouseover', event => {
  const el = event.target.closest?.('.chart-hover');
  if (!el || el.contains(event.relatedTarget)) return;
  hideTooltip();
  hoverTimer = setTimeout(async () => {
    const { code, name, weeks, high } = el.dataset;
    const breakout = $('breakout').checked;
    const tip = $('chartTooltip');
    $('chartTitle').textContent = `${name} · 300봉 일봉`;
    $('chartPeriod').textContent = '';
    $('chartLarge').className = 'chart-large-loading';
    $('chartLarge').textContent = '불러오는 중…';
    positionTooltip(event);
    tip.classList.add('show');
    tip.setAttribute('aria-hidden', 'false');
    hoverController = new AbortController();
    const { signal } = hoverController;
    try {
      const chartUrl = hosted
        ? `./data/charts/${code}.json?t=${encodeURIComponent(snapshotTime)}`
        : `/api/chart?code=${code}`;
      const response = await fetch(chartUrl, { signal });
      if (!response.ok) throw new Error('차트 요청 실패');
      const { daily } = await response.json();
      if (signal.aborted) return;
      $('chartLarge').className = '';
      $('chartLarge').innerHTML = candleChart(daily, true, Number(high), Number(weeks), breakout);
      if (daily.length) $('chartPeriod').textContent = `${daily[0].date} — ${daily.at(-1).date} · ${daily.length}봉`;
    } catch (error) {
      if (!signal.aborted) $('chartLarge').textContent = '이 종목의 일봉 차트를 불러오지 못했습니다.';
    }
  }, 180);
});
document.addEventListener('mousemove', event => {
  if ($('chartTooltip').classList.contains('show')) positionTooltip(event);
});
document.addEventListener('mouseout', event => {
  const el = event.target.closest?.('.chart-hover');
  if (el && !el.contains(event.relatedTarget)) hideTooltip();
});

async function refresh() {
  if(hosted){alert('웹 버전은 매일 오후 8시에 자동 갱신됩니다.');return}
  const btn=$('refresh'); btn.disabled=true; btn.textContent='갱신 시작 중…';
  try { const r=await fetch('/api/refresh',{method:'POST'}); if(!r.ok&&r.status!==409) throw new Error(); poll(); }
  catch { btn.disabled=false; btn.textContent='↻ 오늘 데이터 갱신'; alert('갱신을 시작하지 못했습니다.'); }
}
async function poll(){
  try{const s=await (await fetch('/api/status?t='+Date.now())).json(); $('statusText').textContent=s.total?`${s.message} ${s.completed||0}/${s.total}`:s.message; $('statusText').classList.toggle('loading',s.state==='running'); if(s.state==='done'){ $('refresh').disabled=false;$('refresh').textContent='↻ 오늘 데이터 갱신';await load();return } if(s.state==='error'){throw new Error(s.message)}}catch(e){$('refresh').disabled=false;$('refresh').textContent='↻ 오늘 데이터 갱신';if(e.message)alert(e.message);return} setTimeout(poll,1500);
}
function csv() {
  const weeks = selectedWeeks();
  const breakout = $('breakout').checked;
  const highs = breakout ? ['당일고가', `${weeks}주전고점`, '전고점대비(%)'] : [`${weeks}주최고가`, '고점대비(%)'];
  const head = ['종목코드', '종목명', '시장', '현재가', '등락률', ...highs, '거래량', '시가총액'];
  const body = visible.map(s => [s.code, s.name, s.market, s.price, s.changeRate, ...(breakout ? [s.sessionHigh] : []),
    s.periodHigh, s.distanceFromHigh.toFixed(2), s.volume, s.marketCap]);
  const text = '\uFEFF' + [head, ...body].map(row => row.join(',')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  link.download = `${breakout ? '돌파직전' : '신고가검색'}_${weeks}주_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

[...periodInputs, ...modeInputs].forEach(input => input.addEventListener('change', apply));
['distance','breakoutDistance','cap','volume','market','search'].forEach(id => {
  $(id).addEventListener($(id).type === 'range' || id === 'search' ? 'input' : 'change', apply);
});
document.querySelectorAll('th[data-sort]').forEach(th => th.onclick = () => {
  const key = th.dataset.sort;
  sort = { key, dir: sort.key === key ? -sort.dir : (key === 'name' ? 1 : -1) };
  apply();
});
$('refresh').onclick = refresh;
$('csv').onclick = csv;
$('reset').onclick = () => {
  [...periodInputs, ...modeInputs].forEach(input => { input.checked = input.defaultChecked; });
  $('distance').value = 20;
  $('breakoutDistance').value = 5;
  $('cap').value = 2000;
  $('volume').value = 150000;
  $('market').value = 'ALL';
  $('search').value = '';
  apply();
};
if (new URLSearchParams(location.search).get('mode') === 'breakout') $('breakout').checked = true;
load();
