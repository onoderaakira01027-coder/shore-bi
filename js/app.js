import { FISH_MASTERS, FISH_MAP, fetchGroupForecast, fetchAllGroupsForecast, buildTacticalAdvice, buildTackleRecommendation, weatherInfo } from './scoring.js';

const SPOT_COLORS_LIGHT = ['#09637c', '#c2610c', '#0b6e55', '#1d4ed8', '#be123c', '#475569', '#059669', '#0284c7'];
const SPOT_COLORS_DARK  = ['#38bdf8', '#fbbf24', '#34d399', '#818cf8', '#fb7185', '#cbd5e1', '#2dd4bf', '#60a5fa'];
const WD = ['日', '月', '火', '水', '木', '金', '土'];

const TIME_WINDOWS = {
  all:       { label: '終日（0〜23時）',      short: '終日',     start: 0,  end: 23 },
  dawn:      { label: '深夜〜朝（2〜8時）',    short: '2〜8時',   start: 2,  end: 8  },
  morning:   { label: '朝〜午前（5〜11時）',   short: '5〜11時',  start: 5,  end: 11 },
  daytime:   { label: '日中（9〜16時）',      short: '9〜16時',  start: 9,  end: 16 },
  afternoon: { label: '午後〜夕（13〜19時）',  short: '13〜19時', start: 13, end: 19 },
  night:     { label: '夜釣り（18〜23時）',    short: '18〜23時', start: 18, end: 23 },
};

const QUICK_FISH_CHIPS = ['カサゴ', 'メバル', 'ハゼ', 'アジ', 'イワシ', 'シロギス', 'カレイ', 'ドンコ', 'クロダイ', 'シーバス', 'ヒラメ', 'アオリイカ', '青物', 'フグ・ベラ'];
const QUICK_RIG_CHIPS = ['足元胴突き(青イソメ)', 'ちょい投げ(青イソメ)', 'サビキ＋アミ姫', 'アジング/ライトワーム', 'サーフルアー', 'エギング', '泳がせ釣り'];
const LOCAL_LOGS_KEY = 'shore_bi_local_logs_v1';
const CHECK_STATE_KEY = 'shore_bi_onsite_checks_v1';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

function lsGet(key, fallback = null) {
  try {
    const v = localStorage.getItem(key);
    return v !== null ? v : fallback;
  } catch {
    return fallback;
  }
}

function lsSet(key, val) {
  try {
    localStorage.setItem(key, val);
    return true;
  } catch {
    return false;
  }
}

function getSpotColor(idx) {
  const dark = document.documentElement.dataset.theme === 'dark';
  const palette = dark ? SPOT_COLORS_DARK : SPOT_COLORS_LIGHT;
  return palette[idx % palette.length];
}

function getJstNowParts() {
  const j = new Date(Date.now() + 9 * 3600000);
  const dateKey = `${j.getUTCFullYear()}-${String(j.getUTCMonth() + 1).padStart(2, '0')}-${String(j.getUTCDate()).padStart(2, '0')}`;
  return { dateKey, hour: j.getUTCHours() };
}

const app = {
  spotsMaster: null,
  logsMaster: { logs: [] },
  tackleMaster: { rods: [], reels: [], rigsAndLures: [], accessories: [] },
  intelMaster: { groups: {} },
  forecast: null,

  // Cross-Kanto Best of Best state
  allForecast: null,
  allLoading: false,
  allError: null,
  bobTerrain: 'all',
  bobDrive: 'all',
  bobArea: 'all',
  bobLimit: 10,

  groupKey: 'oarai',
  spotFilter: 'all',
  fish: 'bouzu_escape',
  timeWindow: 'all',
  customStart: 6,
  customEnd: 12,

  tab: 'calendar',
  weekView: 1,
  dayIdx: 0,
  hour: 6,
  hourlyViewMode: 'heatmap',
  hourlySpan: 'day12',
  hiddenSpots: new Set(),
  isLoading: false,

  checkSpotId: null,
  checkSafety: null,
  checkWater: null,
  checkBait: null,

  // Quick log modal state
  qlHit: true,
  qlFishes: new Set(),
  qlRigs: new Set(),
  qlSpotId: null,
};

// ============================================================================
// Merged Logs (Server JSON + Local Quick Logs, Always Descending by Date)
// ============================================================================

