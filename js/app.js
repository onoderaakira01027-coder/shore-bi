import { FISH_MASTERS, FISH_MAP, fetchGroupForecast, buildTacticalAdvice } from './scoring.js';

const SPOT_COLORS = ['#0a6c86', '#d97706', '#0d7a5f', '#2563eb', '#e11d48', '#475569', '#059669', '#0284c7'];
const WD = ['日', '月', '火', '水', '木', '金', '土'];

const TIME_WINDOWS = {
  all:       { label: '終日（0〜23時）',      short: '終日',     start: 0,  end: 23 },
  morning:   { label: '朝〜午前（5〜11時）',   short: '5〜11時',  start: 5,  end: 11 },
  daytime:   { label: '日中（9〜16時）',      short: '9〜16時',  start: 9,  end: 16 },
  afternoon: { label: '午後〜夕（13〜19時）',  short: '13〜19時', start: 13, end: 19 },
  night:     { label: '夜釣り（18〜23時）',    short: '18〜23時', start: 18, end: 23 },
};

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const app = {
  spotsMaster: null,
  logsMaster: { logs: [] },
  tackleMaster: { rods: [], reels: [], rigsAndLures: [], accessories: [] },
  intelMaster: { groups: {} },
  forecast: null,

  groupKey: 'oarai',
  fish: 'bouzu_escape',
  timeWindow: 'all', // 'all' | 'morning' | 'daytime' | 'afternoon' | 'night' | 'custom'
  customStart: 6,
  customEnd: 12,

  tab: 'calendar',
  weekView: 1, // 1 or 2
  dayIdx: 0,
  hour: 6,
  hourlyViewMode: 'heatmap', // 'heatmap' | 'chart'
  hourlySpan: 'day12',       // 'all2h' | 'day12' (4-15h) | 'pm12' (12-23h)
  hiddenSpots: new Set(),

  checkSpotId: null,
  checkSafety: null, // 'ok' | 'ng'
  checkWater: null,  // 'good' | 'muddy'
  checkBait: null,   // 'yes' | 'no'
};

// ============================================================================
// Utilities & Time-Window Dynamic Scoring
// ============================================================================

function fmtDate(dk) {
  const [y, m, d] = dk.split('-').map(Number);
  const wdIdx = new Date(y, m - 1, d).getDay();
  return {
    y, m, d,
    label: `${m}/${d}`,
    wd: WD[wdIdx],
    wdIdx,
    isSat: wdIdx === 6,
    isSun: wdIdx === 0,
    isWeekend: wdIdx === 0 || wdIdx === 6,
  };
}

function getActiveWindow() {
  if (app.timeWindow === 'custom') {
    const start = Math.min(app.customStart, app.customEnd);
    const end = Math.max(app.customStart, app.customEnd);
    return {
      isAll: start === 0 && end === 23,
      start,
      end,
      label: `指定（${start}〜${end}時）`,
      short: `${start}〜${end}時`,
    };
  }
  const preset = TIME_WINDOWS[app.timeWindow] || TIME_WINDOWS.all;
  return {
    isAll: app.timeWindow === 'all',
    start: preset.start,
    end: preset.end,
    label: preset.label,
    short: preset.short,
  };
}

function isHourInWindow(h, win = getActiveWindow()) {
  return h >= win.start && h <= win.end;
}

function effScoreAt(hr, fish = app.fish) {
  const raw = fish === 'best' ? hr.bestScore : (hr.byFish[fish] ?? 0);
  const pen = hr.danger ? 40 : hr.warn ? 14 : 0;
  return Math.max(0, raw - pen);
}

function barColorFor(score, hr) {
  if (hr.danger) return 'var(--danger)';
  if (hr.warn) return 'var(--warning)';
  if (score >= 74) return 'var(--success)';
  if (score >= 56) return 'var(--primary)';
  if (score >= 42) return 'var(--warning)';
  return 'var(--border-strong)';
}

function heatToneClass(score, hr) {
  if (hr.danger) return 'hm-tone-ng';
  if (hr.warn) return 'hm-tone-warn';
  if (score >= 74) return 'hm-tone-prime';
  if (score >= 56) return 'hm-tone-go';
  if (score >= 42) return 'hm-tone-warn';
  return 'hm-tone-low';
}

function formatGoodBands(hourly, fish, threshold = 62) {
  const bands = [];
  let runStart = null;
  let prev = null;
  for (const hr of hourly) {
    const sc = effScoreAt(hr, fish);
    const ok = !hr.danger && sc >= threshold;
    if (ok) {
      if (runStart === null) runStart = hr.h;
      prev = hr.h;
    } else if (runStart !== null) {
      bands.push(runStart === prev ? `${runStart}時` : `${runStart}〜${prev}時`);
      runStart = null;
    }
  }
  if (runStart !== null) {
    bands.push(runStart === prev ? `${runStart}時` : `${runStart}〜${prev}時`);
  }
  return bands;
}

function evalSpotInWindow(spot, dayIdx, fish = app.fish) {
  const dayObj = spot.days[dayIdx];
  const base = dayObj.summaries[fish];
  const win = getActiveWindow();
  const hourly = dayObj.hourly || [];
  const inWin = hourly.filter((hr) => isHourInWindow(hr.h, win));
  const targetHrs = inWin.length ? inWin : hourly;

  let peakHr = targetHrs[0];
  let peakScore = -1;
  let sumScore = 0;
  let safeCount = 0;
  let dangerCount = 0;

  for (const hr of targetHrs) {
    const sc = effScoreAt(hr, fish);
    sumScore += sc;
    if (hr.danger) dangerCount++;
    else safeCount++;
    if (sc > peakScore) {
      peakScore = sc;
      peakHr = hr;
    }
  }

  const avgScore = Math.round(sumScore / Math.max(1, targetHrs.length));
  const goodBandsAll = formatGoodBands(hourly, fish, 62);
  const goodBandsWin = formatGoodBands(targetHrs, fish, 62);

  if (win.isAll) {
    return {
      ...base,
      peakScore: base.score,
      avgScore,
      displayScore: base.score,
      goodBands: goodBandsAll,
      goodBandsWin,
      windowShort: win.short,
      isWindowed: false,
    };
  }

  const tier = dayObj.tier;
  const fishId = fish === 'best' ? peakHr.bestFishId : fish;
  const allDanger = safeCount === 0 || dangerCount >= Math.ceil(targetHrs.length * 0.75);
  const scoreForVerdict = avgScore;

  let verdict, label;
  if (tier === 'week2') {
    if (allDanger || peakHr.danger) { verdict = 'nogo'; label = '× 荒天予想'; }
    else if (peakHr.warn) { verdict = 'caution'; label = '△ 天気注意'; }
    else if (scoreForVerdict >= 70) { verdict = 'go_prime'; label = '☆ 時間帯◎'; }
    else if (scoreForVerdict >= 54) { verdict = 'go'; label = '○ 時間帯○'; }
    else { verdict = 'caution'; label = '△ 渋め目安'; }
  } else {
    if (allDanger || peakHr.danger) { verdict = 'nogo'; label = '× 中止推奨'; }
    else if (peakHr.warn) { verdict = 'caution'; label = '△ 注意'; }
    else if (scoreForVerdict >= 70) { verdict = 'go_prime'; label = '◎ 狙い目'; }
    else if (scoreForVerdict >= 54) { verdict = 'go'; label = '○ 成立'; }
    else { verdict = 'caution'; label = '△ 渋め'; }
  }

  const windRelLabel = peakHr.windRel >= 130 ? '追い風' : peakHr.windRel <= 50 ? '向かい風' : '横風';
  const tags = [];
  if (peakHr.windSheltered && peakHr.rawWind >= 4) tags.push('風裏◎');
  if (windRelLabel === '追い風' && peakHr.effWind >= 3) tags.push('追い風');
  if (spot.waveShelterFactor <= 0.65 && peakHr.rawWave !== null && peakHr.rawWave >= 1.2) tags.push('波裏◎');
  if (peakHr.maz) tags.push('マヅメ');

  return {
    score: avgScore,
    displayScore: avgScore,
    peakScore,
    avgScore,
    verdict,
    label,
    bestHour: peakHr.h,
    fishId,
    fishShort: FISH_MAP[fishId]?.short || fishId,
    effWind: peakHr.effWind,
    rawWind: peakHr.rawWind,
    windDirJa: peakHr.windDirJa,
    windRelLabel,
    windSheltered: peakHr.windSheltered,
    effWave: peakHr.effWave,
    rawWave: peakHr.rawWave,
    seaTemp: peakHr.seaTemp,
    tideName: peakHr.tideName,
    tags,
    alerts: peakHr.alerts,
    goodBands: goodBandsAll,
    goodBandsWin,
    windowShort: win.short,
    isWindowed: true,
  };
}

function badgeClass(verdict) {
  if (verdict === 'go_prime') return 'badge-prime';
  if (verdict === 'go') return 'badge-go';
  if (verdict === 'caution') return 'badge-warn';
  return 'badge-nogo';
}

function verdictColor(verdict) {
  if (verdict === 'go_prime') return 'var(--success)';
  if (verdict === 'go') return 'var(--primary)';
  if (verdict === 'caution') return 'var(--warning)';
  return 'var(--danger)';
}

function getFishLabel(fishId) {
  if (fishId === 'best') return '全10魚種 最有力';
  return FISH_MAP[fishId]?.name || fishId;
}

function getRankedForDay(dayIdx, fish = app.fish) {
  if (!app.forecast) return [];
  return app.forecast.spots
    .map((sp, idx) => ({
      spot: sp,
      color: SPOT_COLORS[idx % SPOT_COLORS.length],
      sum: evalSpotInWindow(sp, dayIdx, fish),
    }))
    .sort((a, b) => (b.sum.displayScore - a.sum.displayScore) || (b.sum.peakScore - a.sum.peakScore));
}

function getDayWinner(dayIdx, fish = app.fish) {
  const ranked = getRankedForDay(dayIdx, fish);
  return ranked[0] || null;
}

let toastTimer = null;
function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

async function copyPrompt(text, modalTitle = '💬 Antigravity AI 相談プロンプト') {
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch {
    copied = false;
  }

  $('modalTitle').textContent = modalTitle;
  $('modalTextarea').value = text;

  if (copied) {
    showToast('コピーしました！Antigravityに貼り付けて相談できます');
  } else {
    $('promptModal').classList.add('open');
    $('modalTextarea').focus();
    $('modalTextarea').select();
  }
}

function buildAdvicePrompt({ dayIdx, spotId = null, includeOnsite = false }) {
  const dk = app.forecast.dates[dayIdx];
  const f = fmtDate(dk);
  const isW2 = dayIdx >= 7;
  const win = getActiveWindow();
  const ranked = getRankedForDay(dayIdx);
  const main = spotId ? (ranked.find((r) => r.spot.id === spotId) || ranked[0]) : ranked[0];
  const backup = ranked.find((r) => r.spot.id !== main.spot.id && r.sum.verdict !== 'nogo');
  const s = main.sum;
  const tideName = app.forecast.spots[0].days[dayIdx].tideName;
  const waveTxt = s.effWave !== null ? `実効${s.effWave}m (沖${s.rawWave}m)` : '長期目安（7日前から反映）';
  const tempTxt = s.seaTemp !== null ? `${s.seaTemp}℃` : '長期目安';

  // Include hour-by-hour trend across the selected window (or daytime 5..19 if 'all')
  const trendStart = win.isAll ? 5 : win.start;
  const trendEnd = win.isAll ? 19 : win.end;
  const hourly = main.spot.days[dayIdx].hourly.filter((hr) => hr.h >= trendStart && hr.h <= trendEnd);
  const step = hourly.length > 10 ? 2 : 1;
  const trendLine = hourly
    .filter((_, idx) => idx % step === 0)
    .map((hr) => `${String(hr.h).padStart(2, '0')}時:${effScoreAt(hr)}点(${hr.windDirJa}${hr.effWind}m)`)
    .join(' → ');

  const lines = [
    '[SHORE-BI-ADVICE]',
    `エリア: ${app.forecast.title}`,
    `日程: ${dk}(${f.wd}) / ${tideName} (${isW2 ? '第2週・長期目安' : '第1週・精密予報'})`,
    `行ける時間帯: ${win.label}`,
    `ターゲット: ${getFishLabel(app.fish)}`,
    `注目スポット: ${main.spot.name}（${s.isWindowed ? `時間帯平均${s.avgScore}点 / 最大${s.peakScore}点` : `${s.score}点`} / ${s.label}）`,
    `・時間帯ピーク: ${String(s.bestHour).padStart(2, '0')}:00前後（最有力: ${s.fishShort}）`,
    `・好調帯(62点以上): ${s.goodBandsWin.length ? s.goodBandsWin.join('・') : 'ピーク中心'}`,
    `・時間別推移: ${trendLine}`,
    `・ピーク時風: ${s.windDirJa} 実効${s.effWind}m/s（外気${s.rawWind}m/s・${s.windRelLabel}${s.windSheltered ? '・風裏◎' : ''}）`,
    `・波/水温: ${waveTxt} / 水温 ${tempTxt}`,
    `・規制メモ: ${main.spot.regulationNote}`,
  ];

  if (backup) {
    lines.push(`次点バックアップ: ${backup.spot.name}（${backup.sum.isWindowed ? `平均${backup.sum.avgScore}点/最大${backup.sum.peakScore}点` : `${backup.sum.score}点`} / ピーク${String(backup.sum.bestHour).padStart(2, '0')}:00 / ${backup.sum.windDirJa}${backup.sum.effWind}m）`);
  }

  if (includeOnsite) {
    const safeTxt = app.checkSafety === 'ok' ? 'OK' : app.checkSafety === 'ng' ? 'NG（危険・規制あり）' : '未確認';
    const waterTxt = app.checkWater === 'good' ? '澄み〜笹濁り' : app.checkWater === 'muddy' ? '激濁り・ゴミ多い' : '未確認';
    const baitTxt = app.checkBait === 'yes' ? 'ベイト・釣果あり' : app.checkBait === 'no' ? '静か・反応薄い' : '未確認';
    lines.push(`現地3点チェック: 安全=${safeTxt} / 水色=${waterTxt} / ベイト=${baitTxt}`);
  }

  lines.push('');
  lines.push(includeOnsite
    ? '今の現地状況を踏まえて、このまま続行すべきか／仕掛けをどう変えるか／次点スポットへ移動すべきかアドバイスください！'
    : 'この行ける時間帯と時間別のスコア変化を踏まえて、狙い方の組み立て・おすすめ仕掛け（ボウズ逃れ保険込み）・渋い時間帯の過ごし方／移動判断をアドバイスください！');

  return lines.join('\n');
}

function syncUrlParams() {
  const url = new URL(window.location.href);
  url.searchParams.set('group', app.groupKey);
  url.searchParams.set('fish', app.fish);
  if (app.timeWindow === 'custom') {
    url.searchParams.set('tw', `${app.customStart}-${app.customEnd}`);
  } else if (app.timeWindow !== 'all') {
    url.searchParams.set('tw', app.timeWindow);
  } else {
    url.searchParams.delete('tw');
  }
  if (app.forecast && app.forecast.dates[app.dayIdx]) {
    url.searchParams.set('day', app.forecast.dates[app.dayIdx]);
  }
  window.history.replaceState({}, '', url);
  try {
    localStorage.setItem('shore_bi_pref_group', app.groupKey);
    localStorage.setItem('shore_bi_pref_fish', app.fish);
    localStorage.setItem('shore_bi_pref_tw', app.timeWindow);
    localStorage.setItem('shore_bi_pref_tw_start', String(app.customStart));
    localStorage.setItem('shore_bi_pref_tw_end', String(app.customEnd));
  } catch {
    // ignore
  }
}

function switchTab(tabName) {
  app.tab = tabName;
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-panel').forEach((sec) => {
    const active = sec.id === `tab-${tabName}`;
    sec.classList.toggle('active', active);
    sec.hidden = !active;
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================================================
// Controls & Renderers
// ============================================================================

function renderControls() {
  const groups = app.spotsMaster.groups;
  $('areaPills').innerHTML = Object.entries(groups).map(([key, g]) => {
    const label = key === 'oarai' ? '大洗・ひたちなか' : key === 'tateyama' ? '館山' : g.title.split(' ')[0];
    return `<button type="button" class="area-pill ${key === app.groupKey ? 'active' : ''}" data-group="${esc(key)}">${esc(label)}</button>`;
  }).join('');

  $('areaPills').querySelectorAll('button[data-group]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.group !== app.groupKey) {
        app.groupKey = btn.dataset.group;
        app.dayIdx = 0;
        app.checkSpotId = null;
        app.hiddenSpots.clear();
        loadForecast({ forceRefresh: false });
      }
    };
  });

  const fishSel = $('fishSelect');
  fishSel.innerHTML = [
    `<option value="bouzu_escape">★ ボウズ逃れ（五目エサ最優先）</option>`,
    `<option value="best">全10魚種 ベスト自動判定</option>`,
    ...FISH_MASTERS.filter((f) => f.id !== 'bouzu_escape').map((f) => `<option value="${esc(f.id)}">${esc(f.name)}</option>`),
  ].join('');
  fishSel.value = app.fish;
  fishSel.onchange = () => {
    app.fish = fishSel.value;
    syncUrlParams();
    renderAll();
  };

  // Time window controls
  const twSel = $('timeWindowSelect');
  const customWrap = $('customTimeWrap');
  const startSel = $('customStartHour');
  const endSel = $('customEndHour');

  if (!startSel.options.length) {
    const opts = Array.from({ length: 24 }, (_, h) => `<option value="${h}">${String(h).padStart(2, '0')}:00</option>`).join('');
    startSel.innerHTML = opts;
    endSel.innerHTML = opts;
  }

  twSel.value = app.timeWindow;
  startSel.value = String(app.customStart);
  endSel.value = String(app.customEnd);
  customWrap.hidden = app.timeWindow !== 'custom';

  const onTimeChange = () => {
    const win = getActiveWindow();
    if (app.hour < win.start || app.hour > win.end) {
      const w = getDayWinner(app.dayIdx);
      app.hour = w ? w.sum.bestHour : win.start;
    }
    // Auto-select most helpful heatmap span for the chosen window
    if (win.end <= 15 && win.start >= 4) app.hourlySpan = 'day12';
    else if (win.start >= 12) app.hourlySpan = 'pm12';
    else app.hourlySpan = 'all2h';

    syncUrlParams();
    renderAll();
  };

  twSel.onchange = () => {
    app.timeWindow = twSel.value;
    customWrap.hidden = app.timeWindow !== 'custom';
    onTimeChange();
  };
  startSel.onchange = () => {
    app.customStart = Number(startSel.value);
    if (app.customStart > app.customEnd) {
      app.customEnd = app.customStart;
      endSel.value = String(app.customEnd);
    }
    onTimeChange();
  };
  endSel.onchange = () => {
    app.customEnd = Number(endSel.value);
    if (app.customEnd < app.customStart) {
      app.customStart = app.customEnd;
      startSel.value = String(app.customStart);
    }
    onTimeChange();
  };
}