function loadLocalLogs() {
  try {
    const raw = lsGet(LOCAL_LOGS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalLog(entry) {
  const cur = loadLocalLogs();
  const next = [entry, ...cur.filter((x) => x.id !== entry.id)];
  lsSet(LOCAL_LOGS_KEY, JSON.stringify(next));
}

function getAllLogsAllGroups() {
  const server = Array.isArray(app.logsMaster?.logs) ? app.logsMaster.logs : [];
  const local = loadLocalLogs();
  const seen = new Set();
  const merged = [];
  for (const item of [...local, ...server]) {
    if (!item) continue;
    const key = item.id || `${item.date}_${item.spotId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

function getAllLogsForGroup(groupKey = app.groupKey) {
  return getAllLogsAllGroups().filter((item) => !item.group || item.group === groupKey);
}

function formatSpotRecordBadge(spLogs) {
  if (!spLogs || spLogs.length === 0) return '';
  const total = spLogs.length;
  const wins = spLogs.filter((l) => Array.isArray(l.catches) && l.catches.length > 0).length;
  const latest = spLogs[0];
  const hasCatch = Array.isArray(latest.catches) && latest.catches.length > 0;
  const catchTxt = hasCatch
    ? latest.catches.map((c) => `${c.fish}${c.count ? '×' + c.count : ''}`).slice(0, 2).join('・')
    : 'ボウズ/調査';
  if (wins > 0) {
    return `<div class="badge badge-prime" style="align-self:flex-start;">🎣 実績 ${total}戦${wins}勝（直近 ${esc(latest.date)}: ${esc(catchTxt)}）</div>`;
  }
  return `<div class="badge badge-tag" style="align-self:flex-start;">📝 記録${total}件（直近 ${esc(latest.date)}: ${esc(catchTxt)}）</div>`;
}

// ============================================================================
// Persistent 3-Point On-Site Check Storage
// ============================================================================

function loadCheckState(dateKey, spotId) {
  try {
    const raw = lsGet(CHECK_STATE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const entry = map[`${dateKey}_${spotId}`];
    if (entry) {
      app.checkSafety = entry.safety || null;
      app.checkWater = entry.water || null;
      app.checkBait = entry.bait || null;
      return;
    }
  } catch {
    // ignore
  }
  app.checkSafety = null;
  app.checkWater = null;
  app.checkBait = null;
}

function persistCheckState() {
  if (!app.forecast || !app.checkSpotId) return;
  const dk = app.forecast.dates[app.dayIdx];
  try {
    const raw = lsGet(CHECK_STATE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[`${dk}_${app.checkSpotId}`] = {
      safety: app.checkSafety,
      water: app.checkWater,
      bait: app.checkBait,
      ts: Date.now(),
    };
    // Keep only latest 30 entries
    const entries = Object.entries(map).sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0)).slice(0, 30);
    lsSet(CHECK_STATE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore
  }
}

function selectDayAndSpot(dayIdx, spotId = null, hour = null) {
  app.dayIdx = Math.max(0, Math.min((app.forecast?.dates.length || 1) - 1, dayIdx));
  const wTop = getDayWinner(app.dayIdx);
  const focusedId = app.spotFilter !== 'all' ? app.spotFilter : null;
  app.checkSpotId = spotId || focusedId || (wTop ? wTop.spot.id : app.forecast?.spots[0]?.id || null);
  app.hour = hour !== null ? hour : (wTop ? wTop.sum.bestHour : 6);
  if (app.forecast && app.checkSpotId) {
    loadCheckState(app.forecast.dates[app.dayIdx], app.checkSpotId);
  }
}

// ============================================================================
// Utilities & Time-Window Dynamic Scoring (with B-3 Safety + Wraparound)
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
    const start = Math.max(0, Math.min(23, Math.trunc(app.customStart)));
    const end = Math.max(0, Math.min(23, Math.trunc(app.customEnd)));
    const wraps = start > end;
    return {
      isAll: start === 0 && end === 23,
      wraps,
      start,
      end,
      label: wraps ? `指定（${start}時〜翌${end}時）` : `指定（${start}〜${end}時）`,
      short: wraps ? `${start}〜翌${end}時` : `${start}〜${end}時`,
    };
  }
  const preset = Object.hasOwn(TIME_WINDOWS, app.timeWindow) ? TIME_WINDOWS[app.timeWindow] : TIME_WINDOWS.all;
  return {
    isAll: app.timeWindow === 'all',
    wraps: false,
    start: preset.start,
    end: preset.end,
    label: preset.label,
    short: preset.short,
  };
}

function isHourInWindow(h, win = getActiveWindow()) {
  if (win.wraps) return h >= win.start || h <= win.end;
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

function windArrowHtml(windDir, castBearing, windRel) {
  // Visual arrow showing wind travel direction relative to angler facing sea (top = sea/castBearing)
  const relAngle = (((windDir + 180 - castBearing) % 360) + 360) % 360;
  const cls = windRel >= 130 ? 'wind-arrow-tail' : windRel <= 50 ? 'wind-arrow-head' : 'wind-arrow-cross';
  const title = windRel >= 130 ? '追い風（背中→海）' : windRel <= 50 ? '向かい風（海→正面）' : '横風';
  return `<span class="wind-arrow ${cls}" title="${title}"><svg width="12" height="12" viewBox="0 0 12 12" style="transform:rotate(${Math.round(relAngle)}deg);"><path d="M6 1L10 9.5L6 7.5L2 9.5Z" fill="currentColor"/></svg></span>`;
}

function pressureArrow(change3h) {
  if (change3h <= -1.2) return '気圧↘';
  if (change3h >= 1.2) return '気圧↗';
  return '気圧→';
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
  if (hourly.length === 0) {
    return {
      ...base,
      peakScore: 0,
      avgScore: 0,
      displayScore: 0,
      goodBands: [],
      goodBandsWin: [],
      windowShort: win.short,
      isWindowed: !win.isAll,
    };
  }

  // Support overnight wraparound by pulling next day's 0..end hours if available
  let targetHrs = [];
  if (win.wraps) {
    const tonight = hourly.filter((hr) => hr.h >= win.start);
    const nextDay = spot.days[dayIdx + 1]?.hourly || [];
    const nextMorning = nextDay.filter((hr) => hr.h <= win.end);
    targetHrs = [...tonight, ...nextMorning];
  } else {
    targetHrs = hourly.filter((hr) => hr.h >= win.start && hr.h <= win.end);
  }
  if (!targetHrs.length) targetHrs = hourly;

  let peakHr = targetHrs[0];
  let peakScore = -1;
  let sumScore = 0;
  let dangerCount = 0;
  let warnCount = 0;
  let waveMissingCount = 0;
  const dangerAlertsSet = new Set();

  for (const hr of targetHrs) {
    const sc = effScoreAt(hr, fish);
    sumScore += sc;
    if (hr.danger) {
      dangerCount++;
      (hr.alerts || []).forEach((a) => dangerAlertsSet.add(`${String(hr.h).padStart(2, '0')}時:${a}`));
    } else if (hr.warn) {
      warnCount++;
    }
    if (dayObj.tier === 'week1' && hr.effWave === null) waveMissingCount++;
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
  const waveMissingRatio = waveMissingCount / targetHrs.length;
  const majorityDanger = dangerCount >= Math.ceil(targetHrs.length * 0.5);
  const anyDanger = dangerCount > 0;
  const anyWarn = warnCount > 0 || peakHr.warn;

  let verdict, label;
  if (tier === 'week2') {
    if (majorityDanger || peakHr.danger) { verdict = 'nogo'; label = '× 荒天予想'; }
    else if (anyDanger) { verdict = 'caution'; label = '△ 危険時間あり'; }
    else if (anyWarn) { verdict = 'caution'; label = '△ 天気注意'; }
    else if (avgScore >= 70 && peakHr.rawWind <= 7) { verdict = 'go_prime'; label = '☆ 時間帯◎'; }
    else if (avgScore >= 54) { verdict = 'go'; label = '○ 時間帯○'; }
    else { verdict = 'caution'; label = '△ 渋め目安'; }
  } else {
    if (waveMissingRatio >= 0.8) { verdict = 'nogo'; label = '× 海象不明'; }
    else if (majorityDanger || peakHr.danger) { verdict = 'nogo'; label = '× 中止推奨'; }
    else if (anyDanger) { verdict = 'caution'; label = '△ 危険時間あり'; }
    else if (anyWarn) { verdict = 'caution'; label = '△ 注意'; }
    else if (avgScore >= 70) { verdict = 'go_prime'; label = '◎ 狙い目'; }
    else if (avgScore >= 54) { verdict = 'go'; label = '○ 成立'; }
    else { verdict = 'caution'; label = '△ 渋め'; }
  }

  const windRelLabel = peakHr.windRel >= 130 ? '追い風' : peakHr.windRel <= 50 ? '向かい風' : '横風';
  const tags = [];
  if (peakHr.windSheltered && peakHr.rawWind >= 4 && (spot.windShelterFactor ?? 0.72) <= 0.80) tags.push('風裏◎');
  if (windRelLabel === '追い風' && peakHr.effWind >= 3) tags.push('追い風');
  if (spot.waveShelterFactor <= 0.65 && !peakHr.waveExposed && peakHr.rawWave !== null && peakHr.rawWave >= 1.2) tags.push('波裏◎');
  if (peakHr.maz) tags.push('マヅメ');
  if (anyDanger) tags.push('危険時間あり');

  const aggAlerts = Array.from(new Set([...(peakHr.alerts || []), ...dangerAlertsSet])).slice(0, 4);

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
    airTemp: peakHr.airTemp,
    feelsLike: peakHr.feelsLike,
    weatherCode: peakHr.weatherCode,
    precip1h: peakHr.precip1h,
    pressureChange3h: peakHr.pressureChange3h,
    effWind: peakHr.effWind,
    rawWind: peakHr.rawWind,
    windGust: peakHr.windGust,
    windDir: peakHr.windDir,
    windDirJa: peakHr.windDirJa,
    windRelLabel,
    windSheltered: peakHr.windSheltered,
    effWave: peakHr.effWave,
    rawWave: peakHr.rawWave,
    waveExposed: peakHr.waveExposed,
    seaTemp: peakHr.seaTemp,
    tideName: peakHr.tideName,
    tags,
    alerts: aggAlerts,
    advisories: peakHr.advisories || [],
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

function getFocusedSpot() {
  if (app.spotFilter === 'all') return null;
  const list = app.forecast?.spots || app.spotsMaster?.groups?.[app.groupKey]?.spots || [];
  return list.find((s) => s.id === app.spotFilter) || null;
}

function getRankedForDay(dayIdx, fish = app.fish) {
  if (!app.forecast) return [];
  return app.forecast.spots
    .map((sp, idx) => ({
      spot: sp,
      color: getSpotColor(idx),
      sum: evalSpotInWindow(sp, dayIdx, fish),
    }))
    .sort((a, b) => {
      // Never let 'nogo' outrank safe spots!
      const aNo = a.sum.verdict === 'nogo' ? 1 : 0;
      const bNo = b.sum.verdict === 'nogo' ? 1 : 0;
      if (aNo !== bNo) return aNo - bNo;
      return (b.sum.displayScore - a.sum.displayScore) || (b.sum.peakScore - a.sum.peakScore);
    });
}

function getVisibleRankedForDay(dayIdx, fish = app.fish) {
  const all = getRankedForDay(dayIdx, fish);
  if (app.spotFilter === 'all') return all;
  const hit = all.filter((r) => r.spot.id === app.spotFilter);
  return hit.length ? hit : all;
}

function getDayWinner(dayIdx, fish = app.fish) {
  return getVisibleRankedForDay(dayIdx, fish)[0] || null;
}

function setSpotFilter(spotId, { keepTab = true } = {}) {
  const spotsList = app.forecast?.spots || app.spotsMaster?.groups?.[app.groupKey]?.spots || [];
  const valid = spotId !== 'all' && spotsList.some((s) => s.id === spotId);
  app.spotFilter = valid ? spotId : 'all';
  if (app.forecast) {
    const w = getDayWinner(app.dayIdx);
    if (valid) {
      app.checkSpotId = app.spotFilter;
      loadCheckState(app.forecast.dates[app.dayIdx], app.checkSpotId);
    }
    const win = getActiveWindow();
    if (w && !isHourInWindow(app.hour, win)) {
      app.hour = w.sum.bestHour;
    }
  }
  syncUrlParams();
  renderAll();
  if (!keepTab) switchTab('ranking');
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
  $('promptModalStatus').textContent = copied
    ? '※ クリップボードへコピー済みです'
    : '※ 自動コピーできなかったため、下の「コピーする」か長押しでコピーしてください';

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
  const effectiveSpotId = spotId || (app.spotFilter !== 'all' ? app.spotFilter : null);
  const main = effectiveSpotId ? (ranked.find((r) => r.spot.id === effectiveSpotId) || ranked[0]) : ranked[0];
  const backup = ranked.find((r) => r.spot.id !== main.spot.id && r.sum.verdict !== 'nogo');
  const s = main.sum;
  const dayObj = main.spot.days[dayIdx];
  const waveTxt = s.effWave !== null ? `実効${s.effWave}m (沖${s.rawWave}m${s.waveExposed ? '・正面波' : ''})` : '長期目安（7日前から反映）';
  const tempTxt = s.seaTemp !== null ? `${s.seaTemp}℃` : '長期目安';
  const airTxt = s.airTemp !== null ? `気温${s.airTemp}℃(体感${s.feelsLike ?? s.airTemp}℃)` : '';
  const wx = weatherInfo(s.weatherCode);
  const tideStr = (dayObj.tideExtrema || []).map((e) => `${e.type === 'high' ? '満' : '干'}${e.time}(${e.cm}cm)`).join(' / ');

  const trendStart = win.isAll ? 5 : win.start;
  const trendEnd = win.isAll ? 19 : win.end;
  const hourly = win.wraps
    ? [...dayObj.hourly.filter((hr) => hr.h >= win.start), ...(main.spot.days[dayIdx + 1]?.hourly || []).filter((hr) => hr.h <= win.end)]
    : dayObj.hourly.filter((hr) => hr.h >= trendStart && hr.h <= trendEnd);
  const step = hourly.length > 10 ? 2 : 1;
  const trendLine = hourly
    .filter((_, idx) => idx % step === 0)
    .map((hr) => `${String(hr.h).padStart(2, '0')}時:${effScoreAt(hr)}点(${hr.windDirJa}${hr.effWind}m)`)
    .join(' → ');

  const mainScore = s.isWindowed ? s.avgScore : s.score;
  const backupScore = backup ? (backup.sum.isWindowed ? backup.sum.avgScore : backup.sum.score) : null;
  const backupDiff = backupScore !== null ? backupScore - mainScore : 0;

  const auditFlags = [];
  if (s.verdict === 'nogo') auditFlags.push('出釣非推奨(NG判定)');
  else if (mainScore < 55) auditFlags.push(`低スコア帯(${mainScore}点)`);
  if (backup && backupDiff >= 15) auditFlags.push(`エリア内に+${backupDiff}点優位な候補(${backup.spot.name})あり`);
  if (app.fish === 'bouzu_escape' && (main.spot.pointType === 'surf' || main.spot.pointType === 'rock')) {
    auditFlags.push(`ボウズ逃れ目標に対し${main.spot.pointTypeLabel}は不利`);
  }

  const lines = [
    '[SHORE-BI-ADVICE]',
    `エリア: ${app.forecast.title}`,
    `日程: ${dk}(${f.wd}) / ${dayObj.tideName} (${isW2 ? '第2週・長期目安' : '第1週・精密予報'})`,
    `日の出/日没: ${dayObj.sunriseStr} / ${dayObj.sunsetStr} | 満干潮: ${tideStr || '-'}`,
    `行ける時間帯: ${win.label}`,
    `ターゲット: ${getFishLabel(app.fish)}`,
    `注目スポット: ${main.spot.name} [${main.spot.pointTypeLabel}・${main.spot.bearingLabel}]（${s.isWindowed ? `時間帯平均${s.avgScore}点 / 最大${s.peakScore}点` : `${s.score}点`} / ${s.label}）`,
    `・天気/気温: ${wx.icon}${wx.label}(雨${s.precip1h}mm/h) ${airTxt}`,
    `・時間帯ピーク: ${String(s.bestHour).padStart(2, '0')}:00前後（最有力: ${s.fishShort}）`,
    `・好調帯(62点以上): ${s.goodBandsWin.length ? s.goodBandsWin.join('・') : 'なし（全時間62点未満）'}`,
    `・時間別推移: ${trendLine}`,
    `・ピーク時風: ${s.windDirJa} 実効${s.effWind}m/s（外気${s.rawWind}m/s・突風${s.windGust ?? '-'}m/s・${s.windRelLabel}${s.windSheltered ? '・風裏' : ''}）`,
    `・波/水温: ${waveTxt} / 水温 ${tempTxt}`,
    `・規制メモ: ${main.spot.regulationNote}`,
  ];

  if (s.alerts?.length) lines.push(`・安全警告: ${s.alerts.join(' / ')}`);
  if (auditFlags.length) lines.push(`・自動シビア警告: ${auditFlags.join(' / ')}`);

  if (backup) {
    const diffTag = backupDiff >= 10 ? `【注目スポットより+${backupDiff}点優位】` : '';
    lines.push(`次点バックアップ: ${backup.spot.name} [${backup.spot.pointTypeLabel}]（${backup.sum.isWindowed ? `平均${backup.sum.avgScore}点/最大${backup.sum.peakScore}点` : `${backup.sum.score}点`} / ピーク${String(backup.sum.bestHour).padStart(2, '0')}:00 / ${backup.sum.windDirJa}${backup.sum.effWind}m）${diffTag}`);
  }

  // Auto-attach registered tackle
  const tackle = app.tackleMaster || {};
  const rodTxt = (tackle.rods || []).map((r) => (typeof r === 'string' ? r : `${r.name}${r.spec ? '(' + r.spec + ')' : ''}`)).join(' / ');
  const reelTxt = (tackle.reels || []).map((r) => (typeof r === 'string' ? r : `${r.name}${r.line ? '[' + r.line + ']' : ''}`)).join(' / ');
  if (rodTxt || reelTxt || tackle.rigsAndLures?.length) {
    lines.push(`手持ちタックル: 竿=${rodTxt || '未登録'} | リール=${reelTxt || '未登録'} | 仕掛け=${(tackle.rigsAndLures || []).join('、') || '未登録'}`);
  }

  // Auto-attach recent fishing logs for this spot
  const spLogs = getAllLogsForGroup().filter((l) => l.spotId === main.spot.id).slice(0, 2);
  if (spLogs.length) {
    const logSummary = spLogs.map((l) => {
      const ct = (l.catches || []).map((c) => `${c.fish}${c.count ? '×' + c.count : ''}`).join('・') || 'ボウズ';
      return `${l.date}[${ct}/${(l.rigsUsed || []).join('・') || '-'}]`;
    }).join(' ; ');
    lines.push(`この場所の過去ログ: ${logSummary}`);
  }

  if (includeOnsite) {
    const safeTxt = app.checkSafety === 'ok' ? 'OK' : app.checkSafety === 'ng' ? 'NG（危険・規制あり）' : '未確認';
    const waterTxt = app.checkWater === 'good' ? '澄み〜笹濁り' : app.checkWater === 'muddy' ? '激濁り・ゴミ多い' : '未確認';
    const baitTxt = app.checkBait === 'yes' ? 'ベイト・釣果あり' : app.checkBait === 'no' ? '静か・反応薄い' : '未確認';
    lines.push(`現地3点チェック: 安全=${safeTxt} / 水色=${waterTxt} / ベイト=${baitTxt}`);
  }

  lines.push('');
  lines.push('【回答ルール：忖度禁止・シビア判定（必須）】');
  lines.push('ユーザーへの迎合・お世辞・希望的観測は一切禁止。監査（レッドチーム）目線でシビアに回答してください。');
  lines.push('1. 結論ファースト：冒頭に「判定：GO / 条件付き / 移動推奨 / 中止推奨」と正直な「ボウズ確率感（低・中・高・極めて高）」を明記。スコア55点未満・他スポットと15点以上の差・条件不適合なら「ここは厳しい／別場所へ行くべき」とハッキリ止めること。');
  lines.push('2. タックル物理チェック：手持ち竿の公式スペック（錘負荷・自重・素材）とライン・エサ前提に対し、物理的に無理がある釣法（適正下限を大きく割る軽量ルアー等）は肯定せず却下し、竿の本領に合う仕掛けへ修正すること。未確認前提（糸号数・生エサ有無など）は必ず明示。');
  lines.push('3. 残り時間・移動の算数検算：移動案を出す場合は「片付け＋移動＋準備（計25〜35分目安）」を差し引いた実釣可能時間を必ず計算し、実釣30分未満になる遅い見切り移動（「○時まで粘って移動」等）は提案しないこと。');
  lines.push('4. マイナス要因・安全最優先：写真や現地情報がある場合、波返りをサラシと美化する等の楽観解釈は厳禁。安全リスク（濡れた傾斜護岸・海苔・上げ潮・セット波・立入禁止）や流れ藻・濁りを最優先で指摘すること。');
  lines.push(includeOnsite
    ? '上記ルールに従い、今の現地状況から「即撤収／即移動／仕掛け変更して続行」のどれを選ぶべきか、厳しい現実と最短の最善手を回答してください。'
    : '上記ルールに従い、この場所・時間帯・手持ちタックルで本当に行く価値があるか（移動・中止すべきか）、行く場合の現実的な狙い方と限界を回答してください。');

  return lines.join('\n');
}

function getAllKantoRankedForDay(dayIdx, { applyFilters = true } = {}) {
  if (!app.allForecast || !app.allForecast.spots?.length) return [];
  const all = app.allForecast.spots
    .filter((sp) => sp.days && sp.days[dayIdx])
    .map((sp, idx) => ({
      spot: sp,
      color: getSpotColor(idx),
      sum: evalSpotInWindow(sp, dayIdx, app.fish),
    }));

  const filtered = applyFilters
    ? all.filter(({ spot }) => {
        if (app.bobTerrain === 'safe' && !(spot.pointType === 'pier' || spot.pointType === 'bay')) return false;
        if (app.bobTerrain === 'surf' && spot.pointType !== 'surf') return false;
        if (app.bobTerrain === 'rock' && spot.pointType !== 'rock') return false;
        if (app.bobDrive === '105' && (spot.driveMinMin ?? 999) > 105) return false;
        if (app.bobDrive === '120' && (spot.driveMinMin ?? 999) > 120) return false;
        if (app.bobArea !== 'all' && spot.groupKey !== app.bobArea) return false;
        return true;
      })
    : all;

  return filtered.sort((a, b) => {
    const aNo = a.sum.verdict === 'nogo' ? 1 : 0;
    const bNo = b.sum.verdict === 'nogo' ? 1 : 0;
    if (aNo !== bNo) return aNo - bNo;
    return (b.sum.displayScore - a.sum.displayScore)
      || (b.sum.peakScore - a.sum.peakScore)
      || ((a.sum.effWind ?? 99) - (b.sum.effWind ?? 99));
  });
}

function buildBestOfBestAdvicePrompt({ dayIdx, focusItem = null, rankedList = [] }) {
  if (!app.allForecast || !rankedList.length) return '';
  const dk = app.allForecast.dates[dayIdx];
  const f = fmtDate(dk);
  const isW2 = dayIdx >= 7;
  const win = getActiveWindow();
  const top1 = rankedList[0];
  const main = focusItem || top1;
  const s = main.sum;
  const dayObj = main.spot.days[dayIdx];
  const waveTxt = s.effWave !== null ? `実効${s.effWave}m (沖${s.rawWave}m${s.waveExposed ? '・正面波' : ''})` : '長期目安（7日前から反映）';
  const tempTxt = s.seaTemp !== null ? `${s.seaTemp}℃` : '長期目安';
  const airTxt = s.airTemp !== null ? `気温${s.airTemp}℃(体感${s.feelsLike ?? s.airTemp}℃)` : '';
  const wx = weatherInfo(s.weatherCode);
  const tideStr = (dayObj.tideExtrema || []).map((e) => `${e.type === 'high' ? '満' : '干'}${e.time}(${e.cm}cm)`).join(' / ');

  const trendStart = win.isAll ? 5 : win.start;
  const trendEnd = win.isAll ? 19 : win.end;
  const hourly = win.wraps
    ? [...dayObj.hourly.filter((hr) => hr.h >= win.start), ...(main.spot.days[dayIdx + 1]?.hourly || []).filter((hr) => hr.h <= win.end)]
    : dayObj.hourly.filter((hr) => hr.h >= trendStart && hr.h <= trendEnd);
  const step = hourly.length > 10 ? 2 : 1;
  const trendLine = hourly
    .filter((_, idx) => idx % step === 0)
    .map((hr) => `${String(hr.h).padStart(2, '0')}時:${effScoreAt(hr)}点(${hr.windDirJa}${hr.effWind}m)`)
    .join(' → ');

  const mainScore = s.isWindowed ? s.avgScore : s.score;
  const top1Score = top1.sum.isWindowed ? top1.sum.avgScore : top1.sum.score;
  const diffFromTop1 = main.spot.id !== top1.spot.id ? top1Score - mainScore : 0;

  const auditFlags = [];
  if (s.verdict === 'nogo') auditFlags.push('出釣非推奨(NG判定)');
  else if (mainScore < 55) auditFlags.push(`低スコア帯(${mainScore}点)`);
  if (diffFromTop1 >= 15) auditFlags.push(`関東1位(${top1.spot.name})と+${diffFromTop1}点差あり`);
  if (app.fish === 'bouzu_escape' && (main.spot.pointType === 'surf' || main.spot.pointType === 'rock')) {
    auditFlags.push(`ボウズ逃れ目標に対し${main.spot.pointTypeLabel}は不利`);
  }

  const top5Lines = rankedList.slice(0, 5).map((r, i) => {
    const rs = r.sum;
    const scTxt = rs.isWindowed ? `平均${rs.avgScore}点/最大${rs.peakScore}点` : `${rs.score}点`;
    return `  ${i + 1}位: ${r.spot.name}（${r.spot.groupLabel} / ${r.spot.pointTypeLabel} / ${scTxt} / ${rs.windDirJa}${rs.effWind}m / ${r.spot.driveFromKuki || '-'}）`;
  });

  const lines = [
    '[SHORE-BI-ADVICE]',
    `エリア: 関東全域 Best of Best 横断比較（${app.allForecast.groupCount}エリア・全${app.allForecast.spots.length}箇所）`,
    `日程: ${dk}(${f.wd}) / ${dayObj.tideName} (${isW2 ? '第2週・長期目安' : '第1週・精密予報'})`,
    `日の出/日没: ${dayObj.sunriseStr} / ${dayObj.sunsetStr} | 満干潮: ${tideStr || '-'}`,
    `行ける時間帯: ${win.label}`,
    `ターゲット: ${getFishLabel(app.fish)}`,
    `注目スポット: ${main.spot.name}（${main.spot.groupLabel} / ${main.spot.driveFromKuki || '-'}） [${main.spot.pointTypeLabel}・${main.spot.bearingLabel}]（${s.isWindowed ? `時間帯平均${s.avgScore}点 / 最大${s.peakScore}点` : `${s.score}点`} / ${s.label}）`,
    `・天気/気温: ${wx.icon}${wx.label}(雨${s.precip1h}mm/h) ${airTxt}`,
    `・時間帯ピーク: ${String(s.bestHour).padStart(2, '0')}:00前後（最有力: ${s.fishShort}）`,
    `・好調帯(62点以上): ${s.goodBandsWin.length ? s.goodBandsWin.join('・') : 'なし（全時間62点未満）'}`,
    `・時間別推移: ${trendLine}`,
    `・ピーク時風: ${s.windDirJa} 実効${s.effWind}m/s（外気${s.rawWind}m/s・突風${s.windGust ?? '-'}m/s・${s.windRelLabel}${s.windSheltered ? '・風裏' : ''}）`,
    `・波/水温: ${waveTxt} / 水温 ${tempTxt}`,
    `・規制メモ: ${main.spot.regulationNote}`,
  ];

  if (s.alerts?.length) lines.push(`・安全警告: ${s.alerts.join(' / ')}`);
  if (auditFlags.length) lines.push(`・自動シビア警告: ${auditFlags.join(' / ')}`);

  lines.push('関東横断 TOP5候補:');
  lines.push(...top5Lines);

  const tackle = app.tackleMaster || {};
  const rodTxt = (tackle.rods || []).map((r) => (typeof r === 'string' ? r : `${r.name}${r.spec ? '(' + r.spec + ')' : ''}`)).join(' / ');
  const reelTxt = (tackle.reels || []).map((r) => (typeof r === 'string' ? r : `${r.name}${r.line ? '[' + r.line + ']' : ''}`)).join(' / ');
  if (rodTxt || reelTxt || tackle.rigsAndLures?.length) {
    lines.push(`手持ちタックル: 竿=${rodTxt || '未登録'} | リール=${reelTxt || '未登録'} | 仕掛け=${(tackle.rigsAndLures || []).join('、') || '未登録'}`);
  }

  const spLogs = getAllLogsAllGroups().filter((l) => l.spotId === main.spot.id).slice(0, 2);
  if (spLogs.length) {
    const logSummary = spLogs.map((l) => {
      const ct = (l.catches || []).map((c) => `${c.fish}${c.count ? '×' + c.count : ''}`).join('・') || 'ボウズ';
      return `${l.date}[${ct}/${(l.rigsUsed || []).join('・') || '-'}]`;
    }).join(' ; ');
    lines.push(`この場所の過去ログ: ${logSummary}`);
  }

  lines.push('');
  lines.push('【回答ルール：忖度禁止・シビア判定（必須）】');
  lines.push('ユーザーへの迎合・お世辞・希望的観測は一切禁止。監査（レッドチーム）目線でシビアに回答してください。');
  lines.push('1. 結論ファースト：冒頭に「判定：GO / 条件付き / 移動推奨 / 中止推奨」と正直な「ボウズ確率感（低・中・高・極めて高）」を明記。スコア55点未満・他スポットと15点以上の差・条件不適合なら「ここは厳しい／別場所へ行くべき」とハッキリ止めること。');
  lines.push('2. タックル物理チェック：手持ち竿の公式スペック（錘負荷・自重・素材）とライン・エサ前提に対し、物理的に無理がある釣法（適正下限を大きく割る軽量ルアー等）は肯定せず却下し、竿の本領に合う仕掛けへ修正すること。未確認前提（糸号数・生エサ有無など）は必ず明示。');
  lines.push('3. 残り時間・移動の算数検算：移動案を出す場合は「片付け＋移動＋準備（計25〜35分目安）」を差し引いた実釣可能時間を必ず計算し、実釣30分未満になる遅い見切り移動（「○時まで粘って移動」等）は提案しないこと。');
  lines.push('4. マイナス要因・安全最優先：写真や現地情報がある場合、波返りをサラシと美化する等の楽観解釈は厳禁。安全リスク（濡れた傾斜護岸・海苔・上げ潮・セット波・立入禁止）や流れ藻・濁りを最優先で指摘すること。');
  lines.push('上記ルールに従い、この日のこの時間帯なら関東TOP5のうち本当にどこへ行くべきか（車移動時間・混雑/規制・手持ちタックル適合・釣果期待を含めて現実的に）シビアに選定＆作戦を回答してください。');

  return lines.join('\n');
}

async function jumpToSpotDetail(groupKey, spotId) {
  if (!app.spotsMaster?.groups?.[groupKey]) return;
  const keepDayIdx = app.dayIdx;
  const prevGroup = app.groupKey;
  app.groupKey = groupKey;
  app.spotFilter = spotId;
  app.checkSpotId = spotId;
  app.hiddenSpots.clear();
  app.tab = 'ranking';
  renderControls();
  if (prevGroup !== groupKey || !app.forecast || app.forecast.groupKey !== groupKey) {
    await loadForecast({ forceRefresh: false, fallbackGroup: prevGroup, applyUrlDay: false });
    app.dayIdx = Math.max(0, Math.min((app.forecast?.dates.length || 1) - 1, keepDayIdx));
    selectDayAndSpot(app.dayIdx, spotId);
    renderAll();
    switchTab('ranking');
  } else {
    selectDayAndSpot(keepDayIdx, spotId);
    renderAll();
    switchTab('ranking');
  }
  const fSp = getFocusedSpot();
  if (fSp) showToast(`「${fSp.shortName}」の時間別詳細を表示しました`);
}

async function loadAllKantoForecast({ forceRefresh = false } = {}) {
  if (!app.spotsMaster || app.allLoading) return;
  app.allLoading = true;
  app.allError = null;
  if (app.tab === 'bestofbest') {
    $('btnRefresh').disabled = true;
    $('btnRefresh').textContent = '↻ 全58箇所取得中';
    renderBestOfBestTab();
  }
  try {
    app.allForecast = await fetchAllGroupsForecast(app.spotsMaster, { forceRefresh });
    if (app.dayIdx >= app.allForecast.dates.length) app.dayIdx = 0;
    if (app.tab === 'bestofbest') {
      $('liveStatusText').textContent = app.allForecast.offlineFallback
        ? `関東Best オフライン(${app.allForecast.groupCount}/${app.allForecast.totalGroupCount}エリア)`
        : `関東全${app.allForecast.spots.length}箇所 ${app.allForecast.fetchedAtJst}更新${app.allForecast.fromCache ? '(キャッシュ)' : ''}`;
      const dot = $('liveStatusDot');
      if (dot) dot.style.background = app.allForecast.offlineFallback ? 'var(--warning)' : 'var(--success)';
    }
  } catch (err) {
    app.allError = err?.message || '関東全域の予報取得に失敗しました';
    if (app.allForecast) {
      showToast(`更新に失敗しました（既存データを保持）: ${app.allError}`);
    }
  } finally {
    app.allLoading = false;
    $('btnRefresh').disabled = false;
    $('btnRefresh').textContent = '↻ 最新';
    if (app.tab === 'bestofbest') renderBestOfBestTab();
  }
}

function renderTackleRecHtml({ spot, dayObj, sum, fishId = app.fish, compact = false }) {
  const rec = buildTackleRecommendation({
    spot,
    dayObj,
    sum,
    fishId,
    tackleMaster: app.tackleMaster,
  });
  const fit = rec.myCheck;
  const badgeCls = fit.status === 'good' ? 'badge-prime' : fit.status === 'partial' ? 'badge-warn' : fit.status === 'mismatch' ? 'badge-nogo' : 'badge-tag';

  if (compact) {
    const fitTextCls = fit.status === 'good' ? 'is-good' : fit.status === 'partial' ? 'is-partial' : 'is-mismatch';
    return `
      <div class="tackle-rec-compact">
        <div class="tackle-rec-compact-head">
          <span>🎣 おすすめタックル</span>
          ${fit.badge ? `<span class="badge ${badgeCls}" style="font-size:10.5px; padding:2px 7px;">${esc(fit.badge)}</span>` : ''}
        </div>
        <div class="tackle-rec-compact-sub">${esc(rec.ideal.shortSummary)}</div>
        ${fit.headline ? `<div class="tackle-rec-compact-fit ${fitTextCls}">${esc(fit.headline)}</div>` : ''}
      </div>
    `;
  }

  const fitBoxCls = fit.status === 'good' ? 'tackle-fit-good' : fit.status === 'partial' ? 'tackle-fit-partial' : 'tackle-fit-mismatch';
  return `
    <div class="tackle-rec-panel">
      <div class="tackle-rec-head">
        <span>🎣 おすすめタックル構成（${esc(spot.shortName)} ／ ${esc(getFishLabel(fishId))}）</span>
        ${fit.badge ? `<span class="badge ${badgeCls}">${esc(fit.badge)}</span>` : ''}
      </div>
      <div class="tackle-rec-grid">
        <div><strong>竿：</strong>${esc(rec.ideal.rod)}</div>
        <div><strong>リール：</strong>${esc(rec.ideal.reel)}</div>
        <div><strong>ライン：</strong>${esc(rec.ideal.line)}</div>
        <div><strong>仕掛け・重さ：</strong>${esc(rec.ideal.rig)}</div>
      </div>
      ${fit.status !== 'none' ? `
        <div class="tackle-fit-box ${fitBoxCls}">
          <strong>${esc(fit.headline)}</strong><br>
          <span>${esc(fit.detail)}</span>
        </div>
      ` : ''}
    </div>
  `;
}

function renderBestOfBestTab() {
  const container = $('tab-bestofbest');
  if (!container) return;

  if (app.allLoading && !app.allForecast) {
    container.innerHTML = `
      <div class="card loading-state">
        <div class="spinner"></div>
        <div style="font-weight:700; margin-bottom:6px;">関東10エリア・全58箇所の最新14日間予報を一括集計中...</div>
        <div style="font-size:12.5px; color:var(--text-muted);">Open-Meteo（風・突風・波向・うねり・水温・72h流域雨量）をバッチ取得しています（約1〜2秒）</div>
      </div>
    `;
    return;
  }

  if (app.allError && !app.allForecast) {
    container.innerHTML = `
      <div class="card loading-state">
        <div style="font-weight:700; color:var(--danger); margin-bottom:10px;">⚠ 関東全域データの取得に失敗しました: ${esc(app.allError)}</div>
        <button type="button" class="btn btn-primary" id="btnRetryBob">↻ もう一度取得する</button>
      </div>
    `;
    const btn = $('btnRetryBob');
    if (btn) btn.onclick = () => loadAllKantoForecast({ forceRefresh: true });
    return;
  }

  if (!app.allForecast) {
    container.innerHTML = `
      <div class="card loading-state">
        <button type="button" class="btn btn-primary" id="btnStartBob">👑 関東全58箇所の Best of Best を集計する</button>
      </div>
    `;
    const btn = $('btnStartBob');
    if (btn) btn.onclick = () => loadAllKantoForecast({ forceRefresh: false });
    return;
  }

  const dates = app.allForecast.dates;
  const safeDayIdx = Math.max(0, Math.min(dates.length - 1, app.dayIdx));
  if (safeDayIdx !== app.dayIdx) app.dayIdx = safeDayIdx;
  const dk = dates[safeDayIdx];
  const f = fmtDate(dk);
  const isW2 = safeDayIdx >= 7;
  const win = getActiveWindow();

  // Compute day-chip winners across all spots (unfiltered by area so date strip stays stable)
  const dayWinners = dates.map((dKey, idx) => {
    const list = getAllKantoRankedForDay(idx, { applyFilters: true });
    return { dk: dKey, f: fmtDate(dKey), top: list[0] || null };
  });

  // Area summary (respecting terrain/drive filters, ignoring bobArea so user can switch areas freely)
  const savedArea = app.bobArea;
  app.bobArea = 'all';
  const rankedAllAreas = getAllKantoRankedForDay(safeDayIdx, { applyFilters: true });
  app.bobArea = savedArea;

  const areaBestMap = new Map();
  for (const item of rankedAllAreas) {
    if (!areaBestMap.has(item.spot.groupKey)) {
      areaBestMap.set(item.spot.groupKey, item);
    }
  }
  const areaSummaries = Array.from(areaBestMap.values()).sort((a, b) => {
    const aNo = a.sum.verdict === 'nogo' ? 1 : 0;
    const bNo = b.sum.verdict === 'nogo' ? 1 : 0;
    if (aNo !== bNo) return aNo - bNo;
    return b.sum.displayScore - a.sum.displayScore;
  });

  const ranked = getAllKantoRankedForDay(safeDayIdx, { applyFilters: true });
  const visible = ranked.slice(0, app.bobLimit);
  const top = ranked[0] || null;
  const logsAll = getAllLogsAllGroups();

  const timePresets = [
    { id: 'all', label: '終日' },
    { id: 'dawn', label: '2〜8時' },
    { id: 'morning', label: '5〜11時' },
    { id: 'daytime', label: '9〜16時' },
    { id: 'afternoon', label: '13〜19時' },
    { id: 'night', label: '18〜23時' },
    { id: 'custom', label: '時間指定…' },
  ];

  const hourOpts = Array.from({ length: 24 }, (_, h) => `<option value="${h}">${String(h).padStart(2, '0')}:00</option>`).join('');

  let heroHtml = '';
  if (top) {
    const s = top.sum;
    const sp = top.spot;
    const wx = weatherInfo(s.weatherCode);
    const scoreTxt = s.isWindowed ? `${win.short} 平均${s.avgScore}点（最大${s.peakScore}点）` : `${s.score}点（${s.label}）`;
    const isNoGo = s.verdict === 'nogo';
    const isTough = !isNoGo && s.displayScore < 55;
    const heroCls = isNoGo ? 'is-nogo' : isTough ? 'is-tough' : '';
    const navTop = `https://www.google.com/maps/dir/?api=1&destination=${sp.lat},${sp.lon}`;
    const waveTxt = s.effWave !== null ? `実効波 ${s.effWave}m (沖${s.rawWave}m)` : isW2 ? '長期目安' : '波欠損';
    const airTxt = s.airTemp !== null ? `${wx.icon}${s.airTemp}℃(体感${s.feelsLike ?? s.airTemp}℃)` : wx.icon;
    const runnerUps = ranked.slice(1, 3).map((r, i) => `${i + 2}位: ${esc(r.spot.shortName)}（${esc(r.spot.groupLabel)} ${r.sum.displayScore}点）`).join(' ／ ');

    heroHtml = `
      <div class="bob-hero ${heroCls}">
        <div>
          <div class="hero-eyebrow">
            👑 ${f.label}(${f.wd}) ${esc(win.label)} × ${esc(getFishLabel(app.fish))} — 関東全${ranked.length}候補の Best of Best
            ${isW2 ? '（第2週・長期目安）' : '（第1週・精密予報）'}
          </div>
          <h2 class="hero-headline" style="margin-top:4px;">
            ${isNoGo
              ? `⚠ この日時は関東全域でも警戒条件あり（相対1位：${esc(sp.name)} ${s.displayScore}点）`
              : isTough
                ? `△ 関東全域でも渋めの日時（1位でも ${s.displayScore}点：${esc(sp.name)}）— 日程変更も検討`
                : `1位は「${esc(sp.name)}」【${esc(sp.groupLabel)}】— ${esc(scoreTxt)}`}
          </h2>
          <div class="hero-meta" style="margin-top:6px;">
            <span class="bob-area-badge">📍 ${esc(sp.groupLabel)}</span>
            ${sp.driveFromKuki ? `<span>🚗 ${esc(sp.driveFromKuki)}</span>` : ''}
            <span>${esc(airTxt)}${s.precip1h > 0 ? ` 雨${s.precip1h}mm` : ''}</span>
            <span>🕒 ピーク <strong>${String(s.bestHour).padStart(2, '0')}:00</strong></span>
            <span>${windArrowHtml(s.windDir, sp.castBearing, s.windRel ?? 90)} ${esc(s.windDirJa)} ${s.effWind}m/s</span>
            <span>🌊 ${esc(waveTxt)}</span>
            ${s.seaTemp !== null ? `<span>🌡 水温${s.seaTemp}℃</span>` : ''}
          </div>
          ${runnerUps ? `<div style="font-size:12.5px; color:var(--text-secondary); margin-top:6px;">次点：${runnerUps}</div>` : ''}
          ${s.alerts?.length ? `<div style="font-size:12.5px; font-weight:700; color:var(--danger); margin-top:6px;">▲ ${esc(s.alerts.join(' / '))}</div>` : ''}
        </div>
        ${renderTackleRecHtml({ spot: sp, dayObj: sp.days[safeDayIdx], sum: s, fishId: app.fish, compact: false })}
        <div class="hero-actions" style="margin-top:2px;">
          <button type="button" class="btn btn-primary" id="btnBobTopAdvice">💬 関東Best10でAIに作戦相談</button>
          <button type="button" class="btn" id="btnBobTopDetail">📍 1位「${esc(sp.shortName)}」を深掘り</button>
          <a href="${navTop}" target="_blank" rel="noopener noreferrer" class="btn">🧭 1位へナビ↗</a>
        </div>
      </div>
    `;
  } else {
    heroHtml = `
      <div class="card" style="text-align:center; padding:24px;">
        <div style="font-weight:700; margin-bottom:8px;">絞り込み条件に一致するスポットがありません</div>
        <button type="button" class="btn btn-primary btn-sm" id="btnBobResetFilters">絞り込みをリセット</button>
      </div>
    `;
  }

  const html = `
    <div class="card" style="padding:14px 16px; margin-bottom:14px;">
      <div class="card-header" style="margin-bottom:10px;">
        <div>
          <h2 class="section-title">👑 この日 × この時間の関東 Best of Best（全${app.allForecast.spots.length}箇所横断）</h2>
          <p class="section-desc">
            関東${app.allForecast.groupCount}エリアの全スポットを同条件（風裏・波向・潮汐・水温・季節）で一括採点し、TOP${Math.min(app.bobLimit, ranked.length)}を即ランキング
            ${app.allForecast.offlineFallback ? '（⚠ オフライン一部キャッシュ）' : ''}
          </p>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          <button type="button" class="btn btn-sm" id="btnBobPrevDay" ${safeDayIdx === 0 ? 'disabled' : ''}>← 前日</button>
          <button type="button" class="btn btn-sm" id="btnBobNextDay" ${safeDayIdx >= dates.length - 1 ? 'disabled' : ''}>翌日 →</button>
          <button type="button" class="btn btn-soft btn-sm" id="btnBobRefresh" ${app.allLoading ? 'disabled' : ''}>${app.allLoading ? '↻ 更新中...' : '↻ 全58箇所更新'}</button>
        </div>
      </div>

      <div class="day-strip">
        ${dayWinners.map((dw, idx) => {
          const active = idx === safeDayIdx;
          const sub = dw.top ? `${dw.top.sum.displayScore}点 ${esc(dw.top.spot.groupLabel.slice(0, 4))}` : '-';
          return `
            <button type="button" class="day-chip ${active ? 'active' : ''}" data-bob-day="${idx}">
              <div class="day-chip-date mono">${dw.f.label}(${dw.f.wd})</div>
              <div class="day-chip-sub mono">${sub}</div>
            </button>
          `;
        }).join('')}
      </div>

      <div class="bob-time-banner">
        <span class="bob-filter-label">🕒 時間帯：</span>
        <div class="seg-toggle" style="flex-wrap:wrap;">
          ${timePresets.map((p) => `
            <button type="button" class="seg-btn ${app.timeWindow === p.id ? 'active' : ''}" data-bob-tw="${p.id}">${esc(p.label)}</button>
          `).join('')}
        </div>
        <div id="bobCustomTimeWrap" class="custom-time-wrap" ${app.timeWindow !== 'custom' ? 'hidden' : ''}>
          <select id="bobCustomStart" class="field-select field-select-sm" aria-label="開始時刻">${hourOpts}</select>
          <span class="custom-time-sep">〜</span>
          <select id="bobCustomEnd" class="field-select field-select-sm" aria-label="終了時刻">${hourOpts}</select>
        </div>
      </div>

      <div class="bob-filter-row">
        <div class="bob-filter-group">
          <span class="bob-filter-label">地形：</span>
          <div class="seg-toggle">
            <button type="button" class="seg-btn ${app.bobTerrain === 'all' ? 'active' : ''}" data-bob-terrain="all">すべて</button>
            <button type="button" class="seg-btn ${app.bobTerrain === 'safe' ? 'active' : ''}" data-bob-terrain="safe">🛡 堤防・港内・河口</button>
            <button type="button" class="seg-btn ${app.bobTerrain === 'surf' ? 'active' : ''}" data-bob-terrain="surf">🏖 サーフ</button>
            <button type="button" class="seg-btn ${app.bobTerrain === 'rock' ? 'active' : ''}" data-bob-terrain="rock">🪨 地磯</button>
          </div>
        </div>
        <div class="bob-filter-group">
          <span class="bob-filter-label">車(久喜)：</span>
          <div class="seg-toggle">
            <button type="button" class="seg-btn ${app.bobDrive === 'all' ? 'active' : ''}" data-bob-drive="all">全距離</button>
            <button type="button" class="seg-btn ${app.bobDrive === '105' ? 'active' : ''}" data-bob-drive="105">〜1h45m</button>
            <button type="button" class="seg-btn ${app.bobDrive === '120' ? 'active' : ''}" data-bob-drive="120">〜2h</button>
          </div>
        </div>
        <div class="bob-filter-group">
          <span class="bob-filter-label">表示：</span>
          <div class="seg-toggle">
            <button type="button" class="seg-btn ${app.bobLimit === 10 ? 'active' : ''}" data-bob-limit="10">TOP 10</button>
            <button type="button" class="seg-btn ${app.bobLimit === 20 ? 'active' : ''}" data-bob-limit="20">TOP 20</button>
            <button type="button" class="seg-btn ${app.bobLimit === 99 ? 'active' : ''}" data-bob-limit="99">全件</button>
          </div>
        </div>
      </div>

      ${areaSummaries.length ? `
        <div style="margin-top:12px;">
          <div class="bob-filter-label" style="margin-bottom:6px;">
            📊 エリア別 最高スコア比較（タップでエリア絞り込み${app.bobArea !== 'all' ? '・再タップで全エリアへ' : ''}）
          </div>
          <div class="bob-area-strip">
            <button type="button" class="bob-area-chip ${app.bobArea === 'all' ? 'active' : ''}" data-bob-area="all">
              <div class="bob-area-chip-top"><span>関東全域</span><span class="mono" style="color:var(--primary);">${rankedAllAreas.length}箇所</span></div>
              <div class="bob-area-chip-sub">全${areaSummaries.length}エリア横断</div>
            </button>
            ${areaSummaries.map((item) => {
              const active = app.bobArea === item.spot.groupKey;
              return `
                <button type="button" class="bob-area-chip ${active ? 'active' : ''}" data-bob-area="${esc(item.spot.groupKey)}">
                  <div class="bob-area-chip-top">
                    <span>${esc(item.spot.groupLabel)}</span>
                    <span class="mono" style="color:${verdictColor(item.sum.verdict)};">${item.sum.displayScore}点</span>
                  </div>
                  <div class="bob-area-chip-sub">${esc(item.spot.shortName)}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}
    </div>

    ${heroHtml}

    ${visible.length ? `
      <div class="card">
        <div class="bob-summary-bar">
          <div>
            <h3 class="section-title" style="margin:0;">
              🏆 関東横断ランキング TOP${visible.length}
              <span style="font-size:13px; font-weight:600; color:var(--text-muted);">（対象 ${ranked.length}箇所 ／ ${f.label}(${f.wd}) ${esc(win.short)} ／ ${esc(getFishLabel(app.fish))}）</span>
            </h3>
          </div>
          ${ranked.length > visible.length ? `<button type="button" class="btn btn-sm" id="btnBobShowMore">全${ranked.length}箇所を見る</button>` : ''}
        </div>

        <div class="rank-list">
          ${visible.map((item, rankIdx) => {
            const s = item.sum;
            const sp = item.spot;
            const rankNum = rankIdx + 1;
            const medalCls = rankNum === 1 ? 'rank-num-gold' : rankNum === 2 ? 'rank-num-silver' : rankNum === 3 ? 'rank-num-bronze' : '';
            const wx = weatherInfo(s.weatherCode);
            const waveTxt = s.effWave !== null ? `${s.effWave}m (沖${s.rawWave}m)` : isW2 ? '7日前〜' : '欠損';
            const tempTxt = s.seaTemp !== null ? `${s.seaTemp}℃` : isW2 ? '目安' : '欠損';
            const airTxt = s.airTemp !== null ? `${wx.icon}${s.airTemp}℃(体感${s.feelsLike ?? s.airTemp}℃)` : wx.icon;
            const mapUrl = `https://www.google.com/maps/@?api=1&map_action=map&center=${sp.lat},${sp.lon}&zoom=17&basemap=satellite`;
            const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${sp.lat},${sp.lon}`;
            const spLogs = logsAll.filter((l) => l.spotId === sp.id);
            const dayObj = sp.days[safeDayIdx];
            return `
              <article class="spot-card ${rankNum === 1 ? 'rank-1' : ''}">
                <div class="spot-card-head">
                  <div style="display:flex; align-items:flex-start; gap:10px;">
                    <span class="rank-num mono ${medalCls}">${rankNum}</span>
                    <div>
                      <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px;">
                        <span class="bob-area-badge">${esc(sp.groupLabel)}</span>
                        ${sp.driveFromKuki ? `<span class="bob-drive-tag">🚗 ${esc(sp.driveFromKuki)}</span>` : ''}
                      </div>
                      <div style="font-size:15px; font-weight:800; line-height:1.3;">${esc(sp.name)}</div>
                      <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">${esc(sp.pointTypeLabel)} ・ 海向き ${esc(sp.bearingLabel)} ・ ${esc(dayObj.tideName)}</div>
                    </div>
                  </div>
                  <div style="text-align:right; flex-shrink:0;">
                    <div class="mono" style="font-size:22px; font-weight:800; line-height:1; color:${verdictColor(s.verdict)};">${s.displayScore}</div>
                    <div style="font-size:11px; font-weight:700; color:${verdictColor(s.verdict)}; margin-top:2px;">${s.isWindowed ? `帯平均 (最大${s.peakScore})` : esc(s.label)}</div>
                  </div>
                </div>

                ${renderSpotMiniBarsHtml(sp, safeDayIdx)}

                <div class="spot-kv">
                  <div class="kv-box">
                    <div class="kv-label">天気・気温 / ピーク</div>
                    <div class="kv-val mono">${esc(airTxt)} ・ ${String(s.bestHour).padStart(2, '0')}時</div>
                  </div>
                  <div class="kv-box">
                    <div class="kv-label">風（実効 / 突風）</div>
                    <div class="kv-val mono">${windArrowHtml(s.windDir, sp.castBearing, s.windRel ?? 90)} ${esc(s.windDirJa)}${s.effWind}m / ${s.windGust ?? '-'}m</div>
                  </div>
                  <div class="kv-box">
                    <div class="kv-label">実効波高 / 水温</div>
                    <div class="kv-val mono">${esc(waveTxt)} / ${esc(tempTxt)}</div>
                  </div>
                  <div class="kv-box">
                    <div class="kv-label">有利条件 / 気圧</div>
                    <div class="kv-val" style="color:var(--primary);">${s.tags.length ? esc(s.tags.join('・')) : pressureArrow(s.pressureChange3h ?? 0)}</div>
                  </div>
                </div>

                ${renderTackleRecHtml({ spot: sp, dayObj, sum: s, fishId: app.fish, compact: true })}

                ${sp.access ? `
                  <div class="access-row">
                    <span class="badge badge-tag">🅿 ${esc(sp.access.parking)}</span>
                    <span class="badge ${sp.access.toiletWarning ? 'badge-warn' : 'badge-tag'}">🚻 ${esc(sp.access.toilet)}</span>
                  </div>
                ` : ''}

                ${s.alerts?.length ? `<div style="font-size:12.5px; font-weight:700; color:var(--danger);">▲ ${esc(s.alerts.join(' / '))}</div>` : ''}
                ${formatSpotRecordBadge(spLogs)}
                <div class="spot-note">${esc(sp.regulationNote)}</div>

                <div class="spot-footer">
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-soft btn-sm" data-bob-advice="${rankIdx}">💬 AI相談</button>
                    <button type="button" class="btn btn-sm" data-bob-jump-group="${esc(sp.groupKey)}" data-bob-jump-spot="${esc(sp.id)}">📍 深掘り分析</button>
                  </div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <a href="${navUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm">🧭 ナビ↗</a>
                    <a href="${mapUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm">🛰 地図↗</a>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </div>
    ` : ''}
  `;

  container.innerHTML = html;

  // Bind day navigation
  container.querySelectorAll('[data-bob-day]').forEach((btn) => {
    btn.onclick = () => {
      app.dayIdx = Number(btn.dataset.bobDay);
      syncUrlParams();
      renderAll();
    };
  });
  if ($('btnBobPrevDay')) {
    $('btnBobPrevDay').onclick = () => {
      if (app.dayIdx > 0) {
        app.dayIdx -= 1;
        syncUrlParams();
        renderAll();
      }
    };
  }
  if ($('btnBobNextDay')) {
    $('btnBobNextDay').onclick = () => {
      if (app.dayIdx < dates.length - 1) {
        app.dayIdx += 1;
        syncUrlParams();
        renderAll();
      }
    };
  }
  if ($('btnBobRefresh')) {
    $('btnBobRefresh').onclick = () => loadAllKantoForecast({ forceRefresh: true });
  }

  // Bind synced time window controls inside Best10 tab
  container.querySelectorAll('[data-bob-tw]').forEach((btn) => {
    btn.onclick = () => {
      app.timeWindow = btn.dataset.bobTw;
      syncUrlParams();
      renderAll();
    };
  });
  const bobStart = $('bobCustomStart');
  const bobEnd = $('bobCustomEnd');
  if (bobStart && bobEnd) {
    bobStart.value = String(app.customStart);
    bobEnd.value = String(app.customEnd);
    bobStart.onchange = () => {
      app.customStart = Number(bobStart.value);
      syncUrlParams();
      renderAll();
    };
    bobEnd.onchange = () => {
      app.customEnd = Number(bobEnd.value);
      syncUrlParams();
      renderAll();
    };
  }

  // Bind filters
  container.querySelectorAll('[data-bob-terrain]').forEach((btn) => {
    btn.onclick = () => {
      app.bobTerrain = btn.dataset.bobTerrain;
      renderBestOfBestTab();
    };
  });
  container.querySelectorAll('[data-bob-drive]').forEach((btn) => {
    btn.onclick = () => {
      app.bobDrive = btn.dataset.bobDrive;
      renderBestOfBestTab();
    };
  });
  container.querySelectorAll('[data-bob-limit]').forEach((btn) => {
    btn.onclick = () => {
      app.bobLimit = Number(btn.dataset.bobLimit);
      renderBestOfBestTab();
    };
  });
  container.querySelectorAll('[data-bob-area]').forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.bobArea;
      app.bobArea = (target !== 'all' && app.bobArea === target) ? 'all' : target;
      renderBestOfBestTab();
    };
  });

  if ($('btnBobResetFilters')) {
    $('btnBobResetFilters').onclick = () => {
      app.bobTerrain = 'all';
      app.bobDrive = 'all';
      app.bobArea = 'all';
      renderBestOfBestTab();
    };
  }
  if ($('btnBobShowMore')) {
    $('btnBobShowMore').onclick = () => {
      app.bobLimit = 99;
      renderBestOfBestTab();
    };
  }

  // Bind hero & card actions
  if ($('btnBobTopAdvice') && top) {
    $('btnBobTopAdvice').onclick = () => copyPrompt(
      buildBestOfBestAdvicePrompt({ dayIdx: safeDayIdx, focusItem: top, rankedList: ranked }),
      '💬 関東Best10 AI作戦相談プロンプト'
    );
  }
  if ($('btnBobTopDetail') && top) {
    $('btnBobTopDetail').onclick = () => jumpToSpotDetail(top.spot.groupKey, top.spot.id);
  }
  container.querySelectorAll('[data-bob-advice]').forEach((btn) => {
    btn.onclick = () => {
      const item = visible[Number(btn.dataset.bobAdvice)];
      if (!item) return;
      copyPrompt(
        buildBestOfBestAdvicePrompt({ dayIdx: safeDayIdx, focusItem: item, rankedList: ranked }),
        `💬 AI作戦相談（${item.spot.shortName}）`
      );
    };
  });
  container.querySelectorAll('[data-bob-jump-spot]').forEach((btn) => {
    btn.onclick = () => jumpToSpotDetail(btn.dataset.bobJumpGroup, btn.dataset.bobJumpSpot);
  });
}

function syncUrlParams() {
  const url = new URL(window.location.href);
  url.searchParams.set('group', app.groupKey);
  if (app.spotFilter && app.spotFilter !== 'all') {
    url.searchParams.set('spot', app.spotFilter);
  } else {
    url.searchParams.delete('spot');
  }
  url.searchParams.set('fish', app.fish);
  if (app.timeWindow === 'custom') {
    url.searchParams.set('tw', `${app.customStart}-${app.customEnd}`);
  } else if (app.timeWindow !== 'all') {
    url.searchParams.set('tw', app.timeWindow);
  } else {
    url.searchParams.delete('tw');
  }
  if (app.tab !== 'calendar') {
    url.searchParams.set('tab', app.tab);
  } else {
    url.searchParams.delete('tab');
  }
  const refDates = app.tab === 'bestofbest' ? (app.allForecast?.dates || app.forecast?.dates) : app.forecast?.dates;
  if (refDates && refDates[app.dayIdx]) {
    url.searchParams.set('day', refDates[app.dayIdx]);
  }
  window.history.replaceState({}, '', url);

  lsSet('shore_bi_pref_group', app.groupKey);
  lsSet(`shore_bi_pref_spot_${app.groupKey}`, app.spotFilter || 'all');
  lsSet('shore_bi_pref_fish', app.fish);
  lsSet('shore_bi_pref_tw', app.timeWindow);
  lsSet('shore_bi_pref_tw_start', String(app.customStart));
  lsSet('shore_bi_pref_tw_end', String(app.customEnd));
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
  syncUrlParams();
  if (tabName === 'bestofbest') {
    if (!app.allForecast && !app.allLoading) {
      loadAllKantoForecast({ forceRefresh: false });
    } else {
      renderBestOfBestTab();
    }
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================================================
// Controls & Renderers
// ============================================================================

function renderControls() {
  const groups = app.spotsMaster.groups;
  $('areaPills').innerHTML = Object.entries(groups).map(([key, g]) => {
    const label = g.shortLabel || g.title.split(' ')[0];
    const tip = g.driveFromKuki ? `${g.title}（久喜から${g.driveFromKuki}）` : g.title;
    return `<button type="button" class="area-pill ${key === app.groupKey ? 'active' : ''}" role="tab" aria-selected="${key === app.groupKey ? 'true' : 'false'}" data-group="${esc(key)}" title="${esc(tip)}">${esc(label)}</button>`;
  }).join('');

  const activePill = $('areaPills').querySelector('.area-pill.active');
  if (activePill && typeof activePill.scrollIntoView === 'function') {
    activePill.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }

  $('areaPills').querySelectorAll('button[data-group]').forEach((btn) => {
    btn.onclick = () => {
      if (app.isLoading) return;
      const wasBest = app.tab === 'bestofbest';
      if (btn.dataset.group !== app.groupKey) {
        const prevGroup = app.groupKey;
        app.groupKey = btn.dataset.group;
        app.spotFilter = 'all';
        if (!wasBest) app.dayIdx = 0;
        app.checkSpotId = null;
        app.hiddenSpots.clear();
        if (wasBest) app.tab = 'ranking';
        renderControls();
        loadForecast({ forceRefresh: false, fallbackGroup: prevGroup, applyUrlDay: false });
      } else if (wasBest) {
        switchTab('ranking');
      }
    };
  });

  const spotSel = $('spotFilterSelect');
  const grpSpots = app.forecast?.groupKey === app.groupKey
    ? app.forecast.spots
    : (groups[app.groupKey]?.spots || []);
  if (app.spotFilter !== 'all' && !grpSpots.some((s) => s.id === app.spotFilter)) {
    app.spotFilter = 'all';
  }
  spotSel.innerHTML = [
    `<option value="all">📍 エリア全${grpSpots.length}箇所を比較</option>`,
    ...grpSpots.map((s) => `<option value="${esc(s.id)}">📍 ${esc(s.shortName)} のみ分析</option>`),
  ].join('');
  spotSel.value = app.spotFilter;
  spotSel.classList.toggle('is-focused-spot', app.spotFilter !== 'all');
  spotSel.onchange = () => {
    setSpotFilter(spotSel.value, { keepTab: true });
    const fSp = getFocusedSpot();
    showToast(fSp ? `「${fSp.shortName}」単体分析モードに切り替えました` : `エリア全${grpSpots.length}箇所の比較に戻しました`);
  };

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
    if (!isHourInWindow(app.hour, win)) {
      const w = getDayWinner(app.dayIdx);
      app.hour = w ? w.sum.bestHour : win.start;
    }
    if (!win.wraps && win.end <= 15 && win.start >= 4) app.hourlySpan = 'day12';
    else if (!win.wraps && win.start >= 12) app.hourlySpan = 'pm12';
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
    onTimeChange();
  };
  endSel.onchange = () => {
    app.customEnd = Number(endSel.value);
    onTimeChange();
  };
}

function renderCalendarTab() {
  const win = getActiveWindow();
  const dates = app.forecast.dates;
  const focused = getFocusedSpot();
  const spotCount = app.forecast.spots.length;
  const matrixSpots = focused ? [focused] : app.forecast.spots;
  const dayData = dates.map((dk, idx) => {
    const ranked = getVisibleRankedForDay(idx);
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
  const bestW1 = [...week1Days].sort((a, b) => {
    const aNo = a.top1.sum.verdict === 'nogo' ? 1 : 0;
    const bNo = b.top1.sum.verdict === 'nogo' ? 1 : 0;
    if (aNo !== bNo) return aNo - bNo;
    return (b.top1.sum.displayScore - a.top1.sum.displayScore) || (b.top1.sum.peakScore - a.top1.sum.peakScore);
  })[0];
  const weekends = dayData.filter((d) => d.f.isWeekend).slice(0, 2);

  const bwSum = bestW1.top1.sum;
  const bwWx = weatherInfo(bwSum.weatherCode);
  const bwWave = bwSum.effWave !== null ? `実効波 ${bwSum.effWave}m (沖${bwSum.rawWave}m)` : '長期目安';
  const bwAir = bwSum.airTemp !== null ? `${bwWx.icon}${bwSum.airTemp}℃(体感${bwSum.feelsLike ?? bwSum.airTemp}℃)` : bwWx.icon;
  const scoreHeadTxt = bwSum.isWindowed
    ? `${win.short} 平均${bwSum.avgScore}点（最大${bwSum.peakScore}点）`
    : `${bwSum.score}点（${bwSum.label}）`;

  const startIdx = app.weekView === 1 ? 0 : 7;
  const visibleDays = dayData.slice(startIdx, startIdx + 7);

  const html = `
    <div class="hero-card">
      <div>
        <div class="hero-eyebrow">${focused ? `📍 ${esc(focused.shortName)} 固定分析` : '★ 今週（精密予報）のイチオシ結論'} — ${esc(getFishLabel(app.fish))} ／ ${esc(win.label)}</div>
        <h2 class="hero-headline">
          ${bwSum.verdict === 'nogo'
            ? (focused
              ? `今週の「${esc(focused.shortName)}」は全日程で警戒条件あり（相対ベスト：${bestW1.f.label}(${bestW1.f.wd})）`
              : `今週は全日程で警戒条件あり（相対1位：${bestW1.f.label}(${bestW1.f.wd}) ${esc(bestW1.top1.spot.name)}）`)
            : (focused
              ? `「${esc(focused.shortName)}」は ${bestW1.f.label}(${bestW1.f.wd}) がベスト（${esc(scoreHeadTxt)}）`
              : `${bestW1.f.label}(${bestW1.f.wd}) は「${esc(bestW1.top1.spot.name)}」が ${esc(scoreHeadTxt)}`)}
        </h2>
        <div class="hero-meta">
          <span>${esc(bwAir)}${bwSum.precip1h > 0 ? `・雨${bwSum.precip1h}mm` : ''}</span>
          <span>🕒 ピーク <strong>${String(bwSum.bestHour).padStart(2, '0')}:00</strong>${bwSum.goodBandsWin.length ? `（好調: ${esc(bwSum.goodBandsWin.join('・'))}）` : ''}</span>
          <span>${windArrowHtml(bwSum.windDir, bestW1.top1.spot.castBearing, bwSum.windRel ?? 90)} ${esc(bwSum.windDirJa)} ${bwSum.effWind}m/s</span>
          <span>🌊 ${esc(bwWave)}</span>
          <span>🌙 ${esc(bestW1.tideName)}</span>
        </div>
        <div class="hero-actions">
          <button type="button" class="btn btn-primary" id="btnHeroAdvice">💬 この条件でAIに作戦相談</button>
          <button type="button" class="btn" id="btnHeroDetail">🏆 ${bestW1.f.label}(${bestW1.f.wd}) の${focused ? `${esc(focused.shortName)} 時間別詳細` : `時間別＆全${spotCount}箇所`}を見る</button>
          ${focused ? `<button type="button" class="btn btn-soft" id="btnClearSpotHero">📍 全${spotCount}箇所比較に戻す</button>` : ''}
        </div>
      </div>

      <div class="hero-side">
        <div class="hero-side-label">直近の週末ピックアップ（${focused ? `${esc(focused.shortName)}・` : ''}${esc(win.short)}基準・タップで詳細へ）</div>
        ${weekends.map((w) => {
          const s = w.top1.sum;
          const wx = weatherInfo(s.weatherCode);
          return `
            <div class="hero-weekend-row" data-jump-day="${w.idx}">
              <div>
                <div class="day-date" style="font-size:14.5px;">
                  ${w.f.label}(<span class="${w.f.isSat ? 'sat' : 'sun'}">${w.f.wd}</span>)
                  <span class="day-tide" style="margin-left:5px;">${wx.icon} ${esc(w.tideName)}${w.idx >= 7 ? '・第2週目安' : ''}</span>
                </div>
                <div style="font-size:13px; color:var(--text-secondary); margin-top:2px;">
                  ${focused ? `<strong>${esc(focused.shortName)}</strong>` : `1位: <strong>${esc(w.top1.spot.shortName)}</strong>`} ・ ${s.goodBandsWin.length ? `好調 ${esc(s.goodBandsWin[0])}` : `${String(s.bestHour).padStart(2, '0')}時`} ・ ${esc(s.windDirJa)}${s.effWind}m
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
          <h3 class="section-title">${focused ? `📍 ${esc(focused.shortName)} 7日間予報` : '7日間 日別ベスト'}（${esc(win.label)}）</h3>
          <p class="section-desc">${app.weekView === 1 ? '第1週（1〜7日目）：風・突風・波向・気温・水温・潮汐反映の精密予報' : '第2週（8〜14日目）：確定潮汐＋長期天気＋第1週最終日の水温目安'}</p>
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
          const wx = weatherInfo(s.weatherCode);
          const wdCls = d.f.isSat ? 'sat' : d.f.isSun ? 'sun' : '';
          const waveShort = s.effWave !== null ? `波${s.effWave}m` : '波:目安';
          const tempShort = s.airTemp !== null ? `${wx.icon}${Math.round(s.airTemp)}℃` : wx.icon;
          return `
            <article class="day-card ${d.idx === app.dayIdx ? 'is-selected' : ''}" data-open-day="${d.idx}">
              <div class="day-card-top">
                <div class="day-date mono">${d.f.label}<span class="${wdCls}">(${d.f.wd})</span></div>
                <span class="day-tide">${esc(tempShort)} ・ ${esc(d.tideName)}</span>
              </div>
              <div class="day-winner">
                <div>
                  <div style="font-size:11px; color:var(--text-muted); font-weight:700;">${focused ? '固定スポット' : '1位ピンポイント'}</div>
                  <div class="day-winner-name">${esc(d.top1.spot.shortName)}</div>
                </div>
                <div style="text-align:right;">
                  <div class="day-score-big mono" style="color:${verdictColor(s.verdict)};">${s.displayScore}</div>
                  <div style="font-size:11px; color:var(--text-muted); font-weight:700;">${s.isWindowed ? `平均(最大${s.peakScore})` : esc(s.label)}</div>
                </div>
              </div>
              <div class="day-metrics">
                <span class="mono">🕒 ${s.goodBandsWin.length ? `好調 ${esc(s.goodBandsWin.slice(0, 2).join('・'))}` : `ピーク ${String(s.bestHour).padStart(2, '0')}時`}</span>
                <span class="mono">💨 ${esc(s.windDirJa)}${s.effWind}m</span>
                <span class="mono">🌊 ${waveShort}</span>
              </div>
              ${s.alerts?.length ? `<div style="font-size:11.5px; font-weight:700; color:var(--danger);">▲ ${esc(s.alerts[0])}</div>` : ''}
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
          <h3 class="section-title">${focused ? `📍 ${esc(focused.shortName)}` : `全${spotCount}スポット`} × 7日間 ${focused ? 'スコア一覧' : '比較マトリクス'}（${esc(win.short)}・${app.weekView === 1 ? '今週' : '来週'}）</h3>
          <p class="section-desc">${focused ? 'マスを押すとその日の「1時間別詳細・攻略」画面へジャンプします' : '★＝その日の安全エリア1位。マスを押すと「場所ごとの1時間別推移」画面へジャンプします'}</p>
        </div>
        ${focused ? `<button type="button" class="btn btn-sm" id="btnClearSpotMatrix">全${spotCount}箇所で比較</button>` : ''}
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
            ${matrixSpots.map((sp) => {
              const spIdx = app.forecast.spots.findIndex((x) => x.id === sp.id);
              const col = getSpotColor(Math.max(0, spIdx));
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
                    const isWin = !focused && d.top1.spot.id === sp.id && s.verdict !== 'nogo';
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

  $('btnHeroAdvice').onclick = () => copyPrompt(buildAdvicePrompt({ dayIdx: bestW1.idx, spotId: bestW1.top1.spot.id }));
  $('btnHeroDetail').onclick = () => {
    selectDayAndSpot(bestW1.idx, bestW1.top1.spot.id, bestW1.top1.sum.bestHour);
    syncUrlParams();
    renderAll();
    switchTab('ranking');
  };
  if ($('btnClearSpotHero')) $('btnClearSpotHero').onclick = () => setSpotFilter('all');
  if ($('btnClearSpotMatrix')) $('btnClearSpotMatrix').onclick = () => setSpotFilter('all');

  container.querySelectorAll('[data-jump-day], [data-open-day]').forEach((el) => {
    el.onclick = () => {
      const idx = Number(el.dataset.jumpDay ?? el.dataset.openDay);
      selectDayAndSpot(idx);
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
      selectDayAndSpot(Number(btn.dataset.cellDay), btn.dataset.cellSpot, Number(btn.dataset.cellHour));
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
      <div class="spot-hourly-bars" aria-label="${esc(sp.shortName)}の24時間スコア推移">
        ${hourly.map((hr) => {
          const sc = effScoreAt(hr);
          const col = barColorFor(sc, hr);
          const inWin = isHourInWindow(hr.h, win);
          const sel = hr.h === app.hour;
          const pct = Math.max(10, Math.min(100, sc));
          return `
            <div class="sh-bar ${inWin ? '' : 'out-window'} ${sel ? 'is-selected-hr' : ''}" data-mini-h="${hr.h}" title="${String(hr.h).padStart(2, '0')}:00 — ${sc}点 (${hr.windDirJa}${hr.effWind}m/s)">
              <span class="sh-bar-fill" style="height:${pct}%; background:${col};"></span>
            </div>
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
  const focused = getFocusedSpot();
  const spotCount = app.forecast.spots.length;
  const refDay = (focused || app.forecast.spots[0]).days[app.dayIdx];
  const allRanked = getRankedForDay(app.dayIdx);
  const ranked = getVisibleRankedForDay(app.dayIdx);
  const top = ranked[0];
  const topSum = top.sum;
  const areaRankIdx = allRanked.findIndex((r) => r.spot.id === top.spot.id);
  const topWx = weatherInfo(topSum.weatherCode);
  const topWave = topSum.effWave !== null ? `実効波 ${topSum.effWave}m (沖${topSum.rawWave}m${topSum.waveExposed ? '・正面波' : ''})` : isW2 ? '波高：7日前から反映' : '波高欠損';
  const topAir = topSum.airTemp !== null ? `${topWx.icon}${topWx.label} ${topSum.airTemp}℃(体感${topSum.feelsLike ?? topSum.airTemp}℃)${topSum.precip1h > 0 ? ` 雨${topSum.precip1h}mm/h` : ''}` : `${topWx.icon}${topWx.label}`;
  const gMapTop = `https://www.google.com/maps/@?api=1&map_action=map&center=${top.spot.lat},${top.spot.lon}&zoom=17&basemap=satellite`;
  const navTop = `https://www.google.com/maps/dir/?api=1&destination=${top.spot.lat},${top.spot.lon}`;
  const baitShop = app.forecast.baitShop;
  const baitUrl = baitShop ? `https://www.google.com/maps/dir/?api=1&destination=${baitShop.lat},${baitShop.lon}` : null;
  const logs = getAllLogsForGroup();

  const tidePills = (refDay.tideExtrema || []).map((e) =>
    `<span class="astro-item mono">${e.type === 'high' ? '▲ 満潮' : '▼ 干潮'} <strong>${esc(e.time)}</strong> (${e.cm}cm)</span>`
  ).join('');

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
              <div class="day-chip-sub mono">${wTop ? `${wTop.sum.displayScore}点 ${focused ? esc(wTop.sum.windDirJa + wTop.sum.effWind + 'm') : esc(wTop.spot.shortName.slice(0, 4))}` : '-'}</div>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Primary Hourly Per-Spot Evolution + Tide/Sun Briefing Card -->
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="section-title">${f.label}(${f.wd}) ${focused ? `📍 ${esc(focused.shortName)}` : '場所別'} × 時間帯スコア変化【${esc(getFishLabel(app.fish))}】</h2>
          <p class="section-desc">${esc(refDay.tideName)} ／ 選択時間帯：<strong>${esc(win.label)}</strong>（マス・スライダー・±1hで1時間ごとの風・波・天気・潮位${focused ? '・魚種別スコア' : ''}を分析）</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${focused ? `<button type="button" class="btn btn-soft btn-sm" id="btnClearSpotTop">📍 全${spotCount}箇所比較</button>` : ''}
          <div class="seg-toggle">
            <button type="button" class="seg-btn ${app.hourlyViewMode === 'heatmap' ? 'active' : ''}" data-hmode="heatmap">🟩 時間別ヒート表</button>
            <button type="button" class="seg-btn ${app.hourlyViewMode === 'chart' ? 'active' : ''}" data-hmode="chart">📈 推移＋タイドグラフ</button>
          </div>
          <button type="button" class="btn btn-sm" id="btnPrevDay" ${app.dayIdx === 0 ? 'disabled' : ''}>← 前日</button>
          <button type="button" class="btn btn-sm" id="btnNextDay" ${app.dayIdx >= app.forecast.dates.length - 1 ? 'disabled' : ''}>翌日 →</button>
        </div>
      </div>

      <!-- Exact Sunrise/Sunset + High/Low Tide Bar -->
      <div class="astro-strip">
        <span class="astro-item mono">🌅 日の出 <strong>${esc(refDay.sunriseStr)}</strong></span>
        <span class="astro-item mono">🌇 日の入 <strong>${esc(refDay.sunsetStr)}</strong></span>
        ${tidePills}
      </div>

      <div id="hourlyVizArea"></div>

      <div class="hour-slider-row" style="margin-top:12px;">
        <button type="button" class="step-btn mono" id="btnHourMinus" aria-label="1時間前">−1h</button>
        <strong class="mono" style="font-size:15px; min-width:48px; text-align:center;" id="hourReadout">${String(app.hour).padStart(2, '0')}:00</strong>
        <button type="button" class="step-btn mono" id="btnHourPlus" aria-label="1時間後">+1h</button>
        <input id="hourSlider" type="range" min="0" max="23" value="${app.hour}" />
        <span id="hourTideMeta" style="font-size:12.5px; color:var(--text-secondary);"></span>
      </div>

      <div id="hourRows" class="hour-rows" style="margin-top:12px;"></div>
    </div>

    <!-- Ranked Spot Cards -->
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="section-title">${f.label}(${f.wd}) ${focused ? `📍 ${esc(focused.shortName)} ピンポイント詳細` : `全${spotCount}箇所 ピンポイント順位`}（${esc(win.label)}）</h3>
          <p class="section-desc">${focused ? `エリア内順位：${areaRankIdx + 1}位/${spotCount}箇所（全箇所と比べる場合は右のボタンで解除）` : (topSum.isWindowed ? `選んだ時間帯（${esc(win.short)}）の平均スコア順（中止・荒天は自動降格）` : '全24時間のピークスコア順（中止・荒天は自動降格）')}</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${focused ? `<button type="button" class="btn btn-sm" id="btnClearSpotCard">📍 全${spotCount}箇所比較に戻す</button>` : ''}
          ${baitUrl ? `<a href="${baitUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm">🪱 最寄エサ店（${esc(baitShop.name.split('（')[0])}）ナビ↗</a>` : ''}
        </div>
      </div>

      <div class="winner-banner">
        <div style="flex:1; min-width:250px;">
          <div style="font-size:12px; font-weight:800; color:var(--primary);">${focused ? `📍 ${f.label}(${f.wd}) 【${esc(win.short)}】固定スポット分析（エリア${areaRankIdx + 1}位/${spotCount}箇所）` : `★ ${f.label}(${f.wd}) 【${esc(win.short)}】の 1位推奨ピンポイント`}</div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-top:4px;">
            <strong style="font-size:20px;">${esc(top.spot.name)}</strong>
            <span class="badge ${badgeClass(topSum.verdict)} mono" style="font-size:14px; padding:4px 12px;">${topSum.isWindowed ? `平均${topSum.avgScore}点 / 最大${topSum.peakScore}点` : `${topSum.score}点 (${esc(topSum.label)})`}</span>
            ${topSum.tags.map((t) => `<span class="badge badge-tag">${esc(t)}</span>`).join('')}
          </div>
          <div class="hero-meta" style="margin-top:8px;">
            <span>${esc(topAir)}</span>
            <span>🕒 ピーク ${String(topSum.bestHour).padStart(2, '0')}:00${topSum.goodBandsWin.length ? `（好調: ${esc(topSum.goodBandsWin.join('・'))}）` : ''}</span>
            <span>${windArrowHtml(topSum.windDir, top.spot.castBearing, topSum.windRel ?? 90)} ${esc(topSum.windDirJa)} ${topSum.effWind}m/s (突風${topSum.windGust ?? '-'}m)</span>
            <span>🌊 ${esc(topWave)}</span>
          </div>
          ${top.spot.access ? `
            <div class="access-row" style="margin-top:8px;">
              <span class="badge badge-tag">🅿 ${esc(top.spot.access.parking)}</span>
              <span class="badge ${top.spot.access.toiletWarning ? 'badge-warn' : 'badge-tag'}">🚻 ${esc(top.spot.access.toilet)}</span>
            </div>
          ` : ''}
          ${topSum.alerts?.length ? `<div style="font-size:12.5px; font-weight:700; color:var(--danger); margin-top:6px;">▲ ${esc(topSum.alerts.join(' / '))}</div>` : ''}
          <div class="spot-note" style="margin-top:6px;">規制・注意：${esc(top.spot.regulationNote)}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px; min-width:200px;">
          <button type="button" class="btn btn-primary" id="btnTopAdvice">💬 この条件でAIに相談</button>
          <div style="display:flex; gap:8px;">
            <a href="${navTop}" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="flex:1;">🧭 ナビ↗</a>
            <button type="button" class="btn btn-sm" style="flex:1;" id="btnTopCheck">✅ 現地チェック</button>
          </div>
          <a href="${gMapTop}" target="_blank" rel="noopener noreferrer" class="btn btn-sm">🛰 航空写真を見る↗</a>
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
              <span style="font-size:11.5px; color:var(--text-muted);">手持ちタックル込みの個別作戦は「💬 AIに相談」へ</span>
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
                <div class="advice-item-label">💨 当日の風・波・寒さへの合わせ方</div>
                <div>${esc(adv.adjust)}</div>
              </div>
            </div>
            <div style="margin-top:10px;">
              ${renderTackleRecHtml({ spot: top.spot, dayObj: top.spot.days[app.dayIdx], sum: topSum, fishId: app.fish, compact: false })}
            </div>
          </div>
        `;
      })()}

      <div class="rank-list" style="margin-top:16px;">
        ${ranked.map((item, rankIdx) => {
          const s = item.sum;
          const sp = item.spot;
          const displayRank = focused ? (areaRankIdx + 1) : (rankIdx + 1);
          const wx = weatherInfo(s.weatherCode);
          const waveTxt = s.effWave !== null ? `${s.effWave}m (沖${s.rawWave}m)` : isW2 ? '7日前〜' : '欠損';
          const tempTxt = s.seaTemp !== null ? `${s.seaTemp}℃` : isW2 ? '目安' : '欠損';
          const airTxt = s.airTemp !== null ? `${wx.icon}${s.airTemp}℃(体感${s.feelsLike ?? s.airTemp}℃)` : wx.icon;
          const mapUrl = `https://www.google.com/maps/@?api=1&map_action=map&center=${sp.lat},${sp.lon}&zoom=17&basemap=satellite`;
          const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${sp.lat},${sp.lon}`;
          const spLogs = logs.filter((l) => l.spotId === sp.id);
          return `
            <article class="spot-card ${rankIdx === 0 ? 'rank-1' : ''}">
              <div class="spot-card-head">
                <div style="display:flex; align-items:flex-start; gap:10px;">
                  <span class="rank-num mono">${displayRank}</span>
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
                  <div class="kv-label">天気・気温 / ピーク</div>
                  <div class="kv-val mono">${esc(airTxt)} ・ ${String(s.bestHour).padStart(2, '0')}時</div>
                </div>
                <div class="kv-box">
                  <div class="kv-label">風（実効 / 突風）</div>
                  <div class="kv-val mono">${windArrowHtml(s.windDir, sp.castBearing, s.windRel ?? 90)} ${esc(s.windDirJa)}${s.effWind}m / ${s.windGust ?? '-'}m</div>
                </div>
                <div class="kv-box">
                  <div class="kv-label">実効波高 / 水温</div>
                  <div class="kv-val mono">${esc(waveTxt)} / ${esc(tempTxt)}</div>
                </div>
                <div class="kv-box">
                  <div class="kv-label">有利条件 / 気圧</div>
                  <div class="kv-val" style="color:var(--primary);">${s.tags.length ? esc(s.tags.join('・')) : pressureArrow(s.pressureChange3h ?? 0)}</div>
                </div>
              </div>

              ${renderTackleRecHtml({ spot: sp, dayObj: sp.days[app.dayIdx], sum: s, fishId: app.fish, compact: true })}

              ${sp.access ? `
                <div class="access-row">
                  <span class="badge badge-tag">🅿 ${esc(sp.access.parking)}</span>
                  <span class="badge ${sp.access.toiletWarning ? 'badge-warn' : 'badge-tag'}">🚻 ${esc(sp.access.toilet)}</span>
                </div>
              ` : ''}

              ${s.alerts?.length ? `<div style="font-size:12.5px; font-weight:700; color:var(--danger);">▲ ${esc(s.alerts.join(' / '))}</div>` : ''}
              ${formatSpotRecordBadge(spLogs)}
              <div class="spot-note">${esc(sp.regulationNote)}</div>

              <div class="spot-footer">
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <button type="button" class="btn btn-soft btn-sm" data-spot-advice="${esc(sp.id)}">💬 AI相談</button>
                  <button type="button" class="btn btn-sm" data-spot-focus="${esc(focused ? 'all' : sp.id)}">${focused ? '📍 全箇所比較へ' : '📍 ここだけ分析'}</button>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <a href="${navUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm">🧭 ナビ↗</a>
                  <button type="button" class="btn btn-sm" data-spot-check="${esc(sp.id)}">✅ 現場</button>
                  <a href="${mapUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm">🛰 地図↗</a>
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
      selectDayAndSpot(Number(btn.dataset.selDay));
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

  $('btnPrevDay').onclick = () => {
    if (app.dayIdx > 0) {
      selectDayAndSpot(app.dayIdx - 1);
      syncUrlParams();
      renderAll();
    }
  };
  $('btnNextDay').onclick = () => {
    if (app.dayIdx < app.forecast.dates.length - 1) {
      selectDayAndSpot(app.dayIdx + 1);
      syncUrlParams();
      renderAll();
    }
  };

  $('btnHourMinus').onclick = () => {
    app.hour = (app.hour + 23) % 24;
    renderHourlyVizAndDetails();
  };
  $('btnHourPlus').onclick = () => {
    app.hour = (app.hour + 1) % 24;
    renderHourlyVizAndDetails();
  };

  if ($('btnClearSpotTop')) $('btnClearSpotTop').onclick = () => setSpotFilter('all');
  if ($('btnClearSpotCard')) $('btnClearSpotCard').onclick = () => setSpotFilter('all');

  $('btnTopAdvice').onclick = () => copyPrompt(buildAdvicePrompt({ dayIdx: app.dayIdx, spotId: top.spot.id }));
  $('btnTopCheck').onclick = () => {
    selectDayAndSpot(app.dayIdx, top.spot.id, app.hour);
    renderOnsiteTab();
    switchTab('onsite');
  };

  container.querySelectorAll('[data-spot-advice]').forEach((btn) => {
    btn.onclick = () => copyPrompt(buildAdvicePrompt({ dayIdx: app.dayIdx, spotId: btn.dataset.spotAdvice }));
  });
  container.querySelectorAll('[data-spot-focus]').forEach((btn) => {
    btn.onclick = () => setSpotFilter(btn.dataset.spotFocus);
  });
  container.querySelectorAll('[data-spot-check]').forEach((btn) => {
    btn.onclick = () => {
      selectDayAndSpot(app.dayIdx, btn.dataset.spotCheck, app.hour);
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
  const focused = getFocusedSpot();
  const ranked = getVisibleRankedForDay(app.dayIdx);
  const chartSpots = focused ? [focused] : app.forecast.spots;

  // Sync static mini-bar highlight inside spot cards to current app.hour
  document.querySelectorAll('.sh-bar[data-mini-h]').forEach((el) => {
    el.classList.toggle('is-selected-hr', Number(el.dataset.miniH) === app.hour);
  });

  if (app.hourlyViewMode === 'heatmap') {
    const spans = {
      day12: { label: '朝〜昼（4〜15時）', hours: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] },
      pm12:  { label: '昼〜夜（12〜23時）', hours: [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23] },
      all2h: { label: '全24時間（2h刻み）', hours: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22] },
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
                        <button type="button" class="hm-hr-btn mono ${tone} ${sel ? 'is-sel' : ''} ${inW ? '' : 'out-win'}" data-hm-hr="${h}" title="${esc(sp.shortName)} ${String(h).padStart(2, '0')}:00 — ${sc}点 (${hr.windDirJa}${hr.effWind}m/s)">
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
    // 24h Line Chart + Overlaid Semi-Transparent Tide Curve!
    vizEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
        <div id="chartLegend" class="legend-bar"></div>
        <span style="font-size:11.5px; color:var(--text-muted);">背景の水色面＝概算タイドグラフ（潮位cm）</span>
      </div>
      <div class="chart-box">
        <svg id="compareSvg" viewBox="0 0 880 255" class="chart-svg"></svg>
      </div>
    `;

    const legendEl = $('chartLegend');
    legendEl.innerHTML = chartSpots.map((sp) => {
      const idx = app.forecast.spots.findIndex((x) => x.id === sp.id);
      const col = getSpotColor(Math.max(0, idx));
      const hid = !focused && app.hiddenSpots.has(sp.id);
      return `
        <button type="button" class="legend-pill ${hid ? 'is-hidden' : ''}" data-leg="${esc(sp.id)}">
          <span class="spot-dot" style="background:${col};"></span>${esc(sp.shortName)}
        </button>
      `;
    }).join('');

    if (!focused) {
      legendEl.querySelectorAll('button[data-leg]').forEach((b) => {
        b.onclick = () => {
          const id = b.dataset.leg;
          if (app.hiddenSpots.has(id)) app.hiddenSpots.delete(id);
          else app.hiddenSpots.add(id);
          renderHourlyVizAndDetails();
        };
      });
    }

    const W = 880, H = 255, padL = 38, padR = 38, padT = 18, padB = 28;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const xAt = (hr) => padL + (hr / 23) * plotW;
    const yAt = (sc) => padT + plotH - (Math.max(0, Math.min(100, sc)) / 100) * plotH;

    const refHours = (focused || app.forecast.spots[0]).days[app.dayIdx].hourly;
    const tideVals = refHours.map((hr) => hr.tideCm);
    const minT = Math.min(...tideVals, 0);
    const maxT = Math.max(...tideVals, 160);
    const yTide = (cm) => padT + plotH - ((cm - minT) / Math.max(40, maxT - minT)) * (plotH * 0.72);

    let svg = '';

    // Background Tide Area & Curve
    const tidePts = refHours.map((hr) => `${xAt(hr.h).toFixed(1)},${yTide(hr.tideCm).toFixed(1)}`);
    const tideArea = `M ${xAt(0).toFixed(1)},${(padT + plotH).toFixed(1)} L ${tidePts.join(' L ')} L ${xAt(23).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
    svg += `<path d="${tideArea}" fill="var(--primary)" opacity="0.09" />`;
    svg += `<polyline fill="none" stroke="var(--primary)" stroke-width="1.5" stroke-dasharray="3,3" opacity="0.55" points="${tidePts.join(' ')}" />`;

    // Right axis tide scale hints
    svg += `<text x="${W - padR + 5}" y="${yTide(maxT) + 4}" font-size="10" fill="var(--primary)" opacity="0.8">${Math.round(maxT)}cm</text>`;
    svg += `<text x="${W - padR + 5}" y="${yTide(minT) + 4}" font-size="10" fill="var(--primary)" opacity="0.8">${Math.round(minT)}cm</text>`;

    // Highlight selected time window
    if (!win.isAll && !win.wraps) {
      const wx1 = xAt(win.start);
      const wx2 = xAt(win.end);
      svg += `<rect x="${wx1.toFixed(1)}" y="${padT}" width="${Math.max(8, wx2 - wx1).toFixed(1)}" height="${plotH}" fill="var(--success)" opacity="0.08" />`;
    }

    // Score horizontal grid
    [0, 25, 50, 75, 100].forEach((v) => {
      const y = yAt(v);
      svg += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="${v === 50 || v === 75 ? '4,3' : ''}" />`;
      svg += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--text-muted)">${v}</text>`;
    });

    // Mazume bands
    refHours.forEach((hr) => {
      if (hr.maz) {
        const x = xAt(hr.h) - plotW / 46;
        svg += `<rect x="${Math.max(padL, x)}" y="${padT}" width="${plotW / 23}" height="${plotH}" fill="var(--warning)" opacity="0.09" />`;
      }
    });

    const selX = xAt(app.hour);
    svg += `<line x1="${selX}" y1="${padT}" x2="${selX}" y2="${H - padB}" stroke="var(--primary)" stroke-width="2" stroke-dasharray="4,3" />`;

    chartSpots.forEach((sp) => {
      if (!focused && app.hiddenSpots.has(sp.id)) return;
      const idx = app.forecast.spots.findIndex((x) => x.id === sp.id);
      const col = getSpotColor(Math.max(0, idx));
      const pts = sp.days[app.dayIdx].hourly.map((hr) => `${xAt(hr.h).toFixed(1)},${yAt(effScoreAt(hr)).toFixed(1)}`).join(' ');
      svg += `<polyline fill="none" stroke="${col}" stroke-width="${focused ? '3.2' : '2.6'}" stroke-linejoin="round" stroke-linecap="round" points="${pts}" />`;
      const selHr = sp.days[app.dayIdx].hourly.find((x) => x.h === app.hour);
      if (selHr) {
        svg += `<circle cx="${xAt(selHr.h).toFixed(1)}" cy="${yAt(effScoreAt(selHr)).toFixed(1)}" r="5.5" fill="${col}" stroke="var(--surface)" stroke-width="2" />`;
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

  // Update slider & selected-hour details
  const slider = $('hourSlider');
  slider.value = app.hour;
  slider.oninput = () => {
    app.hour = Number(slider.value);
    renderHourlyVizAndDetails();
  };

  const refHours = (focused || app.forecast.spots[0]).days[app.dayIdx].hourly;
  const refH = refHours.find((x) => x.h === app.hour) || refHours[0];
  const refWx = weatherInfo(refH.weatherCode);
  const tideLbl = refH.tideDir === 'rising' ? '上げ潮' : refH.tideDir === 'falling' ? '下げ潮' : '潮止まり';
  $('hourReadout').textContent = `${String(app.hour).padStart(2, '0')}:00`;
  $('hourTideMeta').textContent = `${refWx.icon}${refH.airTemp !== null ? `${refH.airTemp}℃(体感${refH.feelsLike ?? refH.airTemp}℃)` : ''} ${refH.precip1h > 0 ? `雨${refH.precip1h}mm` : ''} ・ ${refH.tideName} ${refH.tideCm}cm(${tideLbl}) ・ ${pressureArrow(refH.pressureChange3h)}${refH.maz ? ' ・ マヅメ' : ''}`;

  const rows = chartSpots.map((sp) => {
    const idx = app.forecast.spots.findIndex((x) => x.id === sp.id);
    const hObj = sp.days[app.dayIdx].hourly.find((x) => x.h === app.hour) || sp.days[app.dayIdx].hourly[0];
    return { sp, col: getSpotColor(Math.max(0, idx)), hObj, effSc: effScoreAt(hObj) };
  }).sort((a, b) => {
    const aD = a.hObj.danger ? 1 : 0;
    const bD = b.hObj.danger ? 1 : 0;
    if (aD !== bD) return aD - bD;
    return b.effSc - a.effSc;
  });

  $('hourRows').innerHTML = rows.map((r, i) => {
    const h = r.hObj;
    const rel = h.windRel >= 130 ? '追い風' : h.windRel <= 50 ? '向かい風' : '横風';
    const wTxt = h.effWave !== null ? `波${h.effWave}m(沖${h.rawWave}m)` : '波:目安';
    const tTxt = h.seaTemp !== null ? `水温${h.seaTemp}℃` : '';
    const alertTxt = h.alerts.length ? h.alerts.join('・') : (h.advisories?.length ? h.advisories[0] : '安全良好');
    const alertCol = h.danger ? 'var(--danger)' : h.warn ? 'var(--warning)' : 'var(--success)';
    const fishBreakdown = focused
      ? (() => {
          const topFishes = FISH_MASTERS
            .map((fm) => ({ id: fm.id, short: fm.short, sc: effScoreAt(h, fm.id) }))
            .sort((a, b) => b.sc - a.sc)
            .slice(0, 4);
          return `
            <div class="spot-hour-fish-row" style="grid-column:1 / -1;">
              <span style="color:var(--text-muted); font-weight:700;">${String(app.hour).padStart(2, '0')}時の有力魚種:</span>
              ${topFishes.map((tf) => `<span class="badge ${tf.id === app.fish ? 'badge-prime' : 'badge-tag'} mono">${esc(tf.short)} ${tf.sc}点</span>`).join('')}
            </div>
          `;
        })()
      : '';
    return `
      <div class="hour-row ${i === 0 && !h.danger ? 'is-top' : ''}">
        <strong class="mono">${focused ? `${String(app.hour).padStart(2, '0')}時` : `${i + 1}位`}</strong>
        <div style="font-weight:800; display:flex; align-items:center; gap:7px;">
          <span class="spot-dot" style="background:${r.col};"></span>${esc(r.sp.shortName)}
        </div>
        <strong class="mono" style="font-size:15px;">${r.effSc}点</strong>
        <div class="hour-row-sub mono">
          <span class="mono">${windArrowHtml(h.windDir, r.sp.castBearing, h.windRel)} ${esc(h.windDirJa)}${h.effWind}m/突${h.windGust}m (${rel})</span>
          <span class="mono">🌊 ${wTxt} ${tTxt}</span>
          <span style="font-weight:700; color:${alertCol};">${esc(alertTxt)}</span>
        </div>
        ${fishBreakdown}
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
    loadCheckState(dk, app.checkSpotId);
  }

  const cur = ranked.find((r) => r.spot.id === app.checkSpotId) || ranked[0];
  const sp = cur.spot;
  const sum = cur.sum;
  const backups = ranked.filter((r) => r.spot.id !== sp.id && r.sum.verdict !== 'nogo').slice(0, 2);
  const mainFish = FISH_MAP[sum.fishId] || FISH_MASTERS[0];
  const jstNow = getJstNowParts();
  const isToday = dk === jstNow.dateKey;

  // Current-time-aware remaining peak & cutoff time (never suggest past times on today!)
  let planPeakH = sum.bestHour;
  let planStartH = (sum.bestHour + 23) % 24;
  let planCutoffH = (sum.bestHour + 2) % 24;
  let timingBanner = `目安：${String(planStartH).padStart(2, '0')}:00頃開始 → 勝負 ${String(planPeakH).padStart(2, '0')}:00前後 → 無反応なら ${String(planCutoffH).padStart(2, '0')}:00 で見切り`;

  if (isToday && sum.bestHour < jstNow.hour) {
    const remaining = sp.days[app.dayIdx].hourly.filter((hr) => hr.h >= jstNow.hour);
    if (remaining.length) {
      const nextBest = remaining.reduce((best, hr) => (effScoreAt(hr) > effScoreAt(best) ? hr : best), remaining[0]);
      planPeakH = nextBest.h;
      planCutoffH = Math.min(23, Math.max(jstNow.hour + 2, nextBest.h + 1));
      timingBanner = `現在(${String(jstNow.hour).padStart(2, '0')}時)以降の次ピーク：${String(planPeakH).padStart(2, '0')}:00前後（${effScoreAt(nextBest)}点） → 無反応なら ${String(planCutoffH).padStart(2, '0')}:00 で見切り`;
    } else {
      timingBanner = `本日の残り時間はわずかです。安全第一で撤収・次回釣行の準備をおすすめします。`;
    }
  }

  const rodsTxt = (app.tackleMaster.rods || []).map((r) => (typeof r === 'string' ? r : r.name)).join(' / ');
  const tackleLine = rodsTxt ? `<div style="font-size:12.5px;">登録済みタックル: <strong>${esc(rodsTxt)}</strong></div>` : '';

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
        ${tackleLine}
        ${renderBackups('濁りが薄い可能性のある次点候補')}
      </div>
    `;
  } else if (app.checkSafety === 'ok' && app.checkWater === 'good' && app.checkBait === 'yes') {
    verdictHtml = `
      <div class="verdict-box tone-ok">
        <strong style="font-size:16px; color:var(--success);">◎ 勝負タイム！条件OK・そのまま開始</strong>
        <div style="font-size:13.5px; font-weight:700;">${esc(timingBanner)}</div>
        <div class="rig-grid">
          <div class="rig-box">
            <div style="font-weight:800; color:var(--primary);">本命仕掛け：${esc(mainFish.name)}</div>
            <div style="margin-top:4px; color:var(--text-secondary);">${esc(mainFish.gear)}</div>
          </div>
          <div class="rig-box">
            <div style="font-weight:800;">ボウズ逃れ保険ワザ</div>
            <div style="margin-top:4px; color:var(--text-secondary);">反応が止まったら足元キワ・石の隙間を<strong>胴突き（オモリ3〜5号＋青イソメ2〜3cmカット）</strong>で探り歩き。</div>
          </div>
        </div>
        ${tackleLine}
      </div>
    `;
  } else if (app.checkSafety === 'ok' && app.checkWater === 'good' && app.checkBait === 'no') {
    verdictHtml = `
      <div class="verdict-box tone-go">
        <strong style="font-size:16px; color:var(--primary);">○ 時合待ち ＆ ボウズ逃れ保険発動（ベイト未確認）</strong>
        <div style="font-size:13.5px; font-weight:700;">${esc(timingBanner)}</div>
        <p style="margin:0; font-size:13.5px;">まずは<strong>①足元胴突き（青イソメ短めカット）</strong>で壁際・石の隙間を2mずつ探り歩きつつ、次の時合（${String(planPeakH).padStart(2, '0')}:00前後）を待つのが鉄板です。<strong>${String(planCutoffH).padStart(2, '0')}:00</strong> まで無反応なら次点へ移動しましょう。</p>
        ${tackleLine}
        ${renderBackups('見切り時刻に移動する次点スポット')}
      </div>
    `;
  } else {
    verdictHtml = `
      <div class="verdict-box">
        <strong>上の3つを現地でタップすると、その場の行動判定が出ます</strong>
        <div style="font-size:13px; color:var(--text-secondary);">${esc(timingBanner)}（選択内容は端末に自動保存されます）</div>
      </div>
    `;
  }

  const adv = buildTacticalAdvice({
    spot: sp,
    dayObj: sp.days[app.dayIdx],
    sum,
    fishId: app.fish,
    timeWindow: getActiveWindow(),
  });

  const navCur = `https://www.google.com/maps/dir/?api=1&destination=${sp.lat},${sp.lon}`;

  const container = $('tab-onsite');
  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="section-title">現地到着・3点目視チェック（${f.label}(${f.wd})${isToday ? '・今日' : ''}）</h2>
          <p class="section-desc">現場で片手タップするだけで「続行／仕掛け切替／2位へ移動」を即判定</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${!isToday ? `<button type="button" class="btn btn-soft btn-sm" id="btnBackToToday">📅 今日に戻る</button>` : ''}
          <select id="onsiteSpotSel" class="field-select" style="width:auto; min-width:205px;">
            ${ranked.map((r, i) => `<option value="${esc(r.spot.id)}" ${r.spot.id === sp.id ? 'selected' : ''}>${i + 1}位: ${esc(r.spot.shortName)}（${r.sum.displayScore}点）</option>`).join('')}
          </select>
          <button type="button" class="btn btn-sm" id="btnResetOnsite">リセット</button>
        </div>
      </div>

      <div class="check-grid">
        <div class="check-card">
          <div class="check-title">① 安全・立入規制</div>
          <div class="check-hint">立入禁止看板・工事柵・波被り・危険な突風がないか確認</div>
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

      <div style="margin-top:16px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a href="${navCur}" target="_blank" rel="noopener noreferrer" class="btn btn-sm">🧭 ここへナビ↗</a>
          <button type="button" class="btn btn-soft btn-sm" id="btnOnsiteQuickLog">📝 今日の釣果を30秒記録</button>
        </div>
        <button type="button" class="btn btn-primary" id="btnOnsiteAdvice">💬 この現地状況でAIに相談</button>
      </div>
      <div class="spot-note" style="margin-top:10px;">規制メモ：${esc(sp.regulationNote)}</div>
    </div>
  `;

  if ($('btnBackToToday')) {
    $('btnBackToToday').onclick = () => {
      const todayIdx = app.forecast.dates.indexOf(jstNow.dateKey);
      selectDayAndSpot(todayIdx >= 0 ? todayIdx : 0);
      syncUrlParams();
      renderAll();
    };
  }

  $('onsiteSpotSel').onchange = (e) => {
    app.checkSpotId = e.target.value;
    loadCheckState(dk, app.checkSpotId);
    renderOnsiteTab();
  };
  $('btnResetOnsite').onclick = () => {
    app.checkSafety = null; app.checkWater = null; app.checkBait = null;
    persistCheckState();
    renderOnsiteTab();
  };
  container.querySelectorAll('[data-chk]').forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.chk;
      const v = btn.dataset.val;
      if (k === 'safety') app.checkSafety = v;
      if (k === 'water') app.checkWater = v;
      if (k === 'bait') app.checkBait = v;
      persistCheckState();
      renderOnsiteTab();
    };
  });
  container.querySelectorAll('[data-switch-check]').forEach((btn) => {
    btn.onclick = () => {
      app.checkSpotId = btn.dataset.switchCheck;
      loadCheckState(dk, app.checkSpotId);
      renderOnsiteTab();
    };
  });
  $('btnOnsiteQuickLog').onclick = () => openQuickLogModal(sp.id);
  $('btnOnsiteAdvice').onclick = () => copyPrompt(buildAdvicePrompt({ dayIdx: app.dayIdx, spotId: sp.id, includeOnsite: true }), '💬 現地状況 AI緊急相談プロンプト');
}

function renderIntelTab() {
  const intel = (app.intelMaster.groups && app.intelMaster.groups[app.groupKey]) || { verifiedAt: '', reports: [], notes: [] };
  const excl = app.forecast.excludedNotices || [];
  const logs = getAllLogsForGroup();
  const tackle = app.tackleMaster || { rods: [], reels: [], rigsAndLures: [], accessories: [] };
  const hasTackle = (tackle.rods?.length || 0) + (tackle.reels?.length || 0) + (tackle.rigsAndLures?.length || 0) > 0;

  // Freshness check (>14 days old)
  let staleIntelBadge = '';
  if (intel.verifiedAt) {
    const diffDays = Math.floor((Date.now() - new Date(`${intel.verifiedAt}T00:00:00+09:00`).getTime()) / 86400000);
    if (Number.isFinite(diffDays) && diffDays >= 14) {
      staleIntelBadge = `<span class="badge badge-warn">⚠ ${diffDays}日前・更新推奨</span>`;
    }
  }

  const container = $('tab-intel');
  container.innerHTML = `
    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="section-title">直近の実釣果・現地裏取り</h3>
            <p class="section-desc">確認日: ${esc(intel.verifiedAt || '未確認')} ${staleIntelBadge}</p>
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
            <p class="section-desc">30秒クイック記録で気象自動入力＆AI相談にも自動連携</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnOpenQuickLog">📝 30秒記録</button>
        </div>
        ${logs.length ? `
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${logs.map((l) => {
              const hasCatch = Array.isArray(l.catches) && l.catches.length > 0;
              const ct = hasCatch
                ? l.catches.map((c) => `${c.fish}${c.count ? '×' + c.count : ''}${c.sizeCm ? '(' + c.sizeCm + 'cm)' : ''}`).join(' / ')
                : 'ボウズ・調査';
              return `
                <div class="log-item">
                  <div style="display:flex; justify-content:space-between; gap:8px; font-weight:800;">
                    <span>${esc(l.date)} ${esc(l.spotName)} ${l._local ? '<span class="badge badge-tag" style="font-size:10px;">端末保存</span>' : ''}</span>
                    <span class="mono" style="font-size:12px; color:var(--text-muted); font-weight:500;">${esc(l.timeRange || '')}</span>
                  </div>
                  <div style="color:${hasCatch ? 'var(--success)' : 'var(--text-muted)'}; font-weight:700;">釣果: ${esc(ct)}</div>
                  ${l.weatherNote ? `<div style="font-size:12px; color:var(--text-muted);">気象: ${esc(l.weatherNote)}</div>` : ''}
                  ${l.rigsUsed?.length ? `<div style="font-size:12.5px; color:var(--text-secondary);">仕掛け: ${esc(l.rigsUsed.join('・'))}</div>` : ''}
                  ${l.memo ? `<div style="font-size:12.5px; color:var(--text-muted);">メモ: ${esc(l.memo)}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : `<p class="section-desc">まだ釣行ログがありません。「📝 30秒記録」を押すと、当日の場所・風・波・水温・潮汐が自動入力された状態でサクッと記録できます。</p>`}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="section-title">登録済み 手持ちタックル</h3>
            <p class="section-desc">登録するとAI相談プロンプトへ自動添付されます</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="btnTackleTemplate">💬 タックル登録</button>
        </div>
        ${hasTackle ? `
          <div style="display:flex; flex-direction:column; gap:8px; font-size:13.5px;">
            ${tackle.rods?.length ? `<div><strong>竿：</strong>${tackle.rods.map((r) => esc(typeof r === 'string' ? r : `${r.name}${r.spec ? ' (' + r.spec + ')' : ''}`)).join(' ／ ')}</div>` : ''}
            ${tackle.reels?.length ? `<div><strong>リール/ライン：</strong>${tackle.reels.map((r) => esc(typeof r === 'string' ? r : `${r.name}${r.line ? ' [' + r.line + ']' : ''}`)).join(' ／ ')}</div>` : ''}
            ${tackle.rigsAndLures?.length ? `<div><strong>仕掛け・ルアー：</strong>${tackle.rigsAndLures.map((x) => esc(x)).join('、')}</div>` : ''}
            ${tackle.accessories?.length ? `<div><strong>装備：</strong>${tackle.accessories.map((x) => esc(x)).join('、')}</div>` : ''}
          </div>
        ` : `<p class="section-desc">まだ未登録です。「💬 タックル登録」でお持ちの竿・リールをAntigravityへ伝えると永続保存＆自動連携されます。</p>`}
        <div style="margin-top:14px; padding-top:12px; border-top:1px dashed var(--border);">
          <button type="button" class="btn btn-sm" id="btnAddSpotTemplate">＋ 新しいマイポイント追加をAIに依頼</button>
        </div>
      </div>
    </div>
  `;

  $('btnAskIntelUpdate').onclick = () => copyPrompt(`${app.forecast.title}の最新釣果と立入禁止・工事規制をWeb裏取りして、常設SHORE BIボード（intel.json）も更新して！`, '💬 最新裏取り依頼プロンプト');
  $('btnOpenQuickLog').onclick = () => openQuickLogModal(app.checkSpotId || getDayWinner(app.dayIdx)?.spot.id);
  $('btnTackleTemplate').onclick = () => copyPrompt(`手持ちのタックルを登録して、常設SHORE BIボードにも反映して！\n・竿: （例：エギングロッド 8.6ft M）\n・リール/ライン: （例：2500番スピニング PE0.8号＋リーダー3号）\n・手持ち仕掛け/ルアー: （例：胴突き、サビキ4号、メタルジグ20g）`, '💬 タックル登録テンプレート');
  $('btnAddSpotTemplate').onclick = () => copyPrompt(`新しい釣り場をマイポイントに登録して、常設SHORE BIボードにも反映して！\n・場所名またはGoogleマップURL: \n・入れたいグループ: （大洗 / 館山 / 新規エリア名）`, '💬 マイポイント追加テンプレート');
}

// ============================================================================
// 30-Second Quick Catch Log Modal
// ============================================================================

function openQuickLogModal(spotId) {
  if (!app.forecast) return;
  const sp = app.forecast.spots.find((s) => s.id === spotId) || app.forecast.spots[0];
  const dayObj = sp.days[app.dayIdx];
  const sum = evalSpotInWindow(sp, app.dayIdx);
  app.qlSpotId = sp.id;
  app.qlHit = true;
  app.qlFishes.clear();
  app.qlRigs.clear();

  const wx = weatherInfo(sum.weatherCode);
  const waveTxt = sum.effWave !== null ? `波${sum.effWave}m` : '';
  const tempTxt = sum.seaTemp !== null ? `水温${sum.seaTemp}℃` : '';
  const weatherSummary = `${wx.label} / ${sum.windDirJa}${sum.effWind}m/s / ${waveTxt} ${tempTxt} / ${dayObj.tideName}`.replace(/\s+/g, ' ').trim();

  $('quickLogMeta').innerHTML = `<strong>${esc(dayObj.dateKey)} ・ ${esc(sp.name)}</strong><br>自動取得気象: ${esc(weatherSummary)}`;
  $('quickLogMeta').dataset.weatherSummary = weatherSummary;
  $('qlFishExtra').value = '';
  $('qlMemo').value = '';

  const renderChips = () => {
    $('qlOutcomeHit').className = `check-choice ${app.qlHit ? 'active-ok' : ''}`;
    $('qlOutcomeSkunk').className = `check-choice ${!app.qlHit ? 'active-warn' : ''}`;
    $('qlCatchArea').hidden = !app.qlHit;

    $('qlFishChips').innerHTML = QUICK_FISH_CHIPS.map((f) =>
      `<button type="button" class="pick-chip ${app.qlFishes.has(f) ? 'active' : ''}" data-ql-f="${esc(f)}">${esc(f)}</button>`
    ).join('');
    $('qlFishChips').querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const v = b.dataset.qlF;
        if (app.qlFishes.has(v)) app.qlFishes.delete(v); else app.qlFishes.add(v);
        renderChips();
      };
    });

    $('qlRigChips').innerHTML = QUICK_RIG_CHIPS.map((r) =>
      `<button type="button" class="pick-chip ${app.qlRigs.has(r) ? 'active' : ''}" data-ql-r="${esc(r)}">${esc(r)}</button>`
    ).join('');
    $('qlRigChips').querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const v = b.dataset.qlR;
        if (app.qlRigs.has(v)) app.qlRigs.delete(v); else app.qlRigs.add(v);
        renderChips();
      };
    });
  };

  $('qlOutcomeHit').onclick = () => { app.qlHit = true; renderChips(); };
  $('qlOutcomeSkunk').onclick = () => { app.qlHit = false; renderChips(); };
  renderChips();

  const buildEntry = () => {
    const catches = [];
    if (app.qlHit) {
      app.qlFishes.forEach((f) => catches.push({ fish: f, count: 1 }));
      const extra = $('qlFishExtra').value.trim();
      if (extra) catches.push({ fish: extra });
      if (catches.length === 0) catches.push({ fish: '魚ヒット（詳細未入力）' });
    }
    const win = getActiveWindow();
    const checkSummary = [
      app.checkWater === 'good' ? '水色良好' : app.checkWater === 'muddy' ? '激濁り' : '',
      app.checkBait === 'yes' ? 'ベイトあり' : app.checkBait === 'no' ? 'ベイト静か' : '',
    ].filter(Boolean).join('・');
    const memoParts = [$('qlMemo').value.trim(), checkSummary ? `現地:${checkSummary}` : ''].filter(Boolean);

    return {
      id: `${dayObj.dateKey}_${sp.id}_${Date.now()}`,
      date: dayObj.dateKey,
      group: app.groupKey,
      spotId: sp.id,
      spotName: sp.name,
      timeRange: win.short,
      weatherNote: $('quickLogMeta').dataset.weatherSummary || '',
      catches,
      rigsUsed: Array.from(app.qlRigs),
      memo: memoParts.join(' / '),
      _local: true,
    };
  };

  $('btnSaveLogLocal').onclick = () => {
    saveLocalLog(buildEntry());
    $('quickLogModal').classList.remove('open');
    renderAll();
    showToast('釣果ログをこの端末に保存しました！');
  };

  $('btnSaveAndSyncLog').onclick = () => {
    const entry = buildEntry();
    saveLocalLog(entry);
    $('quickLogModal').classList.remove('open');
    renderAll();
    const ctTxt = entry.catches.length ? entry.catches.map((c) => c.fish).join('、') : 'ボウズ・調査';
    const syncPrompt = [
      '以下の釣果ログをスキルと常設SHORE BIボード（fishing_logs.json）に永続記録して！',
      `・日付: ${entry.date}`,
      `・場所: ${entry.spotName} (${entry.spotId} / group:${entry.group})`,
      `・時間帯: ${entry.timeRange}`,
      `・気象: ${entry.weatherNote}`,
      `・釣果: ${ctTxt}`,
      `・仕掛け: ${entry.rigsUsed.join('、') || '未入力'}`,
      `・メモ: ${entry.memo || 'なし'}`,
    ].join('\n');
    copyPrompt(syncPrompt, '💬 釣果ログ同期プロンプト（端末には保存済み）');
  };

  $('quickLogModal').classList.add('open');
}

function renderAll() {
  if (!app.forecast) return;
  renderControls();
  if (app.tab === 'bestofbest' || app.allForecast) renderBestOfBestTab();
  renderCalendarTab();
  renderRankingTab();
  renderOnsiteTab();
  renderIntelTab();
}

// ============================================================================
// Data Loading, PWA & Init
// ============================================================================

async function loadForecast({ forceRefresh = false, fallbackGroup = null, applyUrlDay = false } = {}) {
  if (!app.spotsMaster) {
    $('loadingSpinner').hidden = true;
    $('loadingText').textContent = 'スポット定義を読み込めていません。再試行してください。';
    $('btnRetryLoad').hidden = false;
    return;
  }

  app.isLoading = true;
  $('btnRefresh').disabled = true;
  $('btnRefresh').textContent = '↻ 更新中';

  const hasExisting = !!app.forecast && app.forecast.groupKey === app.groupKey;
  if (!hasExisting) {
    $('loadingState').hidden = false;
    $('loadingSpinner').hidden = false;
    $('btnRetryLoad').hidden = true;
    $('loadingText').textContent = `${app.spotsMaster.groups[app.groupKey].title} の最新14日間予報を取得中...`;
    document.querySelectorAll('.tab-panel').forEach((p) => { p.hidden = true; });
  }
  $('liveStatusText').textContent = '更新中...';

  try {
    const grp = app.spotsMaster.groups[app.groupKey];
    app.forecast = await fetchGroupForecast(app.groupKey, grp, { forceRefresh });

    const jstToday = getJstNowParts().dateKey;
    if (applyUrlDay) {
      const urlDay = new URLSearchParams(window.location.search).get('day');
      if (urlDay) {
        const idx = app.forecast.dates.indexOf(urlDay);
        if (idx >= 0) app.dayIdx = idx;
      }
    } else if (app.forecast.offlineFallback) {
      // Auto-seek to today JST when displaying stale offline cache
      const todayIdx = app.forecast.dates.indexOf(jstToday);
      if (todayIdx >= 0) app.dayIdx = todayIdx;
    }

    if (app.dayIdx >= app.forecast.dates.length) app.dayIdx = 0;

    selectDayAndSpot(app.dayIdx, app.checkSpotId);

    const dot = $('liveStatusDot');
    const banner = $('offlineBanner');
    if (app.forecast.offlineFallback) {
      const expired = !app.forecast.dates.includes(jstToday);
      $('liveStatusText').textContent = `オフライン (${app.forecast.fetchedAtJst}取得分)`;
      if (dot) dot.style.background = 'var(--warning)';
      banner.hidden = false;
      banner.textContent = expired
        ? `⚠ オフラインのため過去のキャッシュ予報（${app.forecast.fetchedAtJst}取得）を表示中です。電波回復後に「↻ 最新」を押してください。`
        : `📡 オフライン表示中（${app.forecast.fetchedAtJst}取得のキャッシュを使用）。現地3点チェック＆30秒ログはそのまま使えます。`;
    } else {
      $('liveStatusText').textContent = `予報 ${app.forecast.fetchedAtJst}更新${app.forecast.fromCache ? '(キャッシュ)' : ''}`;
      if (dot) dot.style.background = 'var(--success)';
      banner.hidden = true;
    }

    $('loadingState').hidden = true;
    renderAll();
    switchTab(app.tab);
  } catch (err) {
    if (fallbackGroup && Object.hasOwn(app.spotsMaster.groups, fallbackGroup)) {
      app.groupKey = fallbackGroup;
      renderControls();
    }
    if (hasExisting) {
      showToast(`更新に失敗しました（既存データを保持）: ${err.message}`);
      $('liveStatusText').textContent = `予報 ${app.forecast.fetchedAtJst}更新`;
    } else {
      $('loadingSpinner').hidden = true;
      $('loadingText').textContent = `予報取得エラー: ${err.message}（電波状況を確認して再試行してください）`;
      $('btnRetryLoad').hidden = false;
      $('liveStatusText').textContent = '取得失敗';
    }
  } finally {
    app.isLoading = false;
    $('btnRefresh').disabled = false;
    $('btnRefresh').textContent = '↻ 最新';
  }
}

function initPwa() {
  if ('serviceWorker' in navigator) {
    const regSw = () => navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    if (document.readyState === 'complete') regSw();
    else window.addEventListener('load', regSw);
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
      if (choice && choice.outcome === 'accepted') installBtn.hidden = true;
    } else {
      showGuideModal();
    }
  };

  $('btnCloseInstallModal').onclick = () => installModal.classList.remove('open');
  installModal.onclick = (e) => { if (e.target === installModal) installModal.classList.remove('open'); };
}

function applyThemeColorMeta(isDark) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', isDark ? '#0a141d' : '#0a6c86');
}

function initTheme() {
  const saved = lsGet('shore_bi_theme');
  const dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('btnTheme').textContent = dark ? '☀ 明るく' : '🌙 暗転';
  applyThemeColorMeta(dark);

  $('btnTheme').onclick = () => {
    const isDark = document.documentElement.dataset.theme === 'dark';
    const next = isDark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    lsSet('shore_bi_theme', next);
    $('btnTheme').textContent = next === 'dark' ? '☀ 明るく' : '🌙 暗転';
    applyThemeColorMeta(next === 'dark');
    if (app.forecast) renderAll();
  };
}

async function init() {
  initTheme();
  initPwa();

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });
  $('btnRefresh').onclick = () => {
    if (app.tab === 'bestofbest') loadAllKantoForecast({ forceRefresh: true });
    else loadForecast({ forceRefresh: true });
  };
  $('btnRetryLoad').onclick = () => {
    if (!app.spotsMaster) init();
    else loadForecast({ forceRefresh: true });
  };

  $('btnCloseModal').onclick = () => $('promptModal').classList.remove('open');
  $('promptModal').onclick = (e) => { if (e.target === $('promptModal')) $('promptModal').classList.remove('open'); };
  $('btnCloseQuickLog').onclick = () => $('quickLogModal').classList.remove('open');
  $('quickLogModal').onclick = (e) => { if (e.target === $('quickLogModal')) $('quickLogModal').classList.remove('open'); };

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $('promptModal').classList.remove('open');
      $('installModal').classList.remove('open');
      $('quickLogModal').classList.remove('open');
    }
  });

  $('btnCopyAgain').onclick = async () => {
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText($('modalTextarea').value);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      $('modalTextarea').focus();
      $('modalTextarea').select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
    }
    if (ok) {
      $('promptModalStatus').textContent = '※ コピーしました！そのままAntigravityへ貼り付けてください';
      showToast('コピーしました！');
    } else {
      $('promptModalStatus').textContent = '※ 自動コピー不可の環境です。テキストを長押しして全選択→コピーしてください';
      showToast('手動でテキストをコピーしてください');
    }
  };

  const fetchJson = (p, fallback) => fetch(p, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : fallback))
    .catch(() => fallback);

  const [spots, logs, tackle, intel] = await Promise.all([
    fetchJson('./data/my_spots.json', null),
    fetchJson('./data/fishing_logs.json', { logs: [] }),
    fetchJson('./data/my_tackle.json', { rods: [], reels: [], rigsAndLures: [], accessories: [] }),
    fetchJson('./data/intel.json', { groups: {} }),
  ]);

  if (!spots || !spots.groups) {
    $('loadingSpinner').hidden = true;
    $('loadingText').textContent = 'スポット設定（data/my_spots.json）の読み込みに失敗しました。通信環境を確認して再試行してください。';
    $('btnRetryLoad').hidden = false;
    $('liveStatusText').textContent = '読込失敗';
    return;
  }

  app.spotsMaster = spots;
  app.logsMaster = logs || { logs: [] };
  app.tackleMaster = tackle || { rods: [], reels: [], rigsAndLures: [], accessories: [] };
  app.intelMaster = intel || { groups: {} };

  const params = new URLSearchParams(window.location.search);
  const savedGroup = lsGet('shore_bi_pref_group');
  const savedFish = lsGet('shore_bi_pref_fish');
  const savedTw = lsGet('shore_bi_pref_tw');
  const savedStart = Number(lsGet('shore_bi_pref_tw_start', '6'));
  const savedEnd = Number(lsGet('shore_bi_pref_tw_end', '12'));

  const reqGroup = params.get('group') || savedGroup || spots.activeGroup || 'oarai';
  app.groupKey = Object.hasOwn(spots.groups, reqGroup) ? reqGroup : Object.keys(spots.groups)[0];

  const grpSpots = spots.groups[app.groupKey]?.spots || [];
  const urlSpot = params.get('spot');
  const savedSpot = params.has('group') && !urlSpot ? 'all' : lsGet(`shore_bi_pref_spot_${app.groupKey}`, 'all');
  const reqSpot = urlSpot || savedSpot || 'all';
  app.spotFilter = reqSpot !== 'all' && grpSpots.some((s) => s.id === reqSpot) ? reqSpot : 'all';
  if (app.spotFilter !== 'all') app.checkSpotId = app.spotFilter;

  const reqFish = params.get('fish') || savedFish || 'bouzu_escape';
  app.fish = (reqFish === 'best' || Object.hasOwn(FISH_MAP, reqFish)) ? reqFish : 'bouzu_escape';

  const clampH = (v, def) => (Number.isFinite(v) ? Math.max(0, Math.min(23, Math.trunc(v))) : def);
  const reqTw = params.get('tw') || savedTw || 'all';
  if (/^\d{1,2}-\d{1,2}$/.test(reqTw)) {
    const [sH, eH] = reqTw.split('-').map(Number);
    app.timeWindow = 'custom';
    app.customStart = clampH(sH, 6);
    app.customEnd = clampH(eH, 12);
  } else if (reqTw === 'custom') {
    app.timeWindow = 'custom';
    app.customStart = clampH(savedStart, 6);
    app.customEnd = clampH(savedEnd, 12);
  } else if (Object.hasOwn(TIME_WINDOWS, reqTw)) {
    app.timeWindow = reqTw;
  } else {
    app.timeWindow = 'all';
  }

  const reqTab = params.get('tab');
  if (['bestofbest', 'calendar', 'ranking', 'onsite', 'intel'].includes(reqTab)) app.tab = reqTab;

  renderControls();
  if (app.tab === 'bestofbest') {
    loadAllKantoForecast({ forceRefresh: false });
  }
  await loadForecast({ forceRefresh: false, applyUrlDay: true });
}

init();