function renderCalendarTab() {
  const win = getActiveWindow();
  const dates = app.forecast.dates;
  const dayData = dates.map((dk, idx) => {
    const ranked = getRankedForDay(idx);
    return {
      idx,
      dk,
      f: fmtDate(dk),
      tideName: app.forecast.spots[0].days[idx].tideName,
      tier: idx < 7 ? 'week1' : 'week2',
      top1: ranked[0],
      top2: ranked[1],
    };
  });

  const week1Days = dayData.slice(0, 7);
  const bestW1 = [...week1Days].sort((a, b) => (b.top1.sum.displayScore - a.top1.sum.displayScore) || (b.top1.sum.peakScore - a.top1.sum.peakScore))[0];
  const weekends = dayData.filter((d) => d.f.isWeekend).slice(0, 2);

  const bwSum = bestW1.top1.sum;
  const bwWave = bwSum.effWave !== null ? `実効波 ${bwSum.effWave}m (沖${bwSum.rawWave}m)` : '長期目安';
  const scoreHeadTxt = bwSum.isWindowed
    ? `${win.short} 平均${bwSum.avgScore}点（最大${bwSum.peakScore}点）`
    : `${bwSum.score}点（${bwSum.label}）`;

  const startIdx = app.weekView === 1 ? 0 : 7;
  const visibleDays = dayData.slice(startIdx, startIdx + 7);

  const html = `
    <div class="hero-card">
      <div>
        <div class="hero-eyebrow">★ 今週（精密予報）のイチオシ結論 — ${esc(getFishLabel(app.fish))} ／ ${esc(win.label)}</div>
        <h2 class="hero-headline">
          ${bestW1.f.label}(${bestW1.f.wd}) は「${esc(bestW1.top1.spot.name)}」が ${esc(scoreHeadTxt)}
        </h2>
        <div class="hero-meta">
          <span>🕒 ピーク <strong>${String(bwSum.bestHour).padStart(2, '0')}:00</strong>${bwSum.goodBandsWin.length ? `（好調帯: ${esc(bwSum.goodBandsWin.join('・'))}）` : ''}</span>
          <span>💨 ${esc(bwSum.windDirJa)} 実効${bwSum.effWind}m/s（${esc(bwSum.windRelLabel)}${bwSum.windSheltered ? '・風裏◎' : ''}）</span>
          <span>🌊 ${esc(bwWave)}</span>
          <span>🌙 ${esc(bestW1.tideName)}</span>
        </div>
        <div class="hero-actions">
          <button type="button" class="btn btn-primary" id="btnHeroAdvice">💬 この条件でAIに作戦相談</button>
          <button type="button" class="btn" id="btnHeroDetail">🏆 ${bestW1.f.label}(${bestW1.f.wd}) の時間別変化＆順位を見る</button>
        </div>
      </div>

      <div class="hero-side">
        <div class="hero-side-label">直近の週末ピックアップ（${esc(win.short)}基準・タップで時間別へ）</div>
        ${weekends.map((w) => {
          const s = w.top1.sum;
          return `
            <div class="hero-weekend-row" data-jump-day="${w.idx}">
              <div>
                <div class="day-date" style="font-size:14.5px;">
                  ${w.f.label}(<span class="${w.f.isSat ? 'sat' : 'sun'}">${w.f.wd}</span>)
                  <span class="day-tide" style="margin-left:6px;">${esc(w.tideName)}${w.idx >= 7 ? '・第2週目安' : ''}</span>
                </div>
                <div style="font-size:13px; color:var(--text-secondary); margin-top:2px;">
                  1位: <strong>${esc(w.top1.spot.shortName)}</strong> ・ ${s.goodBandsWin.length ? `好調 ${esc(s.goodBandsWin[0])}` : `${String(s.bestHour).padStart(2, '0')}時`} ・ ${esc(s.windDirJa)}${s.effWind}m
                </div>
              </div>
              <span class="badge ${badgeClass(s.verdict)} mono">${s.isWindowed ? `平均${s.avgScore}` : `${s.score}点`}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="section-title">7日間 日別ベスト（${esc(win.label)}）</h3>
          <p class="section-desc">${app.weekView === 1 ? '第1週（1〜7日目）：風裏・波高・水温・潮汐反映の精密予報。上の「時間帯」を変えると行ける時間だけで再計算します' : '第2週（8〜14日目）：確定潮汐＋長期天気の目安（波高・水温は7日前から反映）'}</p>
        </div>
        <div class="seg-toggle" role="tablist">
          <button type="button" class="seg-btn ${app.weekView === 1 ? 'active' : ''}" data-week="1">今週 7日間（精密）</button>
          <button type="button" class="seg-btn ${app.weekView === 2 ? 'active' : ''}" data-week="2">来週 7日間（目安）</button>
        </div>
      </div>

      <div class="day-cards-grid">
        ${visibleDays.map((d) => {
          const s = d.top1.sum;
          const s2 = d.top2?.sum;
          const wdCls = d.f.isSat ? 'sat' : d.f.isSun ? 'sun' : '';
          const waveShort = s.effWave !== null ? `波${s.effWave}m` : '波:目安';
          return `
            <article class="day-card ${d.idx === app.dayIdx ? 'is-selected' : ''}" data-open-day="${d.idx}">
              <div class="day-card-top">
                <div class="day-date mono">${d.f.label}<span class="${wdCls}">(${d.f.wd})</span></div>
                <span class="day-tide">${esc(d.tideName)}</span>
              </div>
              <div class="day-winner">
                <div>
                  <div style="font-size:11px; color:var(--text-muted); font-weight:700;">1位ピンポイント</div>
                  <div class="day-winner-name">${esc(d.top1.spot.shortName)}</div>
                </div>
                <div style="text-align:right;">
                  <div class="day-score-big mono" style="color:${verdictColor(s.verdict)};">${s.displayScore}</div>
                  <div style="font-size:10.5px; color:var(--text-muted); font-weight:700;">${s.isWindowed ? `平均(最大${s.peakScore})` : esc(s.label)}</div>
                </div>
              </div>
              <div class="day-metrics">
                <span class="mono">🕒 ${s.goodBandsWin.length ? `好調 ${esc(s.goodBandsWin.slice(0, 2).join('・'))}` : `ピーク ${String(s.bestHour).padStart(2, '0')}時`}</span>
                <span class="mono">💨 ${esc(s.windDirJa)}${s.effWind}m</span>
                <span class="mono">🌊 ${waveShort}</span>
              </div>
              ${s.tags.length ? `<div style="display:flex; gap:5px; flex-wrap:wrap;">${s.tags.map((t) => `<span class="badge badge-tag">${esc(t)}</span>`).join('')}</div>` : ''}
              ${d.top2 ? `<div class="day-runnerup">2位: ${esc(d.top2.spot.shortName)} (${s2.isWindowed ? `平均${s2.avgScore}` : `${s2.score}点`})</div>` : ''}
            </article>
          `;
        }).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="section-title">全7スポット × 7日間 比較マトリクス（${esc(win.short)}・${app.weekView === 1 ? '今週' : '来週'}）</h3>
          <p class="section-desc">★＝その日のエリア1位。マスを押すと「場所ごとの1時間別推移」画面へジャンプします</p>
        </div>
      </div>
      <div class="matrix-wrap">
        <table class="matrix-table">
          <thead>
            <tr>
              <th>ピンポイント</th>
              ${visibleDays.map((d) => {
                const wdCls = d.f.isSat ? 'sat' : d.f.isSun ? 'sun' : '';
                return `<th class="mono">${d.f.label}<span class="${wdCls}">(${d.f.wd})</span><div style="font-size:11px; font-weight:500; color:var(--text-muted);">${esc(d.tideName)}</div></th>`;
              }).join('')}
            </tr>
          </thead>
          <tbody>
            ${app.forecast.spots.map((sp, spIdx) => {
              const col = SPOT_COLORS[spIdx % SPOT_COLORS.length];
              return `
                <tr>
                  <td>
                    <div style="display:flex; align-items:center; gap:7px; font-weight:800;">
                      <span class="spot-dot" style="background:${col};"></span>
                      <span>${esc(sp.shortName)}</span>
                    </div>
                    <div style="font-size:11px; color:var(--text-muted);">${esc(sp.pointTypeLabel)}・${esc(sp.bearingLabel)}</div>
                  </td>
                  ${visibleDays.map((d) => {
                    const s = evalSpotInWindow(sp, d.idx);
                    const isWin = d.top1.spot.id === sp.id && s.verdict !== 'nogo';
                    return `
                      <td>
                        <button type="button" class="matrix-cell-btn ${isWin ? 'is-win' : ''}" data-cell-day="${d.idx}" data-cell-spot="${esc(sp.id)}" data-cell-hour="${s.bestHour}">
                          <span class="mono" style="font-weight:800; color:${verdictColor(s.verdict)};">${isWin ? '★' : ''}${s.displayScore}</span>
                          <span class="mono" style="font-size:11px; color:var(--text-muted);">${s.isWindowed ? `MAX${s.peakScore}` : `${String(s.bestHour).padStart(2, '0')}h`}</span>
                        </button>
                      </td>
                    `;
                  }).join('')}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const container = $('tab-calendar');
  container.innerHTML = html;

  $('btnHeroAdvice').onclick = () => copyPrompt(buildAdvicePrompt({ dayIdx: bestW1.idx }));
  $('btnHeroDetail').onclick = () => {
    app.dayIdx = bestW1.idx;
    app.hour = bestW1.top1.sum.bestHour;
    app.checkSpotId = bestW1.top1.spot.id;
    syncUrlParams();
    renderAll();
    switchTab('ranking');
  };

  container.querySelectorAll('[data-jump-day], [data-open-day]').forEach((el) => {
    el.onclick = () => {
      const idx = Number(el.dataset.jumpDay ?? el.dataset.openDay);
      const winTop = getDayWinner(idx);
      app.dayIdx = idx;
      app.hour = winTop ? winTop.sum.bestHour : 6;
      app.checkSpotId = winTop ? winTop.spot.id : null;
      syncUrlParams();
      renderAll();
      switchTab('ranking');
    };
  });

  container.querySelectorAll('[data-week]').forEach((btn) => {
    btn.onclick = () => {
      app.weekView = Number(btn.dataset.week);
      renderCalendarTab();
    };
  });

  container.querySelectorAll('[data-cell-day]').forEach((btn) => {
    btn.onclick = () => {
      app.dayIdx = Number(btn.dataset.cellDay);
      app.hour = Number(btn.dataset.cellHour);
      app.checkSpotId = btn.dataset.cellSpot;
      syncUrlParams();
      renderAll();
      switchTab('ranking');
    };
  });
}

function renderSpotMiniBarsHtml(sp, dayIdx) {
  const hourly = sp.days[dayIdx].hourly;
  const win = getActiveWindow();
  const s = evalSpotInWindow(sp, dayIdx);
  const bandsTxt = s.goodBandsWin.length ? s.goodBandsWin.join('・') : '好調帯なし';

  return `
    <div class="spot-hourly-box">
      <div class="spot-hourly-head">
        <span><strong>24h推移</strong>（好調: ${esc(bandsTxt)}）</span>
        <span class="mono">帯平均 <strong>${s.avgScore}</strong> / 最大 <strong>${s.peakScore}</strong></span>
      </div>
      <div class="spot-hourly-bars" role="group" aria-label="${esc(sp.shortName)}の24時間スコア推移">
        ${hourly.map((hr) => {
          const sc = effScoreAt(hr);
          const col = barColorFor(sc, hr);
          const inWin = isHourInWindow(hr.h, win);
          const sel = hr.h === app.hour;
          const pct = Math.max(10, Math.min(100, sc));
          return `
            <button type="button" class="sh-bar-btn ${inWin ? '' : 'out-window'} ${sel ? 'is-selected-hr' : ''}" data-mini-hr="${hr.h}" title="${String(hr.h).padStart(2, '0')}:00 — ${sc}点 (${hr.windDirJa}${hr.effWind}m)">
              <span class="sh-bar-fill" style="height:${pct}%; background:${col};"></span>
            </button>
          `;
        }).join('')}
      </div>
      <div class="spot-hourly-ticks mono">
        <span>0時</span><span>6時</span><span>12時</span><span>18時</span><span>23時</span>
      </div>
    </div>
  `;
}

function renderRankingTab() {
  const dk = app.forecast.dates[app.dayIdx];
  const f = fmtDate(dk);
  const isW2 = app.dayIdx >= 7;
  const win = getActiveWindow();
  const tideName = app.forecast.spots[0].days[app.dayIdx].tideName;
  const ranked = getRankedForDay(app.dayIdx);
  const top = ranked[0];
  const topSum = top.sum;
  const topWave = topSum.effWave !== null ? `実効波 ${topSum.effWave}m (沖${topSum.rawWave}m)` : isW2 ? '波高：7日前から反映' : '波高欠損';
  const gMapTop = `https://www.google.com/maps/@?api=1&map_action=map&center=${top.spot.lat},${top.spot.lon}&zoom=17&basemap=satellite`;
  const logs = (app.logsMaster.logs || []).filter((l) => !l.group || l.group === app.groupKey);

  const html = `
    <div class="card" style="padding:14px 16px;">
      <div class="day-strip">
        ${app.forecast.dates.map((dKey, idx) => {
          const df = fmtDate(dKey);
          const wTop = getDayWinner(idx);
          const active = idx === app.dayIdx;
          return `
            <button type="button" class="day-chip ${active ? 'active' : ''}" data-sel-day="${idx}">
              <div class="day-chip-date mono">${df.label}(${df.wd})</div>
              <div class="day-chip-sub mono">${wTop ? `${wTop.sum.displayScore}点 ${esc(wTop.spot.shortName.slice(0, 4))}` : '-'}</div>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Primary Hourly Per-Spot Evolution Card (Prominent!) -->
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="section-title">${f.label}(${f.wd}) 場所別 × 時間帯スコア変化【${esc(getFishLabel(app.fish))}】</h2>
          <p class="section-desc">${esc(tideName)} ／ 選択時間帯：<strong>${esc(win.label)}</strong>（マスやスライダーを押すと、その時刻の全7箇所の風・波・潮位が出ます）</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <div class="seg-toggle">
            <button type="button" class="seg-btn ${app.hourlyViewMode === 'heatmap' ? 'active' : ''}" data-hmode="heatmap">🟩 時間別ヒート表</button>
            <button type="button" class="seg-btn ${app.hourlyViewMode === 'chart' ? 'active' : ''}" data-hmode="chart">📈 折れ線グラフ</button>
          </div>
          <button type="button" class="btn btn-sm" id="btnPrevDay" ${app.dayIdx === 0 ? 'disabled' : ''}>← 前日</button>
          <button type="button" class="btn btn-sm" id="btnNextDay" ${app.dayIdx >= app.forecast.dates.length - 1 ? 'disabled' : ''}>翌日 →</button>
        </div>
      </div>

      <div id="hourlyVizArea"></div>

      <div class="hour-slider-row" style="margin-top:12px;">
        <strong class="mono" style="font-size:15px;" id="hourReadout">${String(app.hour).padStart(2, '0')}:00</strong>
        <input id="hourSlider" type="range" min="0" max="23" value="${app.hour}" />
        <span id="hourTideMeta" style="font-size:12.5px; color:var(--text-secondary);"></span>
      </div>

      <div id="hourRows" class="hour-rows" style="margin-top:12px;"></div>
    </div>

    <!-- Ranked Spot Cards (each includes its own 24h mini bar chart!) -->
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="section-title">${f.label}(${f.wd}) ピンポイント順位（${esc(win.label)}）</h3>
          <p class="section-desc">${topSum.isWindowed ? `選んだ時間帯（${esc(win.short)}）の平均スコア順に並べています` : '全24時間のピークスコア順に並べています（上の「時間帯」を選ぶと行ける時間だけで再計算）'}</p>
        </div>
      </div>

      <div class="winner-banner">
        <div style="flex:1; min-width:250px;">
          <div style="font-size:12px; font-weight:800; color:var(--primary);">★ ${f.label}(${f.wd}) 【${esc(win.short)}】の 1位推奨ピンポイント</div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-top:4px;">
            <strong style="font-size:20px;">${esc(top.spot.name)}</strong>
            <span class="badge ${badgeClass(topSum.verdict)} mono" style="font-size:14px; padding:4px 12px;">${topSum.isWindowed ? `平均${topSum.avgScore}点 / 最大${topSum.peakScore}点` : `${topSum.score}点 (${esc(topSum.label)})`}</span>
            ${topSum.tags.map((t) => `<span class="badge badge-tag">${esc(t)}</span>`).join('')}
          </div>
          <div class="hero-meta" style="margin-top:8px;">
            <span>🕒 ピーク ${String(topSum.bestHour).padStart(2, '0')}:00${topSum.goodBandsWin.length ? `（好調帯: ${esc(topSum.goodBandsWin.join('・'))}）` : ''}</span>
            <span>💨 ${esc(topSum.windDirJa)} 実効${topSum.effWind}m/s（${esc(topSum.windRelLabel)}${topSum.windSheltered ? '・風裏' : ''}）</span>
            <span>🌊 ${esc(topWave)}</span>
          </div>
          <div class="spot-note" style="margin-top:8px;">規制・注意：${esc(top.spot.regulationNote)}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px; min-width:190px;">
          <button type="button" class="btn btn-primary" id="btnTopAdvice">💬 この条件でAIに相談</button>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-sm" style="flex:1;" id="btnTopCheck">✅ 現地チェック</button>
            <a href="${gMapTop}" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="flex:1;">🛰 航空写真↗</a>
          </div>
        </div>
      </div>

      ${(() => {
        const adv = buildTacticalAdvice({
          spot: top.spot,
          dayObj: top.spot.days[app.dayIdx],
          sum: topSum,
          fishId: app.fish,
          timeWindow: win,
        });
        return `
          <div class="advice-panel">
            <div class="advice-panel-head">
              <div class="advice-panel-title">🎯 今日のリアル現場攻略アドバイス（${esc(top.spot.shortName)} ／ 季節・水温・時間帯連動）</div>
              <span style="font-size:11.5px; color:var(--text-muted);">さらに詳しい相談は「💬 この条件でAIに相談」から</span>
            </div>
            <div class="advice-grid">
              <div class="advice-item">
                <div class="advice-item-label">🐟 今の時期・水温のリアル感</div>
                <div>${esc(adv.reality)}</div>
              </div>
              <div class="advice-item">
                <div class="advice-item-label">🚶 狙い目の時間 ＆ 立ち回り（探り歩き）</div>
                <div>${esc(adv.movement)}</div>
              </div>
              <div class="advice-item">
                <div class="advice-item-label">🎣 おすすめ仕掛け ＆ エサのコツ</div>
                <div>${esc(adv.rig)}</div>
              </div>
              <div class="advice-item">
                <div class="advice-item-label">💨 当日の風・波への合わせ方</div>
                <div>${esc(adv.adjust)}</div>
              </div>
            </div>
          </div>
        `;
      })()}

      <div class="rank-list" style="margin-top:16px;">
        ${ranked.map((item, rankIdx) => {
          const s = item.sum;
          const sp = item.spot;
          const waveTxt = s.effWave !== null ? `${s.effWave}m (沖${s.rawWave}m)` : isW2 ? '7日前〜' : '欠損';
          const tempTxt = s.seaTemp !== null ? `${s.seaTemp}℃` : isW2 ? '長期目安' : '欠損';
          const mapUrl = `https://www.google.com/maps/@?api=1&map_action=map&center=${sp.lat},${sp.lon}&zoom=17&basemap=satellite`;
          const spLogs = logs.filter((l) => l.spotId === sp.id);
          return `
            <article class="spot-card ${rankIdx === 0 ? 'rank-1' : ''}">
              <div class="spot-card-head">
                <div style="display:flex; align-items:flex-start; gap:10px;">
                  <span class="rank-num mono">${rankIdx + 1}</span>
                  <div>
                    <div style="font-size:15px; font-weight:800; display:flex; align-items:center; gap:6px;">
                      <span class="spot-dot" style="background:${item.color};"></span>
                      <span>${esc(sp.name)}</span>
                    </div>
                    <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">${esc(sp.pointTypeLabel)} ・ 海向き ${esc(sp.bearingLabel)}</div>
                  </div>
                </div>
                <div style="text-align:right; flex-shrink:0;">
                  <div class="mono" style="font-size:22px; font-weight:800; line-height:1; color:${verdictColor(s.verdict)};">${s.displayScore}</div>
                  <div style="font-size:11px; font-weight:700; color:${verdictColor(s.verdict)}; margin-top:2px;">${s.isWindowed ? `帯平均 (最大${s.peakScore})` : esc(s.label)}</div>
                </div>
              </div>

              ${renderSpotMiniBarsHtml(sp, app.dayIdx)}

              <div class="spot-kv">
                <div class="kv-box">
                  <div class="kv-label">ピーク時刻</div>
                  <div class="kv-val mono">${String(s.bestHour).padStart(2, '0')}:00 ・ ${esc(s.fishShort)}</div>
                </div>
                <div class="kv-box">
                  <div class="kv-label">風（実効 / 向き）</div>
                  <div class="kv-val mono">${esc(s.windDirJa)} ${s.effWind}m (${esc(s.windRelLabel)})</div>
                </div>
                <div class="kv-box">
                  <div class="kv-label">実効波高 / 水温</div>
                  <div class="kv-val mono">${esc(waveTxt)} / ${esc(tempTxt)}</div>
                </div>
                <div class="kv-box">
                  <div class="kv-label">有利条件</div>
                  <div class="kv-val" style="color:var(--primary);">${s.tags.length ? esc(s.tags.join('・')) : '標準条件'}</div>
                </div>
              </div>

              ${s.alerts.length ? `<div style="font-size:12.5px; font-weight:700; color:var(--danger);">▲ ${esc(s.alerts.join(' / '))}</div>` : ''}
              ${spLogs.length ? `<div class="badge badge-go" style="align-self:flex-start;">★ 実績(${spLogs.length}回): 直近 ${esc(spLogs[0].date)}</div>` : ''}
              <div class="spot-note">${esc(sp.regulationNote)}</div>

              <div class="spot-footer">
                <button type="button" class="btn btn-soft btn-sm" data-spot-advice="${esc(sp.id)}">💬 AI相談</button>
                <div style="display:flex; gap:8px;">
                  <button type="button" class="btn btn-sm" data-spot-check="${esc(sp.id)}">現場チェック</button>
                  <a href="${mapUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm">地図↗</a>
                </div>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </div>
  `;

  const container = $('tab-ranking');
  container.innerHTML = html;

  container.querySelectorAll('[data-sel-day]').forEach((btn) => {
    btn.onclick = () => {
      app.dayIdx = Number(btn.dataset.selDay);
      const wTop = getDayWinner(app.dayIdx);
      app.hour = wTop ? wTop.sum.bestHour : 6;
      app.checkSpotId = wTop ? wTop.spot.id : null;
      syncUrlParams();
      renderAll();
    };
  });

  container.querySelectorAll('[data-hmode]').forEach((btn) => {
    btn.onclick = () => {
      app.hourlyViewMode = btn.dataset.hmode;
      renderRankingTab();
    };
  });

  container.querySelectorAll('[data-mini-hr]').forEach((btn) => {
    btn.onclick = () => {
      app.hour = Number(btn.dataset.miniHr);
      renderRankingTab();
      $('hourReadout')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
  });

  $('btnPrevDay').onclick = () => {
    if (app.dayIdx > 0) {
      app.dayIdx--;
      const wTop = getDayWinner(app.dayIdx);
      app.hour = wTop ? wTop.sum.bestHour : 6;
      app.checkSpotId = wTop ? wTop.spot.id : null;
      syncUrlParams();
      renderAll();
    }
  };
  $('btnNextDay').onclick = () => {
    if (app.dayIdx < app.forecast.dates.length - 1) {
      app.dayIdx++;
      const wTop = getDayWinner(app.dayIdx);
      app.hour = wTop ? wTop.sum.bestHour : 6;
      app.checkSpotId = wTop ? wTop.spot.id : null;
      syncUrlParams();
      renderAll();
    }
  };

  $('btnTopAdvice').onclick = () => copyPrompt(buildAdvicePrompt({ dayIdx: app.dayIdx, spotId: top.spot.id }));
  $('btnTopCheck').onclick = () => {
    app.checkSpotId = top.spot.id;
    app.checkSafety = null; app.checkWater = null; app.checkBait = null;
    renderOnsiteTab();
    switchTab('onsite');
  };

  container.querySelectorAll('[data-spot-advice]').forEach((btn) => {
    btn.onclick = () => copyPrompt(buildAdvicePrompt({ dayIdx: app.dayIdx, spotId: btn.dataset.spotAdvice }));
  });
  container.querySelectorAll('[data-spot-check]').forEach((btn) => {
    btn.onclick = () => {
      app.checkSpotId = btn.dataset.spotCheck;
      app.checkSafety = null; app.checkWater = null; app.checkBait = null;
      renderOnsiteTab();
      switchTab('onsite');
    };
  });

  renderHourlyVizAndDetails();
}

function renderHourlyVizAndDetails() {
  const vizEl = $('hourlyVizArea');
  if (!vizEl) return;
  const win = getActiveWindow();
  const ranked = getRankedForDay(app.dayIdx);

  if (app.hourlyViewMode === 'heatmap') {
    const spans = {
      day12: { label: '朝〜昼（4〜15時・1h刻み）', hours: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] },
      pm12:  { label: '昼〜夜（12〜23時・1h刻み）', hours: [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23] },
      all2h: { label: '全24時間（2h刻み）',         hours: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22] },
    };
    const activeSpan = spans[app.hourlySpan] || spans.day12;

    vizEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
        <div class="seg-toggle">
          <button type="button" class="seg-btn ${app.hourlySpan === 'day12' ? 'active' : ''}" data-hspan="day12">朝〜昼 4-15時</button>
          <button type="button" class="seg-btn ${app.hourlySpan === 'pm12' ? 'active' : ''}" data-hspan="pm12">昼〜夜 12-23時</button>
          <button type="button" class="seg-btn ${app.hourlySpan === 'all2h' ? 'active' : ''}" data-hspan="all2h">終日 2h刻み</button>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; font-size:11.5px;">
          <span class="badge badge-prime">74+ 狙い目</span>
          <span class="badge badge-go">56+ 成立</span>
          <span class="badge badge-warn">42+ 渋め</span>
          <span class="badge badge-nogo">危険</span>
        </div>
      </div>

      <div class="hourly-matrix-wrap">
        <table class="hourly-matrix">
          <thead>
            <tr>
              <th>スポット（帯平均）</th>
              ${activeSpan.hours.map((h) => {
                const inW = isHourInWindow(h, win);
                const sel = h === app.hour;
                return `<th class="mono ${inW && !win.isAll ? 'hm-hr-col-in' : ''}" style="${sel ? 'color:var(--primary); text-decoration:underline;' : ''}">${String(h).padStart(2, '0')}h</th>`;
              }).join('')}
            </tr>
          </thead>
          <tbody>
            ${ranked.map((item) => {
              const sp = item.spot;
              const hourly = sp.days[app.dayIdx].hourly;
              return `
                <tr>
                  <td>
                    <div style="display:flex; align-items:center; gap:6px; font-weight:800;">
                      <span class="spot-dot" style="background:${item.color};"></span>
                      <span>${esc(sp.shortName)}</span>
                    </div>
                    <div class="mono" style="font-size:11px; color:var(--text-muted);">平均${item.sum.avgScore} / MAX${item.sum.peakScore}</div>
                  </td>
                  ${activeSpan.hours.map((h) => {
                    const hr = hourly.find((x) => x.h === h) || hourly[0];
                    const sc = effScoreAt(hr);
                    const tone = heatToneClass(sc, hr);
                    const inW = isHourInWindow(h, win);
                    const sel = h === app.hour;
                    return `
                      <td class="${inW && !win.isAll ? 'hm-hr-col-in' : ''}">
                        <button type="button" class="hm-hr-btn mono ${tone} ${sel ? 'is-sel' : ''} ${inW ? '' : 'out-win'}" data-hm-hr="${h}" title="${esc(sp.shortName)} ${String(h).padStart(2, '0')}:00 — ${sc}点 (${hr.windDirJa}${hr.effWind}m)">
                          ${sc}
                        </button>
                      </td>
                    `;
                  }).join('')}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    vizEl.querySelectorAll('[data-hspan]').forEach((b) => {
      b.onclick = () => {
        app.hourlySpan = b.dataset.hspan;
        renderHourlyVizAndDetails();
      };
    });
    vizEl.querySelectorAll('[data-hm-hr]').forEach((b) => {
      b.onclick = () => {
        app.hour = Number(b.dataset.hmHr);
        renderHourlyVizAndDetails();
      };
    });
  } else {
    // 24h Line Chart mode
    vizEl.innerHTML = `
      <div id="chartLegend" class="legend-bar" style="margin-bottom:10px;"></div>
      <div class="chart-box">
        <svg id="compareSvg" viewBox="0 0 880 240" class="chart-svg"></svg>
      </div>
    `;

    const legendEl = $('chartLegend');
    legendEl.innerHTML = app.forecast.spots.map((sp, idx) => {
      const col = SPOT_COLORS[idx % SPOT_COLORS.length];
      const hid = app.hiddenSpots.has(sp.id);
      return `
        <button type="button" class="legend-pill ${hid ? 'is-hidden' : ''}" data-leg="${esc(sp.id)}">
          <span class="spot-dot" style="background:${col};"></span>${esc(sp.shortName)}
        </button>
      `;
    }).join('');

    legendEl.querySelectorAll('button[data-leg]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.leg;
        if (app.hiddenSpots.has(id)) app.hiddenSpots.delete(id);
        else app.hiddenSpots.add(id);
        renderHourlyVizAndDetails();
      };
    });

    const W = 880, H = 240, padL = 38, padR = 16, padT = 16, padB = 28;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const xAt = (hr) => padL + (hr / 23) * plotW;
    const yAt = (sc) => padT + plotH - (Math.max(0, Math.min(100, sc)) / 100) * plotH;

    let svg = '';
    if (!win.isAll) {
      const wx1 = xAt(win.start);
      const wx2 = xAt(win.end);
      svg += `<rect x="${wx1.toFixed(1)}" y="${padT}" width="${Math.max(8, wx2 - wx1).toFixed(1)}" height="${plotH}" fill="var(--primary)" opacity="0.10" />`;
    }

    [0, 25, 50, 75, 100].forEach((v) => {
      const y = yAt(v);
      svg += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="${v === 50 || v === 75 ? '4,3' : ''}" />`;
      svg += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--text-muted)">${v}</text>`;
    });

    const refHours = app.forecast.spots[0].days[app.dayIdx].hourly;
    refHours.forEach((hr) => {
      if (hr.maz) {
        const x = xAt(hr.h) - plotW / 46;
        svg += `<rect x="${Math.max(padL, x)}" y="${padT}" width="${plotW / 23}" height="${plotH}" fill="var(--warning)" opacity="0.09" />`;
      }
    });

    const selX = xAt(app.hour);
    svg += `<line x1="${selX}" y1="${padT}" x2="${selX}" y2="${H - padB}" stroke="var(--primary)" stroke-width="2" stroke-dasharray="4,3" />`;

    app.forecast.spots.forEach((sp, idx) => {
      if (app.hiddenSpots.has(sp.id)) return;
      const col = SPOT_COLORS[idx % SPOT_COLORS.length];
      const pts = sp.days[app.dayIdx].hourly.map((hr) => `${xAt(hr.h).toFixed(1)},${yAt(effScoreAt(hr)).toFixed(1)}`).join(' ');
      svg += `<polyline fill="none" stroke="${col}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${pts}" />`;
      const selHr = sp.days[app.dayIdx].hourly.find((x) => x.h === app.hour);
      if (selHr) {
        svg += `<circle cx="${xAt(selHr.h).toFixed(1)}" cy="${yAt(effScoreAt(selHr)).toFixed(1)}" r="5" fill="${col}" stroke="var(--surface)" stroke-width="2" />`;
      }
    });

    for (let hr = 0; hr < 24; hr += 2) {
      svg += `<text x="${xAt(hr).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--text-muted)">${String(hr).padStart(2, '0')}h</text>`;
    }
    for (let hr = 0; hr < 24; hr++) {
      const w = plotW / 23;
      svg += `<rect data-hr="${hr}" x="${(xAt(hr) - w / 2).toFixed(1)}" y="${padT}" width="${w.toFixed(1)}" height="${plotH}" fill="transparent" style="cursor:pointer;" />`;
    }

    $('compareSvg').innerHTML = svg;
    $('compareSvg').querySelectorAll('rect[data-hr]').forEach((r) => {
      r.onclick = () => {
        app.hour = Number(r.dataset.hr);
        renderHourlyVizAndDetails();
      };
    });
  }

  // Update slider & selected-hour detail rows
  const slider = $('hourSlider');
  slider.value = app.hour;
  slider.oninput = () => {
    app.hour = Number(slider.value);
    renderHourlyVizAndDetails();
  };

  const refHours = app.forecast.spots[0].days[app.dayIdx].hourly;
  const refH = refHours.find((x) => x.h === app.hour) || refHours[0];
  const tideLbl = refH.tideDir === 'rising' ? '上げ潮' : refH.tideDir === 'falling' ? '下げ潮' : '潮止まり';
  $('hourReadout').textContent = `${String(app.hour).padStart(2, '0')}:00`;
  $('hourTideMeta').textContent = `${refH.tideName} ・ 概算潮位 ${refH.tideCm}cm (${tideLbl})${refH.maz ? ' ・ マヅメ帯' : ''}`;

  const rows = app.forecast.spots.map((sp, idx) => {
    const hObj = sp.days[app.dayIdx].hourly.find((x) => x.h === app.hour) || sp.days[app.dayIdx].hourly[0];
    return { sp, col: SPOT_COLORS[idx % SPOT_COLORS.length], hObj, effSc: effScoreAt(hObj) };
  }).sort((a, b) => b.effSc - a.effSc);

  $('hourRows').innerHTML = rows.map((r, i) => {
    const h = r.hObj;
    const rel = h.windRel >= 130 ? '追い風' : h.windRel <= 50 ? '向かい風' : '横風';
    const wTxt = h.effWave !== null ? `波${h.effWave}m (沖${h.rawWave}m)` : '波:長期目安';
    const tTxt = h.seaTemp !== null ? `水温${h.seaTemp}℃` : '';
    const alertTxt = h.alerts.length ? h.alerts.join('・') : '安全良好';
    const alertCol = h.danger ? 'var(--danger)' : h.warn ? 'var(--warning)' : 'var(--success)';
    return `
      <div class="hour-row ${i === 0 ? 'is-top' : ''}">
        <strong class="mono">${i + 1}位</strong>
        <div style="font-weight:800; display:flex; align-items:center; gap:7px;">
          <span class="spot-dot" style="background:${r.col};"></span>${esc(r.sp.shortName)}
        </div>
        <strong class="mono" style="font-size:15px;">${r.effSc}点</strong>
        <div class="hour-row-sub mono">
          <span class="mono">💨 ${esc(h.windDirJa)} ${h.effWind}m (${rel}${h.windSheltered ? '・風裏' : ''})</span>
          <span class="mono">🌊 ${wTxt} ${tTxt}</span>
          <span style="font-weight:700; color:${alertCol};">${esc(alertTxt)}</span>
        </div>
      </div>
    `;
  }).join('');
}

function renderOnsiteTab() {
  const dk = app.forecast.dates[app.dayIdx];
  const f = fmtDate(dk);
  const ranked = getRankedForDay(app.dayIdx);
  if (!app.checkSpotId || !ranked.some((r) => r.spot.id === app.checkSpotId)) {
    app.checkSpotId = ranked[0]?.spot.id;
  }

  const cur = ranked.find((r) => r.spot.id === app.checkSpotId) || ranked[0];
  const sp = cur.spot;
  const sum = cur.sum;
  const backups = ranked.filter((r) => r.spot.id !== sp.id && r.sum.verdict !== 'nogo').slice(0, 2);
  const mainFish = FISH_MAP[sum.fishId] || FISH_MASTERS[0];
  const startH = (sum.bestHour + 23) % 24;
  const cutoffH = (sum.bestHour + 2) % 24;

  const rodsTxt = (app.tackleMaster.rods || []).map((r) => (typeof r === 'string' ? r : r.name)).join(' / ');

  const renderBackups = (title) => {
    if (!backups.length) {
      return `<div style="font-weight:700; color:var(--danger);">この日は他の候補も荒天予想のため、無理せず別日への変更をおすすめします。</div>`;
    }
    return `
      <div style="margin-top:6px;">
        <div style="font-size:13px; font-weight:800; margin-bottom:8px;">${esc(title)}</div>
        <div class="rig-grid">
          ${backups.map((b, i) => {
            const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${b.spot.lat},${b.spot.lon}`;
            return `
              <div class="rig-box">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                  <strong>移動候補${i + 1}: ${esc(b.spot.name)}</strong>
                  <span class="badge ${badgeClass(b.sum.verdict)} mono">${b.sum.displayScore}点</span>
                </div>
                <div style="font-size:12.5px; color:var(--text-secondary); margin-top:4px;">
                  ピーク ${String(b.sum.bestHour).padStart(2, '0')}:00 ・ ${esc(b.sum.windDirJa)}${b.sum.effWind}m ${b.sum.tags.length ? '・' + esc(b.sum.tags.join('・')) : ''}
                </div>
                <div style="display:flex; gap:8px; margin-top:10px;">
                  <a href="${navUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">🧭 経路ナビ↗</a>
                  <button type="button" class="btn btn-sm" data-switch-check="${esc(b.spot.id)}">ここに切替</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  };

  let verdictHtml = '';
  if (app.checkSafety === 'ng') {
    verdictHtml = `
      <div class="verdict-box tone-ng">
        <strong style="font-size:16px; color:var(--danger);">▲ 即撤退・移動推奨（安全・立入規制NG）</strong>
        <p style="margin:0; font-size:13.5px;">立入禁止看板・波被り・足場不良がある場合は迷わず撤退してください。同じ日の安全な次点スポットへ移動しましょう。</p>
        ${renderBackups('今すぐ移動できる安全な次点スポット')}
      </div>
    `;
  } else if (app.checkSafety === 'ok' && app.checkWater === 'muddy') {
    verdictHtml = `
      <div class="verdict-box tone-warn">
        <strong style="font-size:16px; color:var(--warning);">● 激濁り対応モード：匂いのエサ釣り切替 または 移動</strong>
        <p style="margin:0; font-size:13.5px;">カフェオレ状の激濁りでは視覚頼りの魚が落ちます。①このままやるなら<strong>青イソメの足元胴突き・ちょい投げ（ハゼ・カサゴ・クロダイ・シーバス）</strong>へ切替、②本命重視なら下の次点スポットへ移動がおすすめです。</p>
        ${renderBackups('濁りが薄い可能性のある次点候補')}
      </div>
    `;
  } else if (app.checkSafety === 'ok' && app.checkWater === 'good' && app.checkBait === 'yes') {
    verdictHtml = `
      <div class="verdict-box tone-ok">
        <strong style="font-size:16px; color:var(--success);">◎ 勝負タイム！条件OK・そのまま開始</strong>
        <div style="font-size:13.5px; font-weight:700;">目安：${String(startH).padStart(2, '0')}:00頃スタート → 勝負 ${String(sum.bestHour).padStart(2, '0')}:00前後 → 無反応なら ${String(cutoffH).padStart(2, '0')}:00 で見切り</div>
        <div class="rig-grid">
          <div class="rig-box">
            <div style="font-weight:800; color:var(--primary);">本命仕掛け：${esc(mainFish.name)}</div>
            <div style="margin-top:4px; color:var(--text-secondary);">${esc(mainFish.gear)}</div>
          </div>
          <div class="rig-box">
            <div style="font-weight:800;">ボウズ逃れ保険ワザ</div>
            <div style="margin-top:4px; color:var(--text-secondary);">反応が止まったら足元キワ・石の隙間を<strong>胴突き（オモリ3〜5号＋青イソメ）</strong>で底トントン。</div>
          </div>
        </div>
        ${rodsTxt ? `<div style="font-size:12.5px;">登録済みタックル: <strong>${esc(rodsTxt)}</strong></div>` : ''}
      </div>
    `;
  } else if (app.checkSafety === 'ok' && app.checkWater === 'good' && app.checkBait === 'no') {
    verdictHtml = `
      <div class="verdict-box tone-go">
        <strong style="font-size:16px; color:var(--primary);">○ 時合待ち ＆ ボウズ逃れ保険発動（ベイト未確認）</strong>
        <p style="margin:0; font-size:13.5px;">まずは<strong>①足元胴突き（青イソメ）</strong>と<strong>②ちょい投げ（キス針7号）</strong>で足元・底から1匹確保しつつ、時合（${String(sum.bestHour).padStart(2, '0')}:00前後）を待つのが鉄板です。<strong>${String(cutoffH).padStart(2, '0')}:00</strong> まで反応がなければ次点へ移動しましょう。</p>
        ${renderBackups('見切り時刻に移動する次点スポット')}
      </div>
    `;
  } else {
    verdictHtml = `
      <div class="verdict-box">
        <strong>上の3つを現地でタップすると、その場の行動判定が出ます</strong>
        <div style="font-size:13px; color:var(--text-secondary);">オフライン（電波が弱い漁港・堤防）でも動作します。迷ったら下のボタンで現地状況をそのままAntigravityへ送れます。</div>
      </div>
    `;
  }

  const container = $('tab-onsite');
  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="section-title">現地到着・3点目視チェック（${f.label}(${f.wd})）</h2>
          <p class="section-desc">現場で片手タップするだけで「続行／仕掛け切替／2位へ移動」を即判定</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <select id="onsiteSpotSel" class="field-select" style="width:auto; min-width:210px;">
            ${ranked.map((r, i) => `<option value="${esc(r.spot.id)}" ${r.spot.id === sp.id ? 'selected' : ''}>${i + 1}位: ${esc(r.spot.shortName)}（${r.sum.displayScore}点）</option>`).join('')}
          </select>
          <button type="button" class="btn btn-sm" id="btnResetOnsite">リセット</button>
        </div>
      </div>

      <div class="check-grid">
        <div class="check-card">
          <div class="check-title">① 安全・立入規制</div>
          <div class="check-hint">立入禁止看板・工事柵・波被り・危険な風がないか確認</div>
          <div class="check-btns">
            <button type="button" class="check-choice ${app.checkSafety === 'ok' ? 'active-ok' : ''}" data-chk="safety" data-val="ok">✓ 問題なし</button>
            <button type="button" class="check-choice ${app.checkSafety === 'ng' ? 'active-ng' : ''}" data-chk="safety" data-val="ng">✕ 危険・禁止</button>
          </div>
        </div>

        <div class="check-card">
          <div class="check-title">② 水色・ゴミ</div>
          <div class="check-hint">海面をのぞいて濁り具合と漂流ゴミ・海藻をチェック</div>
          <div class="check-btns">
            <button type="button" class="check-choice ${app.checkWater === 'good' ? 'active-ok' : ''}" data-chk="water" data-val="good">✓ 澄み〜笹濁り</button>
            <button type="button" class="check-choice ${app.checkWater === 'muddy' ? 'active-warn' : ''}" data-chk="water" data-val="muddy">△ 激濁り・ゴミ</button>
          </div>
        </div>

        <div class="check-card">
          <div class="check-title">③ ベイト・周囲の反応</div>
          <div class="check-hint">小魚の群れ・海鳥・海面のザワつき・周囲の釣果を確認</div>
          <div class="check-btns">
            <button type="button" class="check-choice ${app.checkBait === 'yes' ? 'active-ok' : ''}" data-chk="bait" data-val="yes">✓ 気配・釣果あり</button>
            <button type="button" class="check-choice ${app.checkBait === 'no' ? 'active-warn' : ''}" data-chk="bait" data-val="no">△ 静か・反応なし</button>
          </div>
        </div>
      </div>

      <div style="margin-top:16px;">${verdictHtml}</div>

      ${(() => {
        const adv = buildTacticalAdvice({
          spot: sp,
          dayObj: sp.days[app.dayIdx],
          sum,
          fishId: app.fish,
          timeWindow: getActiveWindow(),
        });
        return `
          <div class="advice-panel">
            <div class="advice-panel-title">🎯 ${esc(sp.shortName)} の立ち回り ＆ 仕掛けガイド</div>
            <div class="advice-grid">
              <div class="advice-item">
                <div class="advice-item-label">🚶 立ち回り・時間帯</div>
                <div>${esc(adv.movement)}</div>
              </div>
              <div class="advice-item">
                <div class="advice-item-label">🎣 仕掛け・エサ ＆ 風波対応</div>
                <div>${esc(adv.rig)} ${esc(adv.adjust)}</div>
              </div>
            </div>
          </div>
        `;
      })()}

      <div style="margin-top:16px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <span style="font-size:12.5px; color:var(--text-muted);">規制メモ：${esc(sp.regulationNote)}</span>
        <button type="button" class="btn btn-primary" id="btnOnsiteAdvice">💬 この現地状況でAIに相談（コピー）</button>
      </div>
    </div>
  `;

  $('onsiteSpotSel').onchange = (e) => {
    app.checkSpotId = e.target.value;
    app.checkSafety = null; app.checkWater = null; app.checkBait = null;
    renderOnsiteTab();
  };
  $('btnResetOnsite').onclick = () => {
    app.checkSafety = null; app.checkWater = null; app.checkBait = null;
    renderOnsiteTab();
  };
  container.querySelectorAll('[data-chk]').forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.chk;
      const v = btn.dataset.val;
      if (k === 'safety') app.checkSafety = v;
      if (k === 'water') app.checkWater = v;
      if (k === 'bait') app.checkBait = v;
      renderOnsiteTab();
    };
  });
  container.querySelectorAll('[data-switch-check]').forEach((btn) => {
    btn.onclick = () => {
      app.checkSpotId = btn.dataset.switchCheck;
      app.checkSafety = null; app.checkWater = null; app.checkBait = null;
      renderOnsiteTab();
    };
  });
  $('btnOnsiteAdvice').onclick = () => copyPrompt(buildAdvicePrompt({ dayIdx: app.dayIdx, spotId: sp.id, includeOnsite: true }), '💬 現地状況 AI緊急相談プロンプト');
}

function renderIntelTab() {
  const intel = (app.intelMaster.groups && app.intelMaster.groups[app.groupKey]) || { verifiedAt: '-', reports: [], notes: [] };
  const excl = app.forecast.excludedNotices || [];
  const logs = (app.logsMaster.logs || []).filter((l) => !l.group || l.group === app.groupKey);
  const tackle = app.tackleMaster || { rods: [], reels: [], rigsAndLures: [], accessories: [] };
  const hasTackle = (tackle.rods?.length || 0) + (tackle.reels?.length || 0) + (tackle.rigsAndLures?.length || 0) > 0;

  const container = $('tab-intel');
  container.innerHTML = `
    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="section-title">直近の実釣果・現地裏取り</h3>
            <p class="section-desc">確認日: ${esc(intel.verifiedAt || '最新')}</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="btnAskIntelUpdate">💬 AIに最新裏取りを依頼</button>
        </div>
        ${intel.reports?.length
          ? `<ul class="clean-list">${intel.reports.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`
          : `<p class="section-desc">登録済みの裏取りメモはありません。</p>`}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="section-title" style="color:var(--danger);">立入禁止・除外スポット ＆ 注意</h3>
            <p class="section-desc">法令・安全配慮により比較から自動除外</p>
          </div>
        </div>
        <ul class="clean-list">
          ${excl.map((x) => `<li><strong>${esc(x)}</strong></li>`).join('')}
          ${(intel.notes || []).map((n) => `<li>${esc(n)}</li>`).join('')}
        </ul>
      </div>
    </div>

    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="section-title">あなたの釣行ログ（${logs.length}件）</h3>
            <p class="section-desc">Antigravityで記録するとこのボードにも自動同期されます</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="btnLogTemplate">💬 釣果記録テンプレ</button>
        </div>
        ${logs.length ? `
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${logs.map((l) => {
              const ct = (l.catches || []).map((c) => `${c.fish}${c.count ? '×' + c.count : ''}${c.sizeCm ? '(' + c.sizeCm + 'cm)' : ''}`).join(' / ') || 'ボウズ・調査';
              return `
                <div class="log-item">
                  <div style="display:flex; justify-content:space-between; gap:8px; font-weight:800;">
                    <span>${esc(l.date)} ${esc(l.spotName)}</span>
                    <span class="mono" style="font-size:12px; color:var(--text-muted); font-weight:500;">${esc(l.timeRange || '')}</span>
                  </div>
                  <div style="color:var(--primary); font-weight:700;">釣果: ${esc(ct)}</div>
                  ${l.rigsUsed?.length ? `<div style="font-size:12.5px; color:var(--text-secondary);">仕掛け: ${esc(l.rigsUsed.join('・'))}</div>` : ''}
                  ${l.memo ? `<div style="font-size:12.5px; color:var(--text-muted);">メモ: ${esc(l.memo)}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : `<p class="section-desc">まだ釣行ログがありません。上の「釣果記録テンプレ」をコピーしてAntigravityに送ると永続保存＆この画面へ同期されます。</p>`}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="section-title">登録済み 手持ちタックル</h3>
            <p class="section-desc">登録するとAIが手持ち道具前提で仕掛け提案します</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="btnTackleTemplate">💬 タックル登録テンプレ</button>
        </div>
        ${hasTackle ? `
          <div style="display:flex; flex-direction:column; gap:8px; font-size:13.5px;">
            ${tackle.rods?.length ? `<div><strong>竿：</strong>${tackle.rods.map((r) => esc(typeof r === 'string' ? r : `${r.name}${r.spec ? ' (' + r.spec + ')' : ''}`)).join(' ／ ')}</div>` : ''}
            ${tackle.reels?.length ? `<div><strong>リール/ライン：</strong>${tackle.reels.map((r) => esc(typeof r === 'string' ? r : `${r.name}${r.line ? ' [' + r.line + ']' : ''}`)).join(' ／ ')}</div>` : ''}
            ${tackle.rigsAndLures?.length ? `<div><strong>仕掛け・ルアー：</strong>${tackle.rigsAndLures.map((x) => esc(x)).join('、')}</div>` : ''}
            ${tackle.accessories?.length ? `<div><strong>装備：</strong>${tackle.accessories.map((x) => esc(x)).join('、')}</div>` : ''}
          </div>
        ` : `<p class="section-desc">まだ未登録です。「タックル登録テンプレ」を使ってお持ちの竿・リールをAntigravityに伝えると、ここに自動反映されます。</p>`}
        <div style="margin-top:14px; padding-top:12px; border-top:1px dashed var(--border);">
          <button type="button" class="btn btn-sm" id="btnAddSpotTemplate">＋ 新しいマイポイント追加をAIに依頼</button>
        </div>
      </div>
    </div>
  `;

  $('btnAskIntelUpdate').onclick = () => copyPrompt(`${app.forecast.title}の最新釣果と立入禁止・工事規制をWeb裏取りして、常設SHORE BIボード（intel.json）も更新して！`, '💬 最新裏取り依頼プロンプト');
  $('btnLogTemplate').onclick = () => copyPrompt(`釣果を記録して、常設SHORE BIボードにも反映して！\n・日付: YYYY-MM-DD\n・場所: （例：平磯港 / 涸沼川河口）\n・時間: 06:00-10:00\n・釣果: （例：カサゴ3匹 18cm、ハゼ5匹）\n・仕掛け: （例：足元胴突き 青イソメ）\n・メモ: （風・駐車場・気づきなど）`, '💬 釣果ログ記録テンプレート');
  $('btnTackleTemplate').onclick = () => copyPrompt(`手持ちのタックルを登録して、常設SHORE BIボードにも反映して！\n・竿: （例：エギングロッド 8.6ft M）\n・リール/ライン: （例：2500番スピニング PE0.8号＋リーダー3号）\n・手持ち仕掛け/ルアー: （例：胴突き、サビキ4号、メタルジグ20g）`, '💬 タックル登録テンプレート');
  $('btnAddSpotTemplate').onclick = () => copyPrompt(`新しい釣り場をマイポイントに登録して、常設SHORE BIボードにも反映して！\n・場所名またはGoogleマップURL: \n・入れたいグループ: （大洗 / 館山 / 新規エリア名）`, '💬 マイポイント追加テンプレート');
}

function renderAll() {
  if (!app.forecast) return;
  renderControls();
  renderCalendarTab();
  renderRankingTab();
  renderOnsiteTab();
  renderIntelTab();
}

// ============================================================================
// Data Loading, PWA & Init
// ============================================================================

async function loadForecast({ forceRefresh = false } = {}) {
  $('loadingState').hidden = false;
  $('loadingText').textContent = `${app.spotsMaster.groups[app.groupKey].title} の最新14日間予報を取得中...`;
  document.querySelectorAll('.tab-panel').forEach((p) => { p.hidden = true; });
  $('liveStatusText').textContent = '取得中...';

  try {
    const grp = app.spotsMaster.groups[app.groupKey];
    app.forecast = await fetchGroupForecast(app.groupKey, grp, { forceRefresh });

    const urlDay = new URLSearchParams(window.location.search).get('day');
    if (urlDay) {
      const idx = app.forecast.dates.indexOf(urlDay);
      if (idx >= 0) app.dayIdx = idx;
    }

    const wTop = getDayWinner(app.dayIdx);
    if (wTop) {
      app.hour = wTop.sum.bestHour;
      if (!app.checkSpotId) app.checkSpotId = wTop.spot.id;
    }

    const dot = $('liveStatusDot');
    if (app.forecast.offlineFallback) {
      $('liveStatusText').textContent = `オフライン表示 (${app.forecast.fetchedAtJst}取得分)`;
      if (dot) dot.style.background = 'var(--warning)';
    } else {
      $('liveStatusText').textContent = `予報 ${app.forecast.fetchedAtJst}更新${app.forecast.fromCache ? ' (キャッシュ)' : ''}`;
      if (dot) dot.style.background = 'var(--success)';
    }
    $('loadingState').hidden = true;
    renderAll();
    switchTab(app.tab);
    syncUrlParams();
  } catch (err) {
    $('loadingText').textContent = `予報取得エラー: ${err.message}（再読み込みをお試しください）`;
    $('liveStatusText').textContent = '取得失敗';
  }
}

function initPwa() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
        // ignore SW registration failure in unsupported contexts
      });
    });
  }

  const installBtn = $('btnInstallApp');
  const installModal = $('installModal');
  const installGuideBody = $('installGuideBody');
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone || !installBtn) return;

  let deferredPrompt = null;
  const ua = navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);

  const showGuideModal = () => {
    if (isIos) {
      installGuideBody.innerHTML = `
        <div class="install-step"><strong>iPhone / iPad（Safari）</strong><br>1. 画面下の <strong>共有ボタン（□に上矢印）</strong> をタップ<br>2. 下へスクロールして <strong>「ホーム画面に追加」</strong> → <strong>「追加」</strong> をタップ</div>
        <div class="install-step">※ Chrome等の別ブラウザで開いている場合は、一度 <strong>Safari</strong> でこのURLを開き直すと「ホーム画面に追加」が使えます。</div>
      `;
    } else if (isAndroid) {
      installGuideBody.innerHTML = `
        <div class="install-step"><strong>Android（Chrome）</strong><br>1. 画面右上の <strong>︙（メニュー）</strong> をタップ<br>2. <strong>「アプリをインストール」</strong>（または「ホーム画面に追加」）をタップ</div>
      `;
    } else {
      installGuideBody.innerHTML = `
        <div class="install-step"><strong>PC（Chrome / Edge）</strong><br>アドレスバー右端の <strong>インストールアイコン（画面に↓マーク）</strong>、または右上メニューから <strong>「SHORE BI をインストール」</strong> をクリックしてください。</div>
        <div class="install-step"><strong>スマホで入れたい場合</strong><br>スマホの Safari（iPhone）または Chrome（Android）でこのURLを開き、共有／メニューから「ホーム画面に追加」または「アプリをインストール」を選んでください。</div>
      `;
    }
    installModal.classList.add('open');
  };

  installBtn.hidden = false;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.hidden = false;
    installBtn.textContent = '📲 アプリをインストール';
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installBtn.hidden = true;
    showToast('SHORE BI をアプリとしてインストールしました！');
  });

  installBtn.onclick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      if (choice && choice.outcome === 'accepted') {
        installBtn.hidden = true;
      }
    } else {
      showGuideModal();
    }
  };

  $('btnCloseInstallModal').onclick = () => installModal.classList.remove('open');
  installModal.onclick = (e) => {
    if (e.target === installModal) installModal.classList.remove('open');
  };
}

function initTheme() {
  const saved = localStorage.getItem('shore_bi_theme');
  const dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('btnTheme').textContent = dark ? '☀ 明るく' : '🌙 暗転';

  $('btnTheme').onclick = () => {
    const isDark = document.documentElement.dataset.theme === 'dark';
    const next = isDark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('shore_bi_theme', next);
    $('btnTheme').textContent = next === 'dark' ? '☀ 明るく' : '🌙 暗転';
  };
}

async function init() {
  initTheme();
  initPwa();

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });
  $('btnRefresh').onclick = () => loadForecast({ forceRefresh: true });
  $('btnCloseModal').onclick = () => $('promptModal').classList.remove('open');
  $('promptModal').onclick = (e) => {
    if (e.target === $('promptModal')) $('promptModal').classList.remove('open');
  };
  $('btnCopyAgain').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('modalTextarea').value);
      showToast('もう一度コピーしました！');
    } catch {
      $('modalTextarea').select();
      document.execCommand('copy');
      showToast('コピーしました！');
    }
  };

  const fetchJson = (p, fallback) => fetch(p, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : fallback)).catch(() => fallback);
  const [spots, logs, tackle, intel] = await Promise.all([
    fetchJson('./data/my_spots.json', null),
    fetchJson('./data/fishing_logs.json', { logs: [] }),
    fetchJson('./data/my_tackle.json', { rods: [], reels: [], rigsAndLures: [], accessories: [] }),
    fetchJson('./data/intel.json', { groups: {} }),
  ]);

  if (!spots || !spots.groups) {
    $('loadingText').textContent = 'data/my_spots.json の読み込みに失敗しました。';
    return;
  }

  app.spotsMaster = spots;
  app.logsMaster = logs;
  app.tackleMaster = tackle;
  app.intelMaster = intel;

  const params = new URLSearchParams(window.location.search);
  const savedGroup = localStorage.getItem('shore_bi_pref_group');
  const savedFish = localStorage.getItem('shore_bi_pref_fish');
  const savedTw = localStorage.getItem('shore_bi_pref_tw');
  const savedStart = Number(localStorage.getItem('shore_bi_pref_tw_start') ?? 6);
  const savedEnd = Number(localStorage.getItem('shore_bi_pref_tw_end') ?? 12);

  const reqGroup = params.get('group') || savedGroup || 'oarai';
  app.groupKey = spots.groups[reqGroup] ? reqGroup : Object.keys(spots.groups)[0];

  const reqFish = params.get('fish') || savedFish || 'bouzu_escape';
  app.fish = (reqFish === 'best' || FISH_MAP[reqFish]) ? reqFish : 'bouzu_escape';

  const reqTw = params.get('tw') || savedTw || 'all';
  if (/^\d{1,2}-\d{1,2}$/.test(reqTw)) {
    const [sH, eH] = reqTw.split('-').map(Number);
    app.timeWindow = 'custom';
    app.customStart = Math.max(0, Math.min(23, sH));
    app.customEnd = Math.max(0, Math.min(23, eH));
  } else if (reqTw === 'custom') {
    app.timeWindow = 'custom';
    app.customStart = Number.isFinite(savedStart) ? savedStart : 6;
    app.customEnd = Number.isFinite(savedEnd) ? savedEnd : 12;
  } else if (TIME_WINDOWS[reqTw]) {
    app.timeWindow = reqTw;
  }

  const reqTab = params.get('tab');
  if (['calendar', 'ranking', 'onsite', 'intel'].includes(reqTab)) app.tab = reqTab;

  renderControls();
  await loadForecast({ forceRefresh: false });
}

init();
