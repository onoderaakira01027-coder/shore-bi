/**
 * SHORE BI v6.0 Browser Scoring & Live Open-Meteo Engine
 * - Directional wave/swell attenuation, wind gusts, air/feels-like temp, NOAA-grade sunrise/sunset
 * - 72h decayed cumulative rain + upstream river-mouth flood/turbidity check
 * - Absolute tide height, high/low extrema, rising/falling direction, slack-to-flow transitions
 * - 3-tier seasonal curves (peak/shoulder/off), seasonal bouzu_escape calibration, night moon weights
 * - Compact localStorage caching with JST date + spot signature validation & offline fallback
 */

export const FISH_MASTERS = [
  { id: 'bouzu_escape', name: '★ ボウズ逃れ（五目エサ）', short: '五目エサ', isMetaMode: true, w: { tide: 0.55, mazume: 1.0, pressure: 0.4, wave: 1.3, turb: 0.75, temp: 0.85, wind: 1.4, moon: 0.1 }, dayB: 10, mazB: 14, nightB: 2, prefT: ['pier', 'bay'], temp: [14, 24], peak: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], shoulder: [], offMult: 1.0, gear: '①足元胴突き(ハリス1.5〜2号＋オモリ3〜5号＋青イソメ/サバ切身) ②ちょい投げ(オモリ5〜8号＋キス針7号) ③サビキ4〜5号＋チューブアミ姫' },
  { id: 'aji', name: 'アジ', short: 'アジ', w: { tide: 1.1, mazume: 1.6, pressure: 0.7, wave: 0.6, turb: 1.0, temp: 0.9, wind: 1.3, moon: 0.5 }, dayB: -6, mazB: 16, nightB: 12, prefT: ['pier', 'bay'], temp: [14, 25], peak: [5, 6, 7, 9, 10, 11], shoulder: [4, 8, 12], offMult: 0.38, moonPref: 'dark', gear: 'サビキ釣り（4〜6号・アミ姫） or アジング1gジグ単' },
  { id: 'mebaru', name: 'メバル・カサゴ（根魚）', short: '根魚', w: { tide: 1.0, mazume: 1.0, pressure: 0.7, wave: 0.9, turb: 1.1, temp: 0.9, wind: 1.4, moon: 0.7 }, dayB: -14, mazB: 10, nightB: 18, prefT: ['rock', 'pier', 'bay'], temp: [9, 19], peak: [12, 1, 2, 3, 4, 5], shoulder: [10, 11, 6], offMult: 0.42, moonPref: 'dark', gear: '胴突きブラクリ（青イソメ） or 1〜2gジグヘッドワーム' },
  { id: 'hirame', name: 'ヒラメ', short: 'ヒラメ', w: { tide: 1.0, mazume: 1.3, pressure: 0.9, wave: 1.0, turb: 1.3, temp: 1.1, wind: 1.0, moon: 0.3 }, dayB: 2, mazB: 14, nightB: -26, prefT: ['surf', 'pier'], temp: [13, 22], peak: [10, 11, 12, 4, 5], shoulder: [1, 2, 3, 6, 9], offMult: 0.38, gear: 'ミノー120mm / 20〜30gシンペン・ジグヘッドワーム' },
  { id: 'seabass', name: 'スズキ（シーバス）', short: 'スズキ', w: { tide: 1.4, mazume: 1.2, pressure: 1.0, wave: 0.9, turb: 0.4, temp: 0.9, wind: 0.8, moon: 0.6 }, dayB: -8, mazB: 12, nightB: 14, prefT: ['bay', 'surf', 'pier'], temp: [12, 24], peak: [4, 5, 6, 9, 10, 11], shoulder: [3, 7, 8, 12], offMult: 0.58, moonPref: 'dark', gear: '9〜12cmフローティングミノー / バイブレーション' },
  { id: 'black_bream', name: 'クロダイ', short: 'クロダイ', w: { tide: 1.2, mazume: 0.9, pressure: 1.0, wave: 0.6, turb: 0.3, temp: 1.0, wind: 0.8, moon: 0.4 }, dayB: 6, mazB: 10, nightB: 2, prefT: ['bay', 'pier', 'rock'], temp: [14, 26], peak: [3, 4, 5, 6, 7, 8, 9, 10], shoulder: [11, 2], offMult: 0.45, gear: 'ウキフカセ / ヘチ落とし込み / フリーリグ5〜7g' },
  { id: 'blue_runner', name: '青物（イナダ・サバ）', short: '青物', w: { tide: 1.2, mazume: 1.6, pressure: 0.8, wave: 0.8, turb: 1.2, temp: 1.0, wind: 0.9, moon: 0.4 }, dayB: 4, mazB: 18, nightB: -28, prefT: ['pier', 'surf', 'rock'], temp: [16, 26], peak: [9, 10, 11], shoulder: [5, 6, 7, 8, 12], offMult: 0.35, gear: '20〜40gメタルジグ / 弓角 / 飲ませ釣り' },
  { id: 'magochi', name: 'マゴチ', short: 'マゴチ', w: { tide: 1.0, mazume: 1.0, pressure: 0.8, wave: 0.9, turb: 1.0, temp: 1.2, wind: 0.9, moon: 0.3 }, dayB: 10, mazB: 10, nightB: -24, prefT: ['surf', 'bay', 'pier'], temp: [18, 28], peak: [6, 7, 8, 9], shoulder: [5, 10, 11], offMult: 0.35, gear: '20gジグヘッド＋シャッドテールワーム（底トントン）' },
  { id: 'bigfin_squid', name: 'アオリイカ', short: 'アオリイカ', w: { tide: 1.1, mazume: 1.3, pressure: 0.8, wave: 1.0, turb: 1.9, temp: 1.3, wind: 1.6, moon: 1.3 }, dayB: 0, mazB: 14, nightB: 8, prefT: ['rock', 'pier'], temp: [16, 26], peak: [4, 5, 6, 9, 10, 11], shoulder: [3, 7, 12], offMult: 0.35, moonPref: 'full', gear: 'エギ2.5〜3.5号（秋2.5〜3号／春3.5号）' },
  { id: 'hairtail', name: 'タチウオ', short: 'タチウオ', w: { tide: 1.0, mazume: 1.5, pressure: 0.8, wave: 0.8, turb: 1.1, temp: 1.1, wind: 1.0, moon: 0.8 }, dayB: -38, mazB: 18, nightB: 12, prefT: ['pier', 'bay', 'surf'], temp: [15, 24], peak: [8, 9, 10, 11], shoulder: [7, 12], offMult: 0.35, moonPref: 'full', gear: 'テンヤ＋キビナゴ / ワインド（ワイヤーリーダー推奨）' },
  { id: 'blackfin_seabass', name: 'ヒラスズキ', short: 'ヒラスズキ', w: { tide: 1.0, mazume: 1.3, pressure: 0.9, wave: 1.7, turb: 0.9, temp: 1.0, wind: 0.6, moon: 0.4 }, dayB: 0, mazB: 14, nightB: -10, prefT: ['rock', 'surf'], temp: [13, 22], peak: [11, 12, 1, 2, 3, 4], shoulder: [5, 10], offMult: 0.38, sarashi: true, gear: '120〜140mmリップレスミノー（磯スパイク＆救命胴衣必須）' },
];

export const FISH_MAP = Object.fromEntries(FISH_MASTERS.map((f) => [f.id, f]));

const AREA_PRESENCE = {
  south_boso:     { bouzu_escape: 1.0, hirame: 0.9, magochi: 0.8, blue_runner: 1.0, seabass: 0.8, blackfin_seabass: 1.0, aji: 1.0, mebaru: 1.0, black_bream: 1.0, bigfin_squid: 1.0, hairtail: 0.6 },
  sotobo:         { bouzu_escape: 1.0, hirame: 0.9, magochi: 0.7, blue_runner: 1.0, seabass: 0.8, blackfin_seabass: 1.0, aji: 1.0, mebaru: 1.0, black_bream: 1.0, bigfin_squid: 1.0, hairtail: 0.5 },
  uchibo:         { bouzu_escape: 1.0, hirame: 0.5, magochi: 0.85, blue_runner: 0.85, seabass: 0.9, blackfin_seabass: 0.2, aji: 1.0, mebaru: 1.0, black_bream: 1.0, bigfin_squid: 0.85, hairtail: 0.8 },
  ibaraki_oarai:  { bouzu_escape: 1.0, hirame: 1.0, magochi: 1.0, blue_runner: 0.9, seabass: 1.0, blackfin_seabass: 0.1, aji: 1.0, mebaru: 1.0, black_bream: 0.9, bigfin_squid: 0.2, hairtail: 0.3 },
  ibaraki_hitachi:{ bouzu_escape: 1.0, hirame: 1.0, magochi: 0.9, blue_runner: 0.85, seabass: 0.9, blackfin_seabass: 0.05, aji: 1.0, mebaru: 1.0, black_bream: 0.85, bigfin_squid: 0.1, hairtail: 0.2 },
  kashima_choshi: { bouzu_escape: 1.0, hirame: 1.0, magochi: 1.0, blue_runner: 0.9, seabass: 1.0, blackfin_seabass: 0.1, aji: 1.0, mebaru: 1.0, black_bream: 0.8, bigfin_squid: 0.2, hairtail: 0.3 },
  kujukuri:       { bouzu_escape: 1.0, hirame: 1.0, magochi: 1.0, blue_runner: 0.85, seabass: 1.0, blackfin_seabass: 0.1, aji: 0.9, mebaru: 0.75, black_bream: 0.9, bigfin_squid: 0.2, hairtail: 0.4 },
  tokyo_bay_in:   { bouzu_escape: 1.0, hirame: 0.2, magochi: 0.9, blue_runner: 0.6, seabass: 1.0, blackfin_seabass: 0.0, aji: 1.0, mebaru: 0.9, black_bream: 1.0, bigfin_squid: 0.0, hairtail: 0.8 },
  yokosuka:       { bouzu_escape: 1.0, hirame: 0.4, magochi: 0.7, blue_runner: 0.9, seabass: 0.9, blackfin_seabass: 0.2, aji: 1.0, mebaru: 1.0, black_bream: 1.0, bigfin_squid: 0.7, hairtail: 0.9 },
  miura:          { bouzu_escape: 1.0, hirame: 0.5, magochi: 0.6, blue_runner: 0.9, seabass: 0.8, blackfin_seabass: 0.9, aji: 0.9, mebaru: 1.0, black_bream: 1.0, bigfin_squid: 1.0, hairtail: 0.5 },
  shonan_seisho:  { bouzu_escape: 1.0, hirame: 1.0, magochi: 1.0, blue_runner: 1.0, seabass: 0.9, blackfin_seabass: 0.5, aji: 0.8, mebaru: 0.7, black_bream: 0.7, bigfin_squid: 0.7, hairtail: 0.7 },
  default:        { bouzu_escape: 1.0, hirame: 0.8, magochi: 0.8, blue_runner: 0.9, seabass: 0.9, blackfin_seabass: 0.5, aji: 0.9, mebaru: 0.9, black_bream: 0.9, bigfin_squid: 0.7, hairtail: 0.7 },
};

const WAVE_PEN_MULT = { surf: 1.0, rock: 1.25, pier: 0.9, bay: 0.55 };
const TURB_PEN_MULT = { bay: 1.4, surf: 1.2, pier: 1.0, rock: 0.7 };
export const PT_LABELS = { surf: 'サーフ', rock: '地磯', pier: '堤防・桟橋', bay: '内湾・河口' };
export const BEARING_LABELS = { 0: '北向き', 45: '北東向き', 90: '東向き', 135: '南東向き', 180: '南向き', 225: '南西向き', 270: '西向き', 315: '北西向き' };

export function weatherInfo(code) {
  const c = Number(code ?? 1);
  if (c === 0) return { icon: '☀', label: '快晴' };
  if (c <= 2) return { icon: '🌤', label: '晴れ' };
  if (c === 3) return { icon: '☁', label: '曇り' };
  if (c === 45 || c === 48) return { icon: '🌫', label: '霧' };
  if (c >= 51 && c <= 57) return { icon: '🌦', label: '小雨' };
  if (c >= 61 && c <= 67) return { icon: '🌧', label: '雨' };
  if (c >= 71 && c <= 77) return { icon: '❄', label: '雪' };
  if (c >= 80 && c <= 82) return { icon: '🌧', label: 'にわか雨' };
  if (c >= 95) return { icon: '⛈', label: '雷雨' };
  return { icon: '⛅', label: 'くもり' };
}

const DEG = Math.PI / 180;
const normDeg = (d) => ((d % 360) + 360) % 360;
export const angDiff = (a, b) => {
  const d = Math.abs(normDeg(a) - normDeg(b));
  return d > 180 ? 360 - d : d;
};
const windDirJa = (d) => ['北', '北東', '東', '南東', '南', '南西', '西', '北西'][Math.round(normDeg(d) / 45) % 8];

function inDegRanges(deg, ranges) {
  if (!Array.isArray(ranges) || ranges.length === 0) return false;
  const w = normDeg(deg);
  return ranges.some(([min, max]) => w >= min && w <= max);
}

function isWaveExposed(waveDir, spot) {
  if (waveDir === null || waveDir === undefined) return false;
  if (Array.isArray(spot.waveExposedRanges) && spot.waveExposedRanges.length > 0) {
    return inDegRanges(waveDir, spot.waveExposedRanges);
  }
  return angDiff(waveDir, spot.castBearing) <= 65;
}

// ============================================================================
// Tide & NOAA-Grade Sunrise/Sunset
// ============================================================================

function moonAgeAt(ms) {
  const days = (ms - Date.UTC(2000, 0, 6, 18, 14, 0)) / 86400000;
  return ((days % 29.530588853) + 29.530588853) % 29.530588853;
}

function tideNameFromMoon(age) {
  const r = Math.round(age) % 30;
  if ([0, 1, 2, 14, 15, 16, 29].includes(r)) return '大潮';
  if ([3, 4, 5, 6, 12, 13, 17, 18, 19, 20, 27, 28].includes(r)) return '中潮';
  if ([7, 8, 9, 21, 22, 23].includes(r)) return '小潮';
  if ([10, 24].includes(r)) return '長潮';
  return '若潮';
}

export function tideHeight(ms, h) {
  const d = (ms - Date.UTC(2000, 0, 1, 12, 0, 0)) / 86400000;
  const s = normDeg(218.3164 + 13.176396 * d);
  const hl = normDeg(280.4665 + 0.985647 * d);
  const jstH = ((ms + 9 * 3600000) % 86400000) / 3600000;
  const T = normDeg((jstH - 12) * 15);
  return h.meanCm
    + h.m2Amp * Math.cos((2 * T + 2 * hl - 2 * s - h.m2Lag) * DEG)
    + h.s2Amp * Math.cos((2 * T - h.s2Lag) * DEG)
    + h.k1Amp * Math.cos((T + hl - 90 - h.k1Lag) * DEG)
    + h.o1Amp * Math.cos((T + hl - 2 * s + 90 - h.o1Lag) * DEG);
}

function fmtHourDecimal(hrDec) {
  const totalMin = Math.round(hrDec * 60);
  const h = Math.floor(totalMin / 60) % 24;
  const m = ((totalMin % 60) + 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function sunTimesJst(dateKey, lat = 35.6, lon = 140.2) {
  const [y, m, day] = dateKey.split('-').map(Number);
  const doy = Math.floor((Date.UTC(y, m - 1, day) - Date.UTC(y, 0, 0)) / 86400000);
  const gamma = ((2 * Math.PI) / 365) * (doy - 1);
  // NOAA equation of time (minutes) & declination (radians)
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
  const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
  const zenith = 90.833 * DEG; // includes standard refraction & solar radius
  const cosH = Math.max(-0.99, Math.min(0.99, (Math.cos(zenith) / (Math.cos(lat * DEG) * Math.cos(decl))) - Math.tan(lat * DEG) * Math.tan(decl)));
  const haDeg = Math.acos(cosH) / DEG;
  const solarNoonMin = 720 - 4 * lon - eqTime + 540; // JST = UTC+9 (+540 min)
  const sunrise = (solarNoonMin - 4 * haDeg) / 60;
  const sunset = (solarNoonMin + 4 * haDeg) / 60;
  return {
    sunrise,
    sunset,
    sunriseStr: fmtHourDecimal(sunrise),
    sunsetStr: fmtHourDecimal(sunset),
  };
}

function calcTideExtremaForDay(dateKey, harm) {
  const baseMs = new Date(`${dateKey}T00:00:00+09:00`).getTime();
  const stepMin = 15;
  const samples = [];
  for (let m = -stepMin; m <= 1440 + stepMin; m += stepMin) {
    samples.push({ m, cm: tideHeight(baseMs + m * 60000, harm) });
  }
  const extrema = [];
  for (let i = 1; i < samples.length - 1; i++) {
    const prev = samples[i - 1].cm;
    const cur = samples[i].cm;
    const next = samples[i + 1].cm;
    const m = samples[i].m;
    if (m < 0 || m >= 1440) continue;
    if (cur >= prev && cur > next) {
      extrema.push({ type: 'high', time: fmtHourDecimal(m / 60), cm: Math.round(cur) });
    } else if (cur <= prev && cur < next) {
      extrema.push({ type: 'low', time: fmtHourDecimal(m / 60), cm: Math.round(cur) });
    }
  }
  return extrema;
}

function calcTide(ms, dateKey, hour, harm, sunOverride, lat, lon) {
  const cur = tideHeight(ms, harm);
  const rate = tideHeight(ms + 1800000, harm) - tideHeight(ms - 1800000, harm);
  const prevRate = tideHeight(ms - 1800000, harm) - tideHeight(ms - 5400000, harm);
  const dir = Math.abs(rate) < 3.5 ? 'slack' : rate > 0 ? 'rising' : 'falling';
  const wasSlackPrev = Math.abs(prevRate) < 3.5;
  const isFlowStart = dir !== 'slack' && wasSlackPrev;
  const maxR = Math.max(20, (harm.m2Amp + harm.s2Amp) * 0.52);
  const normRate = Math.min(1, Math.abs(rate) / maxR);
  const age = moonAgeAt(ms);
  const sun = sunOverride || sunTimesJst(dateKey, lat, lon);
  const isM = Math.abs(hour + 0.5 - sun.sunrise) <= 1.25;
  const isE = Math.abs(hour + 0.5 - sun.sunset) <= 1.25;
  const isDay = hour + 0.5 >= sun.sunrise + 0.9 && hour + 0.5 <= sun.sunset - 0.9;
  const isNight = !isDay && !isM && !isE;
  return {
    tideHeightCm: Math.round(cur * 10) / 10,
    tideRateCmPerHr: Math.round(rate * 10) / 10,
    tideDirection: dir,
    isTide3to7: dir !== 'slack' && normRate >= 0.48,
    isFlowStart,
    moonAge: Math.round(age * 10) / 10,
    tideName: tideNameFromMoon(age),
    isM, isE, isDay, isNight,
    sunriseStr: sun.sunriseStr,
    sunsetStr: sun.sunsetStr,
  };
}

// ============================================================================
// Resilient Fetch with Timeout & 1x Backoff Retry
// ============================================================================

async function fetchJsonWithRetry(url, timeoutMs = 12000) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (res.ok) return await res.json();
        if ((res.status === 429 || res.status >= 500) && attempt === 0) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
        throw new Error(`HTTP ${res.status}`);
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      lastErr = err;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw lastErr || new Error('Network error');
}

function parseIsoHourDecimal(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return null;
  const m = isoStr.match(/T(\d{2}):(\d{2})/);
  if (!m) return null;
  return Number(m[1]) + Number(m[2]) / 60;
}

function buildUpstreamRainMapFromJson(uj) {
  const times = uj?.hourly?.time || [];
  const prec = uj?.hourly?.precipitation || [];
  const map = new Map();
  for (let i = 0; i < times.length; i++) {
    let d72 = 0;
    for (let k = Math.max(0, i - 71); k <= i; k++) {
      const age = i - k;
      const w = age < 24 ? 1.0 : age < 48 ? 0.6 : 0.3;
      d72 += Number(prec[k] ?? 0) * w;
    }
    map.set(times[i], Math.round(d72 * 10) / 10);
  }
  return map;
}

async function fetchUpstreamRainMap(upstreamCfg) {
  if (!upstreamCfg) return null;
  const uUrl = `https://api.open-meteo.com/v1/forecast?latitude=${upstreamCfg.lat.toFixed(4)}&longitude=${upstreamCfg.lon.toFixed(4)}&hourly=precipitation&timezone=Asia%2FTokyo&past_days=3&forecast_days=15`;
  try {
    const uj = await fetchJsonWithRetry(uUrl, 9000);
    return buildUpstreamRainMapFromJson(uj);
  } catch {
    return null;
  }
}

async function fetchOpenMeteoBatch(endpoint, coords, queryParams, { chunkSize = 30, timeoutMs = 15000 } = {}) {
  if (!coords.length) return [];
  const chunks = [];
  for (let i = 0; i < coords.length; i += chunkSize) {
    chunks.push(coords.slice(i, i + chunkSize));
  }
  const chunkResults = await Promise.all(chunks.map(async (chunk) => {
    const lats = chunk.map((c) => c.lat.toFixed(4)).join(',');
    const lons = chunk.map((c) => c.lon.toFixed(4)).join(',');
    const url = `${endpoint}?latitude=${lats}&longitude=${lons}&${queryParams}`;
    const json = await fetchJsonWithRetry(url, timeoutMs);
    const arr = Array.isArray(json) ? json : [json];
    return chunk.map((_, idx) => arr[idx] || null);
  }));
  return chunkResults.flat();
}

async function fetchSpotHours(spot, tidePort, todayDateKey, upstreamRainMap) {
  const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${spot.lat.toFixed(4)}&longitude=${spot.lon.toFixed(4)}&hourly=temperature_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl,precipitation,cloud_cover,weather_code&daily=sunrise,sunset&wind_speed_unit=ms&timezone=Asia%2FTokyo&past_days=3&forecast_days=15`;
  const mLat = spot.marineLat ?? spot.lat;
  const mLon = spot.marineLon ?? spot.lon;
  const mUrl = `https://marine-api.open-meteo.com/v1/marine?latitude=${mLat.toFixed(4)}&longitude=${mLon.toFixed(4)}&hourly=wave_height,wave_direction,swell_wave_height,swell_wave_period,swell_wave_direction,sea_surface_temperature&timezone=Asia%2FTokyo&past_days=2&forecast_days=8`;

  const [wj, mj] = await Promise.all([
    fetchJsonWithRetry(wUrl),
    fetchJsonWithRetry(mUrl).catch(() => null),
  ]);

  return buildSpotHoursFromJson(spot, wj, mj, tidePort, todayDateKey, upstreamRainMap);
}

function buildSpotHoursFromJson(spot, wj, mj, tidePort, todayDateKey, upstreamRainMap) {
  if (!wj || !wj.hourly?.time?.length) return [];
  const times = wj.hourly.time;
  const mIdx = new Map();
  (mj?.hourly?.time || []).forEach((t, i) => mIdx.set(t, i));

  // Build exact sunrise/sunset lookup from Open-Meteo daily
  const sunMap = new Map();
  const dTimes = wj.daily?.time || [];
  const dRise = wj.daily?.sunrise || [];
  const dSet = wj.daily?.sunset || [];
  for (let i = 0; i < dTimes.length; i++) {
    const sr = parseIsoHourDecimal(dRise[i]);
    const ss = parseIsoHourDecimal(dSet[i]);
    if (sr !== null && ss !== null) {
      sunMap.set(dTimes[i], {
        sunrise: sr,
        sunset: ss,
        sunriseStr: dRise[i].slice(11, 16),
        sunsetStr: dSet[i].slice(11, 16),
      });
    }
  }

  let start = times.findIndex((t) => t.startsWith(todayDateKey + 'T00:00'));
  if (start < 0) start = Math.max(0, times.length - 336);
  const end = Math.min(times.length, start + 336);

  const aTmp = wj.hourly.temperature_2m || [];
  const fTmp = wj.hourly.apparent_temperature || [];
  const wSpd = wj.hourly.wind_speed_10m || [];
  const wGst = wj.hourly.wind_gusts_10m || [];
  const wDir = wj.hourly.wind_direction_10m || [];
  const pMsl = wj.hourly.pressure_msl || [];
  const prec = wj.hourly.precipitation || [];
  const cld = wj.hourly.cloud_cover || [];
  const wcd = wj.hourly.weather_code || [];

  const mWav = mj?.hourly?.wave_height || [];
  const mWDir = mj?.hourly?.wave_direction || [];
  const mSH = mj?.hourly?.swell_wave_height || [];
  const mSwl = mj?.hourly?.swell_wave_period || [];
  const mSDir = mj?.hourly?.swell_wave_direction || [];
  const mTmp = mj?.hourly?.sea_surface_temperature || [];

  let lastValidSeaTemp = null;
  const rows = [];

  for (let i = start; i < end; i++) {
    const t = times[i];
    const ms = new Date(`${t}:00+09:00`).getTime();
    const dateKey = t.slice(0, 10);
    const hour = Number(t.slice(11, 13));
    const month = Number(t.slice(5, 7));

    // 72h decayed cumulative rain + local 24h
    let p24 = 0;
    let p72Decayed = 0;
    for (let k = Math.max(0, i - 71); k <= i; k++) {
      const age = i - k;
      const val = Number(prec[k] ?? 0);
      if (age < 24) p24 += val;
      p72Decayed += val * (age < 24 ? 1.0 : age < 48 ? 0.6 : 0.3);
    }
    const upstreamRain72 = (spot.estuary && upstreamRainMap && upstreamRainMap.has(t)) ? upstreamRainMap.get(t) : 0;
    const effRain72 = Math.round(Math.max(p72Decayed, upstreamRain72) * 10) / 10;

    const mi = mIdx.get(t);
    const rw = mi !== undefined && mWav[mi] != null ? Number(mWav[mi]) : null;
    const wDirOcean = mi !== undefined && mWDir[mi] != null ? Number(mWDir[mi]) : null;
    const sH = mi !== undefined && mSH[mi] != null ? Number(mSH[mi]) : null;
    const rs = mi !== undefined && mSwl[mi] != null ? Number(mSwl[mi]) : null;
    const sDir = mi !== undefined && mSDir[mi] != null ? Number(mSDir[mi]) : null;
    const rt = mi !== undefined && mTmp[mi] != null ? Number(mTmp[mi]) : null;
    if (rt !== null) lastValidSeaTemp = rt;

    let t24 = null;
    if (rt !== null && i >= 24) {
      const pi = mIdx.get(times[i - 24]);
      if (pi !== undefined && mTmp[pi] != null) t24 = Math.round((rt - Number(mTmp[pi])) * 10) / 10;
    }

    const rawWind = Math.round(Number(wSpd[i] ?? 0) * 10) / 10;
    const windGust = Math.round(Number(wGst[i] ?? rawWind * 1.3) * 10) / 10;
    const windDir = Math.round(Number(wDir[i] ?? 0));
    const sheltered = inDegRanges(windDir, spot.windShelterRanges);
    const wFactor = spot.windShelterFactor ?? 0.72;
    const effWind = Math.round((sheltered ? rawWind * wFactor : rawWind) * 10) / 10;

    // Directional wave/swell attenuation
    const waveExposed = isWaveExposed(wDirOcean ?? sDir, spot);
    const swellExposed = isWaveExposed(sDir ?? wDirOcean, spot);
    const appliedWaveFactor = waveExposed
      ? Math.max(spot.waveShelterFactor ?? 1.0, spot.pointType === 'bay' ? 0.65 : 0.92)
      : (spot.waveShelterFactor ?? 1.0);
    const effWave = rw !== null ? Math.round(rw * appliedWaveFactor * 100) / 100 : null;
    const effSwellH = sH !== null ? Math.round(sH * (swellExposed ? Math.max(spot.waveShelterFactor ?? 1.0, 0.92) : (spot.waveShelterFactor ?? 1.0)) * 100) / 100 : effWave;

    let onshoreBait = false;
    if (i >= 18 && rawWind <= 6.5) {
      let c = 0;
      for (let k = Math.max(0, i - 24); k <= i - 6; k++) {
        const s = Number(wSpd[k] ?? 0);
        const d = Number(wDir[k] ?? 0);
        if (s >= 4.0 && s <= 9.5 && angDiff(d, spot.castBearing) <= 55) c++;
      }
      onshoreBait = c >= 4;
    }

    const dayIndex = Math.floor((i - start) / 24);
    const forecastTier = dayIndex >= 7 ? 'week2' : 'week1';
    const tide = calcTide(ms, dateKey, hour, tidePort, sunMap.get(dateKey), spot.lat, spot.lon);

    rows.push({
      index: rows.length,
      dayIndex,
      forecastTier,
      dateKey,
      hour,
      month,
      airTemp: aTmp[i] != null ? Math.round(Number(aTmp[i]) * 10) / 10 : null,
      feelsLike: fTmp[i] != null ? Math.round(Number(fTmp[i]) * 10) / 10 : null,
      rawWind,
      windGust,
      effWind,
      windDir,
      windSheltered: sheltered,
      pressureMsl: Math.round(Number(pMsl[i] ?? 1013) * 10) / 10,
      pressureChange3h: Math.round((Number(pMsl[i] ?? 1013) - Number(pMsl[Math.max(0, i - 3)] ?? 1013)) * 10) / 10,
      precip1h: Math.round(Number(prec[i] ?? 0) * 10) / 10,
      precip24h: Math.round(p24 * 10) / 10,
      effRain72,
      upstreamRain72,
      cloudCover: Math.round(Number(cld[i] ?? 40)),
      weatherCode: Number(wcd[i] ?? 1),
      rawWave: rw !== null ? Math.round(rw * 100) / 100 : null,
      effWave,
      waveDir: wDirOcean !== null ? Math.round(wDirOcean) : null,
      waveExposed,
      swellHeight: sH !== null ? Math.round(sH * 100) / 100 : null,
      effSwellH,
      swellPeriod: rs !== null ? Math.round(rs * 10) / 10 : null,
      swellExposed,
      seaTemp: rt !== null ? Math.round(rt * 10) / 10 : null,
      seaTempEstimate: rt !== null ? Math.round(rt * 10) / 10 : (lastValidSeaTemp !== null ? Math.round(lastValidSeaTemp * 10) / 10 : null),
      seaTempChange24h: t24,
      waveMissing: rw === null,
      onshoreBait,
      ...tide,
    });
  }
  return rows;
}

// ============================================================================
// Safety Evaluation & v6.0 Pinpoint Scoring Engine
// ============================================================================

function evalSafety(env, spot) {
  const out = [];
  const isW2 = env.forecastTier === 'week2';

  // Wind & Gust safety (rawWind & gusts cannot be bypassed by windShelter!)
  if (env.rawWind >= 13 || env.effWind >= 11.5 || env.windGust >= 18) {
    out.push({ sev: 'danger', label: '暴風警報級', metric: `外気${env.rawWind}m/突風${env.windGust}m` });
  } else if (env.rawWind >= 10 || env.effWind >= 8.5 || env.windGust >= 14) {
    out.push({ sev: 'warning', label: '強風・突風注意', metric: `実効${env.effWind}m/突風${env.windGust}m` });
  }

  // Only flag missing wave height (not null swellPeriod alone)
  if (!isW2 && env.waveMissing) {
    out.push({ sev: 'warning', label: '波高データ欠損', metric: '気象庁予報要確認' });
  }

  if (env.effWave !== null) {
    const dangerWave = spot.pointType === 'rock' ? 1.8 : spot.pointType === 'surf' ? 2.2 : 2.5;
    const warnWave = spot.pointType === 'rock' ? 1.3 : spot.pointType === 'surf' ? 1.6 : 2.0;
    if (env.effWave >= dangerWave || (env.rawWave !== null && env.rawWave >= 3.2)) {
      out.push({ sev: 'danger', label: '高波危険', metric: `実効${env.effWave}m (沖${env.rawWave}m)` });
    } else if (env.effWave >= warnWave) {
      out.push({ sev: 'warning', label: '波高注意', metric: `実効${env.effWave}m${env.waveExposed ? '・正面波' : ''}` });
    }
    // Rock high-tide + wave submergence check
    if (spot.pointType === 'rock' && env.tideHeightCm >= 140 && env.effWave >= 1.1) {
      out.push({ sev: 'warning', label: '満潮波被り注意', metric: `潮位${Math.round(env.tideHeightCm)}cm/波${env.effWave}m` });
    }
  }

  // Long-period swell check (use exposed raw swell height when facing swell)
  const checkSwellH = env.swellExposed ? Math.max(env.effSwellH ?? 0, env.swellHeight ?? env.rawWave ?? 0) : (env.effSwellH ?? env.effWave ?? 0);
  if (env.swellPeriod !== null && env.swellPeriod >= 11 && checkSwellH >= 1.0) {
    out.push({
      sev: spot.pointType === 'rock' ? 'danger' : 'warning',
      label: '長周期うねり',
      metric: `${env.swellPeriod}s / ${checkSwellH.toFixed(1)}m${env.swellExposed ? '正面' : ''}`,
    });
  }

  // Upstream river flood / severe water-turbidity check
  if (spot.estuary && env.effRain72 >= 50) {
    out.push({ sev: 'danger', label: '河川増水・水潮危険', metric: `流域72h雨${env.effRain72}mm` });
  } else if (spot.estuary && env.effRain72 >= 28) {
    out.push({ sev: 'warning', label: '河口濁り・増水注意', metric: `流域72h雨${env.effRain72}mm` });
  }

  // Storm / Rain
  if ([95, 96, 99].includes(env.weatherCode)) out.push({ sev: 'danger', label: '雷雨危険', metric: '即撤退' });
  else if (env.precip1h >= 5) out.push({ sev: 'warning', label: '強雨', metric: `${env.precip1h}mm/h` });

  // Extreme cold / heat advisory (non-penalizing or mild safety notice)
  if (env.feelsLike !== null && env.feelsLike <= 1) {
    out.push({ sev: 'info', label: '極寒・防寒必須', metric: `体感${env.feelsLike}℃` });
  } else if (env.feelsLike !== null && env.feelsLike >= 34) {
    out.push({ sev: 'warning', label: '猛暑・熱中症警戒', metric: `体感${env.feelsLike}℃` });
  }

  return out;
}

function getBouzuTempBand(month) {
  if ([12, 1, 2, 3].includes(month)) return [11, 20];
  if ([7, 8].includes(month)) return [18, 27];
  return [14, 24];
}

function scoreFishAtHour(env, spot, areaId, fish) {
  const presenceMap = AREA_PRESENCE[areaId] || AREA_PRESENCE.default;
  const pArea = presenceMap[fish.id] ?? 0.5;
  if (pArea === 0) return { fishId: fish.id, score: 0, rank: '対象外' };

  const pt = spot.pointType;
  const isW2 = env.forecastTier === 'week2';
  const windRel = angDiff(env.windDir, spot.castBearing);

  // Group A: Tide (flow + direction + slack-to-flow + absolute height), Time-of-day, Pressure
  let gA = 0;
  let tideFlow = env.isTide3to7 ? 10 : env.tideDirection === 'slack' ? -6 : 4;
  if (env.isFlowStart) tideFlow += 3; // 潮止まり→動き出しボーナス
  if (pt === 'bay' && env.tideDirection === 'falling' && ['seabass', 'hirame', 'magochi'].includes(fish.id)) {
    tideFlow += 3; // 河口の下げ潮ベイト払い出し優位
  }
  if ((pt === 'surf' || pt === 'pier') && env.tideHeightCm < 25) {
    tideFlow -= 3; // 大潮干潮シャロー干上がり減点
  }
  const tideRange = env.tideName === '大潮' ? 4 : env.tideName === '中潮' ? 3 : env.tideName === '小潮' ? -2 : 0;
  gA += (tideFlow + tideRange) * fish.w.tide;

  let tod = 0;
  const isWinter = [12, 1, 2].includes(env.month);
  const isMidSummer = [7, 8].includes(env.month);
  if (fish.id === 'bouzu_escape' && isWinter) {
    if (env.isE) tod = 18;
    else if (env.isM) tod = 15;
    else if (env.hour >= 17 && env.hour <= 20) tod = 10;
    else if (env.isDay) tod = 2;
    else tod = 0;
  } else if (fish.id === 'bouzu_escape' && isMidSummer) {
    if (env.isM || env.isE) tod = 16;
    else if (env.isDay && env.hour >= 11 && env.hour <= 15) tod = 4;
    else if (env.isDay) tod = 10;
    else tod = 5;
  } else if (fish.id === 'bigfin_squid') {
    const isAutumnSquid = [9, 10, 11].includes(env.month);
    if (env.isM || env.isE) tod = isAutumnSquid ? 15 : 16;
    else if (env.isDay) tod = isAutumnSquid ? 5 : -3;
    else tod = isAutumnSquid ? 7 : 12;
  } else {
    if (env.isM || env.isE) tod = fish.mazB;
    else if (env.isDay) tod = fish.dayB;
    else tod = fish.nightB;
  }
  gA += tod * (env.isM || env.isE ? fish.w.mazume : 1.0);

  let pres = 0;
  if (env.pressureChange3h <= -2.0) pres = 6;
  else if (env.pressureChange3h <= -0.8) pres = 3;
  else if (env.pressureChange3h >= 2.0) pres = -3;
  gA += pres * fish.w.pressure;

  // Group B: Wave, 72h Decayed Turbidity, Sea Temp (with W2 carry-forward!)
  let gB = 0;
  if (!isW2 && env.effWave !== null) {
    let wPt = 0;
    if (fish.sarashi) {
      // Aligned with rock safety: 1.0〜1.7m optimal sarashi; >=1.8m danger
      if (env.effWave >= 1.0 && env.effWave <= 1.7) wPt = 14;
      else if (env.effWave >= 1.8) wPt = -18;
      else if (env.effWave < 0.6) wPt = -12;
      else wPt = 4;
    } else {
      if (env.effWave <= 0.6) wPt = 6;
      else if (env.effWave <= 1.1) wPt = 2;
      else if (env.effWave <= 1.6) wPt = -6 * WAVE_PEN_MULT[pt];
      else wPt = -16 * WAVE_PEN_MULT[pt];
    }
    gB += wPt * fish.w.wave;
  } else if (isW2) {
    // Week 2 onshore strong wind implies rough sea proxy so W2 doesn't inflate over W1
    if (!fish.sarashi && windRel <= 55 && env.rawWind >= 6.5) {
      gB += -6 * WAVE_PEN_MULT[pt] * fish.w.wave;
    }
  }

  let turb = 0;
  const rainMetric = env.effRain72 ?? env.precip24h ?? 0;
  if (rainMetric >= 35) turb = -14 * TURB_PEN_MULT[pt];
  else if (rainMetric >= 15) turb = -6 * TURB_PEN_MULT[pt];
  else if (rainMetric >= 3 && rainMetric < 15 && (fish.id === 'seabass' || fish.id === 'black_bream')) turb = 4;
  gB += turb * fish.w.turb;

  const evalTemp = env.seaTemp !== null ? env.seaTemp : (isW2 ? env.seaTempEstimate : null);
  if (evalTemp !== null) {
    const [tmin, tmax] = fish.id === 'bouzu_escape' ? getBouzuTempBand(env.month) : fish.temp;
    let tPt = 0;
    if (evalTemp >= tmin && evalTemp <= tmax) tPt = 5;
    else {
      const diff = evalTemp < tmin ? tmin - evalTemp : evalTemp - tmax;
      const slope = fish.id === 'bouzu_escape' ? 2.8 : 4.5;
      tPt = -Math.min(18, diff * slope);
    }
    if (!isW2 && env.seaTempChange24h !== null && env.seaTempChange24h <= -1.5) tPt -= 6;
    gB += tPt * fish.w.temp;
  }

  // Group C: Wind (capped at calm ceiling <= 6 so strong wind NEVER outscores calm!) + Night Moon
  let gC = 0;
  let windPt = 0;
  if (env.effWind <= 3.0) {
    windPt = 6;
  } else if (env.effWind <= 6.0) {
    if (windRel >= 130) windPt = 4;
    else if (windRel <= 50) windPt = -4;
    else windPt = -2;
  } else if (env.effWind <= 9.0) {
    if (windRel >= 130) windPt = 0;
    else if (windRel <= 50) windPt = -14;
    else windPt = -10;
  } else {
    windPt = -22;
  }
  if (env.windSheltered && env.rawWind >= 4.0 && (spot.windShelterFactor ?? 0.72) <= 0.80) {
    windPt = Math.min(6, windPt + 4); // Real physical wind shelter only, capped at calm (+6)
  }
  if (env.windGust >= 14) windPt -= 5;
  gC += windPt * fish.w.wind;

  // Moon phase active across all night-relevant species
  if (env.isNight && fish.moonPref) {
    const isFull = Math.abs(env.moonAge - 14.8) <= 2.5;
    const isNew = env.moonAge <= 2.5 || env.moonAge >= 27.0;
    if (fish.moonPref === 'full') {
      if (isFull && env.cloudCover <= 45) gC += 7 * fish.w.moon;
      else if (isFull && env.cloudCover > 75) gC -= 2 * fish.w.moon;
    } else if (fish.moonPref === 'dark') {
      if (isNew || env.cloudCover >= 75) gC += 5 * fish.w.moon;
      else if (isFull && env.cloudCover <= 35) gC -= 3 * fish.w.moon;
    }
  }

  let ptBonus = fish.prefT.includes(pt) ? 5 : -4;
  if (fish.id === 'bouzu_escape') {
    if (pt === 'pier' || pt === 'bay') ptBonus = 10;
    else if (pt === 'surf') ptBonus = (spot.waveShelterFactor ?? 1.0) >= 0.95 ? -9 : -3;
    else if (pt === 'rock') ptBonus = -12;
  }
  const spotBonus = Math.round(((spot.fishBonus && spot.fishBonus[fish.id]) || 0) * (fish.id === 'bouzu_escape' ? 0.7 : 0.6));
  const baitBonus = env.onshoreBait && ['blue_runner', 'seabass', 'hirame', 'aji', 'bouzu_escape'].includes(fish.id) ? 4 : 0;

  // Mild winter offset for bouzu_escape (avoid double-penalty inversion vs mebaru)
  let winterBaseOffset = 0;
  if (fish.id === 'bouzu_escape' && isWinter) {
    winterBaseOffset = areaId === 'ibaraki_oarai' ? -3 : -2;
  }

  let pSeason = fish.offMult ?? 0.38;
  if (Array.isArray(fish.peak) && fish.peak.includes(env.month)) pSeason = 1.0;
  else if (Array.isArray(fish.shoulder) && fish.shoulder.includes(env.month)) pSeason = 0.76;
  const pTotal = Math.min(1.0, pArea * pSeason);

  const raw = 42 + winterBaseOffset + gA * 0.50 + gB * 0.48 + gC * 0.58 + ptBonus + spotBonus + baitBonus;
  const finalScore = Math.max(0, Math.min(98, Math.round(raw * pTotal)));
  const rank = finalScore >= 76 ? '激熱' : finalScore >= 62 ? '好機' : finalScore >= 46 ? '成立' : '渋い';
  return { fishId: fish.id, score: finalScore, rank };
}

function summarizeSpotDay(spot, dayHours, areaId, tidePort, fallbackDateKey) {
  if (!dayHours || dayHours.length === 0) {
    const emptySum = {
      score: 0, verdict: 'nogo', label: '× データ欠損', bestHour: 6, fishId: 'bouzu_escape', fishShort: '-',
      effWind: 0, rawWind: 0, windGust: 0, windDir: 0, windDirJa: '-', windRelLabel: '-', windSheltered: false,
      effWave: null, rawWave: null, seaTemp: null, airTemp: null, feelsLike: null, weatherCode: 1, precip1h: 0,
      pressureChange3h: 0, tideName: '-', tags: [], alerts: ['予報データ欠損'],
    };
    const summaries = { best: emptySum };
    for (const f of FISH_MASTERS) summaries[f.id] = emptySum;
    return { dateKey: fallbackDateKey, tier: 'week1', tideName: '-', sunriseStr: '--:--', sunsetStr: '--:--', tideExtrema: [], summaries, hourly: [] };
  }

  const tier = dayHours[0].forecastTier || 'week1';
  const dateKey = dayHours[0].dateKey;
  const tideExtrema = calcTideExtremaForDay(dateKey, tidePort);
  const hourly = [];

  for (const h of dayHours) {
    const alerts = evalSafety(h, spot);
    const hasDanger = alerts.some((a) => a.sev === 'danger');
    const hasWarn = alerts.some((a) => a.sev === 'warning');
    const byFish = {};
    let bestFishId = 'aji';
    let bestScore = -1;

    for (const f of FISH_MASTERS) {
      const r = scoreFishAtHour(h, spot, areaId, f);
      byFish[f.id] = r.score;
      if (!f.isMetaMode && r.score > bestScore) {
        bestScore = r.score;
        bestFishId = f.id;
      }
    }

    hourly.push({
      h: h.hour,
      bestScore,
      bestFishId,
      byFish,
      airTemp: h.airTemp,
      feelsLike: h.feelsLike,
      weatherCode: h.weatherCode,
      precip1h: h.precip1h,
      precip24h: h.precip24h,
      effRain72: h.effRain72,
      pressureMsl: h.pressureMsl,
      pressureChange3h: h.pressureChange3h,
      rawWind: h.rawWind,
      windGust: h.windGust,
      effWind: h.effWind,
      windDir: h.windDir,
      windDirJa: windDirJa(h.windDir),
      windSheltered: h.windSheltered,
      windRel: Math.round(angDiff(h.windDir, spot.castBearing)),
      rawWave: tier === 'week2' ? null : h.rawWave,
      effWave: tier === 'week2' ? null : h.effWave,
      waveExposed: h.waveExposed,
      swell: tier === 'week2' ? null : h.swellPeriod,
      seaTemp: tier === 'week2' ? null : h.seaTemp,
      tideCm: Math.round(h.tideHeightCm),
      tideDir: h.tideDirection,
      tideName: h.tideName,
      maz: h.isM || h.isE,
      danger: hasDanger,
      warn: hasWarn,
      alerts: alerts.filter((a) => a.sev !== 'info').map((a) => `${a.label}(${a.metric})`),
      advisories: alerts.filter((a) => a.sev === 'info').map((a) => `${a.label}(${a.metric})`),
    });
  }

  function evalVerdictForFish(fishKey) {
    let bestHourObj = hourly[6] || hourly[0];
    let bestEffScore = -999;
    let safeHours = 0;
    let dangerHours = 0;
    let coreDangerHours = 0;
    let marineMissingHours = 0;

    for (const hr of hourly) {
      const rawVal = fishKey === 'best' ? hr.bestScore : (hr.byFish[fishKey] ?? 0);
      if (hr.danger) {
        dangerHours++;
        if (hr.h >= 5 && hr.h <= 20) coreDangerHours++;
      } else {
        safeHours++;
      }
      if (tier === 'week1' && hr.effWave === null) marineMissingHours++;
      const safetyPenalty = hr.danger ? 40 : hr.warn ? 14 : 0;
      const effVal = Math.max(0, rawVal - safetyPenalty);
      if (effVal > bestEffScore) {
        bestEffScore = effVal;
        bestHourObj = hr;
      }
    }

    const score = Math.max(0, bestEffScore);
    const fishId = fishKey === 'best' ? bestHourObj.bestFishId : fishKey;
    const allDanger = safeHours === 0 || dangerHours >= 14 || coreDangerHours >= 11;
    const partialSevereDanger = coreDangerHours >= 6 || dangerHours >= 10;
    const suddenTurn = hourly.some((hr) => hr.danger && hr.h > bestHourObj.h && hr.h <= bestHourObj.h + 3);

    let verdict, label;
    if (tier === 'week2') {
      if (allDanger || bestHourObj.danger) { verdict = 'nogo'; label = '× 荒天予想'; }
      else if (bestHourObj.warn || partialSevereDanger) { verdict = 'caution'; label = '△ 天気注意'; }
      else if (score >= 74 && bestHourObj.rawWind <= 7) { verdict = 'go_prime'; label = '☆ 潮・予報◎'; }
      else if (score >= 56) { verdict = 'go'; label = '○ 予定候補'; }
      else { verdict = 'caution'; label = '△ 渋め目安'; }
    } else {
      if (marineMissingHours >= 20) { verdict = 'nogo'; label = '× 海象不明'; }
      else if (allDanger || bestHourObj.danger) { verdict = 'nogo'; label = '× 中止推奨'; }
      else if (partialSevereDanger) { verdict = 'caution'; label = '△ 荒天時間あり'; }
      else if (bestHourObj.warn) { verdict = 'caution'; label = '△ 注意'; }
      else if (score >= 74) { verdict = 'go_prime'; label = '◎ 狙い目'; }
      else if (score >= 56) { verdict = 'go'; label = '○ 成立'; }
      else { verdict = 'caution'; label = '△ 渋め'; }
    }

    const windRelLabel = bestHourObj.windRel >= 130 ? '追い風' : bestHourObj.windRel <= 50 ? '向かい風' : '横風';
    const tags = [];
    if (bestHourObj.windSheltered && bestHourObj.rawWind >= 4 && (spot.windShelterFactor ?? 0.72) <= 0.80) tags.push('風裏◎');
    if (windRelLabel === '追い風' && bestHourObj.effWind >= 3) tags.push('追い風');
    if (spot.waveShelterFactor <= 0.65 && !bestHourObj.waveExposed && bestHourObj.rawWave !== null && bestHourObj.rawWave >= 1.2) tags.push('波裏◎');
    if (bestHourObj.maz) tags.push('マヅメ');
    if (suddenTurn) tags.push('急変注意');

    const aggAlerts = [...bestHourObj.alerts];
    if (suddenTurn && !aggAlerts.some((a) => a.includes('急変'))) {
      aggAlerts.push(`${bestHourObj.h + 1}〜${Math.min(23, bestHourObj.h + 3)}時頃に荒天急変予定`);
    }

    return {
      score,
      verdict,
      label,
      bestHour: bestHourObj.h,
      fishId,
      fishShort: FISH_MAP[fishId]?.short || fishId,
      airTemp: bestHourObj.airTemp,
      feelsLike: bestHourObj.feelsLike,
      weatherCode: bestHourObj.weatherCode,
      precip1h: bestHourObj.precip1h,
      pressureChange3h: bestHourObj.pressureChange3h,
      effWind: bestHourObj.effWind,
      rawWind: bestHourObj.rawWind,
      windGust: bestHourObj.windGust,
      windDir: bestHourObj.windDir,
      windDirJa: bestHourObj.windDirJa,
      windRelLabel,
      windSheltered: bestHourObj.windSheltered,
      effWave: bestHourObj.effWave,
      rawWave: bestHourObj.rawWave,
      waveExposed: bestHourObj.waveExposed,
      seaTemp: bestHourObj.seaTemp,
      tideName: bestHourObj.tideName,
      tags,
      alerts: aggAlerts,
      advisories: bestHourObj.advisories,
    };
  }

  const summaries = { best: evalVerdictForFish('best') };
  for (const f of FISH_MASTERS) summaries[f.id] = evalVerdictForFish(f.id);

  return {
    dateKey,
    tier,
    tideName: dayHours[12]?.tideName || dayHours[0].tideName,
    sunriseStr: dayHours[0].sunriseStr,
    sunsetStr: dayHours[0].sunsetStr,
    tideExtrema,
    summaries,
    hourly,
  };
}

// ============================================================================
// Compact Cache & Live Group Fetch
// ============================================================================

const CACHE_TTL_MS = 20 * 60 * 1000;
const CACHE_PREFIX = 'shore_bi_v60_';

function groupSignature(groupConfig) {
  return groupConfig.spots.map((s) => `${s.id}:${s.lat}:${s.lon}:${s.pointType}:${s.castBearing}:${s.waveShelterFactor}:${s.windShelterFactor ?? ''}`).join('|');
}

function getTodayJstKey() {
  const jstNow = new Date(Date.now() + 9 * 3600000);
  return `${jstNow.getUTCFullYear()}-${String(jstNow.getUTCMonth() + 1).padStart(2, '0')}-${String(jstNow.getUTCDate()).padStart(2, '0')}`;
}

function pruneOldCaches(keepKey) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith('shore_bi_v') && !k.startsWith(CACHE_PREFIX) && k !== keepKey) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }
}

function packForecastForCache(payload) {
  const fids = FISH_MASTERS.map((f) => f.id);
  const dirs = ['rising', 'falling', 'slack'];
  return {
    ...payload,
    _packed: true,
    _fids: fids,
    spots: payload.spots.map((sp) => ({
      ...sp,
      days: sp.days.map((d) => ({
        ...d,
        hourly: d.hourly.map((hr) => [
          hr.h,
          hr.bestScore,
          fids.indexOf(hr.bestFishId),
          fids.map((fid) => hr.byFish[fid] ?? 0),
          hr.airTemp !== null ? Math.round(hr.airTemp * 10) : null,
          hr.feelsLike !== null ? Math.round(hr.feelsLike * 10) : null,
          hr.weatherCode,
          Math.round(hr.precip1h * 10),
          Math.round(hr.precip24h * 10),
          Math.round((hr.effRain72 ?? 0) * 10),
          Math.round(hr.pressureMsl * 10),
          Math.round(hr.pressureChange3h * 10),
          Math.round(hr.rawWind * 10),
          Math.round(hr.windGust * 10),
          Math.round(hr.effWind * 10),
          hr.windDir,
          hr.windRel,
          hr.rawWave !== null ? Math.round(hr.rawWave * 100) : null,
          hr.effWave !== null ? Math.round(hr.effWave * 100) : null,
          hr.swell !== null ? Math.round(hr.swell * 10) : null,
          hr.seaTemp !== null ? Math.round(hr.seaTemp * 10) : null,
          hr.tideCm,
          dirs.indexOf(hr.tideDir),
          (hr.windSheltered ? 1 : 0) | (hr.waveExposed ? 2 : 0) | (hr.maz ? 4 : 0) | (hr.danger ? 8 : 0) | (hr.warn ? 16 : 0),
          hr.alerts,
          hr.advisories || [],
        ]),
      })),
    })),
  };
}

function unpackForecastFromCache(raw) {
  if (!raw || !raw._packed) return raw;
  const fids = raw._fids || FISH_MASTERS.map((f) => f.id);
  const dirs = ['rising', 'falling', 'slack'];
  const spots = raw.spots.map((sp) => ({
    ...sp,
    days: sp.days.map((d) => ({
      ...d,
      hourly: d.hourly.map((a) => {
        const byFish = {};
        fids.forEach((fid, idx) => { byFish[fid] = a[3][idx]; });
        const flags = a[23] || 0;
        return {
          h: a[0],
          bestScore: a[1],
          bestFishId: fids[a[2]] || fids[0],
          byFish,
          airTemp: a[4] !== null ? a[4] / 10 : null,
          feelsLike: a[5] !== null ? a[5] / 10 : null,
          weatherCode: a[6],
          precip1h: a[7] / 10,
          precip24h: a[8] / 10,
          effRain72: a[9] / 10,
          pressureMsl: a[10] / 10,
          pressureChange3h: a[11] / 10,
          rawWind: a[12] / 10,
          windGust: a[13] / 10,
          effWind: a[14] / 10,
          windDir: a[15],
          windDirJa: windDirJa(a[15]),
          windRel: a[16],
          rawWave: a[17] !== null ? a[17] / 100 : null,
          effWave: a[18] !== null ? a[18] / 100 : null,
          swell: a[19] !== null ? a[19] / 10 : null,
          seaTemp: a[20] !== null ? a[20] / 10 : null,
          tideCm: a[21],
          tideDir: dirs[a[22]] || 'slack',
          tideName: d.tideName,
          windSheltered: (flags & 1) !== 0,
          waveExposed: (flags & 2) !== 0,
          maz: (flags & 4) !== 0,
          danger: (flags & 8) !== 0,
          warn: (flags & 16) !== 0,
          alerts: a[24] || [],
          advisories: a[25] || [],
        };
      }),
    })),
  }));
  const out = { ...raw, spots };
  delete out._packed;
  delete out._fids;
  return out;
}

export async function fetchGroupForecast(groupKey, groupConfig, { forceRefresh = false } = {}) {
  const cacheKey = `${CACHE_PREFIX}${groupKey}`;
  const todayDateKey = getTodayJstKey();
  const sig = groupSignature(groupConfig);
  let staleCached = null;

  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const cached = JSON.parse(raw);
      if (cached && cached.sig === sig && cached.payload) {
        const unpacked = unpackForecastFromCache(cached.payload);
        staleCached = unpacked;
        const sameDay = cached.todayDateKey === todayDateKey;
        if (!forceRefresh && sameDay && Date.now() - cached.savedAt < CACHE_TTL_MS) {
          return { ...unpacked, fromCache: true, offlineFallback: false };
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  let allHours;
  try {
    const upstreamRainMap = await fetchUpstreamRainMap(groupConfig.upstreamRain);
    const settled = await Promise.allSettled(
      groupConfig.spots.map((sp) => fetchSpotHours(sp, groupConfig.tidePort, todayDateKey, upstreamRainMap))
    );
    const fulfilledCount = settled.filter((r) => r.status === 'fulfilled').length;
    if (fulfilledCount === 0) {
      throw settled[0]?.reason || new Error('気象データの取得に失敗しました');
    }
    allHours = settled.map((r) => (r.status === 'fulfilled' ? r.value : []));
  } catch (err) {
    if (staleCached) {
      return { ...staleCached, fromCache: true, offlineFallback: true };
    }
    throw err;
  }

  const firstGood = allHours.find((hrs) => hrs.length > 0) || [];
  const dateSet = new Set();
  firstGood.forEach((h) => dateSet.add(h.dateKey));
  const dates = Array.from(dateSet).slice(0, 14);

  const spots = groupConfig.spots.map((sp, idx) => {
    const hrs = allHours[idx];
    const days = dates.map((dk) => summarizeSpotDay(sp, hrs.filter((h) => h.dateKey === dk), groupConfig.areaId, groupConfig.tidePort, dk));
    return {
      id: sp.id,
      name: sp.name,
      shortName: sp.shortName || sp.name,
      lat: sp.lat,
      lon: sp.lon,
      pointType: sp.pointType,
      pointTypeLabel: PT_LABELS[sp.pointType] || sp.pointType,
      castBearing: sp.castBearing,
      castRestricted: !!sp.castRestricted,
      estuary: !!sp.estuary,
      bearingLabel: BEARING_LABELS[sp.castBearing] || `${sp.castBearing}°`,
      windShelterFactor: sp.windShelterFactor ?? 0.72,
      waveShelterFactor: sp.waveShelterFactor ?? 1.0,
      access: sp.access || null,
      regulationStatus: sp.regulationStatus || 'open',
      regulationNote: sp.regulationNote || '',
      days,
    };
  });

  const jstNow = new Date(Date.now() + 9 * 3600000);
  const fetchedAtJst = `${jstNow.getUTCMonth() + 1}/${jstNow.getUTCDate()} ${String(jstNow.getUTCHours()).padStart(2, '0')}:${String(jstNow.getUTCMinutes()).padStart(2, '0')}`;

  const payload = {
    groupKey,
    title: groupConfig.title,
    region: groupConfig.region,
    baitShop: groupConfig.baitShop || null,
    tidePortName: groupConfig.tidePort?.name || '',
    excludedNotices: groupConfig.excludedNotices || [],
    fetchedAtJst,
    dates,
    spots,
  };

  try {
    pruneOldCaches(cacheKey);
    localStorage.setItem(cacheKey, JSON.stringify({
      savedAt: Date.now(),
      todayDateKey,
      sig,
      payload: packForecastForCache(payload),
    }));
  } catch {
    // ignore quota errors
  }

  return { ...payload, fromCache: false, offlineFallback: false };
}

function parseDriveMinMinutes(driveStr) {
  if (!driveStr || typeof driveStr !== 'string') return 999;
  const m = driveStr.match(/(\d+)h(?:(\d+)m)?/);
  if (!m) return 999;
  return Number(m[1]) * 60 + Number(m[2] || 0);
}

let _allGroupsMemCache = null;

export async function fetchAllGroupsForecast(spotsMaster, { forceRefresh = false } = {}) {
  const groups = spotsMaster?.groups || {};
  const groupEntries = Object.entries(groups);
  const todayDateKey = getTodayJstKey();
  const allSig = groupEntries.map(([gk, g]) => `${gk}:${groupSignature(g)}`).join('||');

  if (
    !forceRefresh
    && _allGroupsMemCache
    && _allGroupsMemCache.sig === allSig
    && _allGroupsMemCache.todayDateKey === todayDateKey
    && Date.now() - _allGroupsMemCache.savedAt < CACHE_TTL_MS
  ) {
    return { ..._allGroupsMemCache.payload, fromCache: true, offlineFallback: false };
  }

  const flatMeta = [];
  const upstreamEntries = [];
  for (const [gk, g] of groupEntries) {
    if (g.upstreamRain) upstreamEntries.push({ gk, lat: g.upstreamRain.lat, lon: g.upstreamRain.lon });
    const groupLabel = g.shortLabel || g.title.split(' ')[0];
    const driveMinMin = parseDriveMinMinutes(g.driveFromKuki);
    for (const sp of (g.spots || [])) {
      flatMeta.push({ gk, g, groupLabel, driveMinMin, sp });
    }
  }

  const weatherParams = 'hourly=temperature_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl,precipitation,cloud_cover,weather_code&daily=sunrise,sunset&wind_speed_unit=ms&timezone=Asia%2FTokyo&past_days=3&forecast_days=15';
  const marineParams = 'hourly=wave_height,wave_direction,swell_wave_height,swell_wave_period,swell_wave_direction,sea_surface_temperature&timezone=Asia%2FTokyo&past_days=2&forecast_days=8';
  const upstreamParams = 'hourly=precipitation&timezone=Asia%2FTokyo&past_days=3&forecast_days=15';

  let wArr;
  let mArr;
  let uMapByGroup = new Map();

  try {
    const wCoords = flatMeta.map((m) => ({ lat: m.sp.lat, lon: m.sp.lon }));
    const mCoords = flatMeta.map((m) => ({ lat: m.sp.marineLat ?? m.sp.lat, lon: m.sp.marineLon ?? m.sp.lon }));

    const [wRes, mRes, uRes] = await Promise.all([
      fetchOpenMeteoBatch('https://api.open-meteo.com/v1/forecast', wCoords, weatherParams, { chunkSize: 30, timeoutMs: 16000 }),
      fetchOpenMeteoBatch('https://marine-api.open-meteo.com/v1/marine', mCoords, marineParams, { chunkSize: 30, timeoutMs: 16000 }).catch(() => flatMeta.map(() => null)),
      upstreamEntries.length
        ? fetchOpenMeteoBatch('https://api.open-meteo.com/v1/forecast', upstreamEntries, upstreamParams, { chunkSize: 30, timeoutMs: 12000 }).catch(() => [])
        : Promise.resolve([]),
    ]);

    wArr = wRes;
    mArr = mRes;
    upstreamEntries.forEach((ue, idx) => {
      if (uRes[idx]) uMapByGroup.set(ue.gk, buildUpstreamRainMapFromJson(uRes[idx]));
    });
  } catch (err) {
    if (_allGroupsMemCache?.payload) {
      return { ..._allGroupsMemCache.payload, fromCache: true, offlineFallback: true };
    }
    // Salvage any cached individual groups from localStorage when completely offline
    const salvagedSpots = [];
    let salvagedDates = null;
    let salvagedFetchedAt = '';
    for (const [gk, g] of groupEntries) {
      try {
        const raw = localStorage.getItem(`${CACHE_PREFIX}${gk}`);
        if (!raw) continue;
        const cached = JSON.parse(raw);
        if (!cached?.payload) continue;
        const unpacked = unpackForecastFromCache(cached.payload);
        if (!salvagedDates && unpacked.dates?.length) {
          salvagedDates = unpacked.dates;
          salvagedFetchedAt = unpacked.fetchedAtJst || '';
        }
        const groupLabel = g.shortLabel || g.title.split(' ')[0];
        const driveMinMin = parseDriveMinMinutes(g.driveFromKuki);
        for (const sp of (unpacked.spots || [])) {
          salvagedSpots.push({
            ...sp,
            groupKey: gk,
            groupLabel,
            groupTitle: g.title,
            driveFromKuki: g.driveFromKuki || '',
            driveMinMin,
          });
        }
      } catch {
        // ignore broken entry
      }
    }
    if (salvagedSpots.length && salvagedDates) {
      return {
        isAllKanto: true,
        title: '関東全域 Best of Best（オフライン一部キャッシュ）',
        fetchedAtJst: salvagedFetchedAt,
        dates: salvagedDates,
        spots: salvagedSpots,
        groupCount: new Set(salvagedSpots.map((s) => s.groupKey)).size,
        totalGroupCount: groupEntries.length,
        fromCache: true,
        offlineFallback: true,
      };
    }
    throw err;
  }

  const allHours = flatMeta.map((meta, idx) =>
    buildSpotHoursFromJson(meta.sp, wArr[idx], mArr[idx], meta.g.tidePort, todayDateKey, uMapByGroup.get(meta.gk) || null)
  );

  const firstGood = allHours.find((hrs) => hrs.length > 0) || [];
  if (!firstGood.length) {
    throw new Error('関東全域の気象データ取得に失敗しました');
  }

  const dateSet = new Set();
  firstGood.forEach((h) => dateSet.add(h.dateKey));
  const dates = Array.from(dateSet).slice(0, 14);

  const spots = flatMeta.map((meta, idx) => {
    const { sp, gk, g, groupLabel, driveMinMin } = meta;
    const hrs = allHours[idx];
    const days = dates.map((dk) => summarizeSpotDay(sp, hrs.filter((h) => h.dateKey === dk), g.areaId, g.tidePort, dk));
    return {
      id: sp.id,
      groupKey: gk,
      groupLabel,
      groupTitle: g.title,
      driveFromKuki: g.driveFromKuki || '',
      driveMinMin,
      name: sp.name,
      shortName: sp.shortName || sp.name,
      lat: sp.lat,
      lon: sp.lon,
      pointType: sp.pointType,
      pointTypeLabel: PT_LABELS[sp.pointType] || sp.pointType,
      castBearing: sp.castBearing,
      castRestricted: !!sp.castRestricted,
      estuary: !!sp.estuary,
      bearingLabel: BEARING_LABELS[sp.castBearing] || `${sp.castBearing}°`,
      windShelterFactor: sp.windShelterFactor ?? 0.72,
      waveShelterFactor: sp.waveShelterFactor ?? 1.0,
      access: sp.access || null,
      regulationStatus: sp.regulationStatus || 'open',
      regulationNote: sp.regulationNote || '',
      days,
    };
  });

  const jstNow = new Date(Date.now() + 9 * 3600000);
  const fetchedAtJst = `${jstNow.getUTCMonth() + 1}/${jstNow.getUTCDate()} ${String(jstNow.getUTCHours()).padStart(2, '0')}:${String(jstNow.getUTCMinutes()).padStart(2, '0')}`;

  const payload = {
    isAllKanto: true,
    title: `関東全域 Best of Best（${groupEntries.length}エリア・全${spots.length}箇所）`,
    fetchedAtJst,
    dates,
    spots,
    groupCount: groupEntries.length,
    totalGroupCount: groupEntries.length,
  };

  _allGroupsMemCache = {
    savedAt: Date.now(),
    todayDateKey,
    sig: allSig,
    payload,
  };

  return { ...payload, fromCache: false, offlineFallback: false };
}

/**
 * Generates concrete, honest, real-world field advice tailored to
 * season (3-tier peak/shoulder/off), sea temperature, spot terrain & rules,
 * wind/wave/gusts/cold, all 10 species + bouzu_escape, and time window.
 */
export function buildTacticalAdvice({ spot, dayObj, sum, fishId, timeWindow }) {
  const month = Number(dayObj.dateKey.slice(5, 7));
  const isWinter = [12, 1, 2].includes(month);
  const isMidSummer = [7, 8].includes(month);
  const isSpring = [3, 4, 5, 6].includes(month);
  const isAutumn = [9, 10, 11].includes(month);
  const pt = spot.pointType;
  const seaTemp = sum.seaTemp;
  const effWind = sum.effWind ?? 3;
  const effectiveFishId = fishId === 'best' ? sum.fishId : fishId;
  const isBouzu = effectiveFishId === 'bouzu_escape';
  const targetFish = FISH_MAP[effectiveFishId] || FISH_MASTERS[0];
  const sun = sunTimesJst(dayObj.dateKey, spot.lat, spot.lon);
  const duskStart = Math.floor(sun.sunset - 1.2);
  const duskEnd = Math.ceil(sun.sunset + 1.2);
  const dawnStr = dayObj.sunriseStr || sun.sunriseStr;
  const duskStr = dayObj.sunsetStr || sun.sunsetStr;

  const seasonTier = targetFish.peak?.includes(month)
    ? '最盛期'
    : targetFish.shoulder?.includes(month)
      ? '端境期（準シーズン）'
      : 'オフシーズン';
  const tempTag = seaTemp !== null ? `水温${seaTemp}℃` : `${month}月`;

  let reality = '';
  let movement = '';
  let rig = '';

  if (isBouzu) {
    if (isWinter) {
      const tempNote = seaTemp !== null
        ? (seaTemp < 14.0 ? `水温${seaTemp}℃（冬期・低水温で渋め）` : `水温${seaTemp}℃（冬期としてはまだ底物が動く帯）`)
        : `${month}月（冬期・底物中心）`;
      reality = `${tempNote}。サビキ単独で群れ待ちするとボウズリスクが高い時期です。主役は「生きエサ（青イソメ）＋底ベタ」に振り切るのが一番手堅いです。`;
      const hasDusk = timeWindow.end >= duskStart && timeWindow.start <= duskEnd;
      const isMiddayOnly = !timeWindow.isAll && timeWindow.start >= 9 && timeWindow.end <= 15;
      const timingHint = hasDusk
        ? `特に日没（${duskStr}）前後の ${duskStart}:30〜${duskEnd}:00 はカサゴ・メバル・ドンコ・アジが一気に口を使い始める最大の勝負タイムです。`
        : isMiddayOnly
          ? `選択時間帯（${timeWindow.short}）は真昼寄りで活性が落ちやすいので、都合がつけば日没（${duskStr}）前後の夕マヅメを少し絡めると釣果が跳ね上がります。`
          : `冬は日没（${duskStr}）前後の夕マヅメ〜暗くなり始め、または夜明け（${dawnStr}）前後が最大の勝負タイムです。`;
      movement = pt === 'bay'
        ? `河口・内湾の護岸キワや橋脚のヨレを、5分アタリがなければ2〜3m横に歩きながら探る（ランガン）のが鉄則。${timingHint}`
        : pt === 'pier'
          ? `冬は魚が壁際や捨石の隙間にじっとしています。同じ場所で粘らず、堤防のヘチ（足元1m以内）を5分反応なし→2m横へ移動して「魚の目の前に落とす」探り歩きが最有効。${timingHint}`
          : `サーフ・磯では波打ち際のカケアガリや構造物（ヘッドランド・テトラ際）付近に絞って探るのが効率的。${timingHint}`;
      rig = pt === 'bay'
        ? `①ちょい投げ（オモリ5〜8号＋キス針6〜7号＋青イソメ2〜3cm短めカット）で落ちハゼ・カレイ・セイゴ狙い ②護岸キワ・橋脚下の足元胴突き（袖5〜7号）でカサゴ・ドンコ・クロダイ狙い。`
        : `①小さめの針（袖5〜7号）の足元胴突き＋青イソメを2〜3cmに短く切って底トントン（カサゴ・メバル・ドンコ・ベラ・カワハギ） ②砂地があればちょい投げ（キス針6〜7号） ③夕マヅメに周囲で釣れ始めた時だけサビキ4〜5号。`;
    } else if (isMidSummer) {
      reality = `${month}月・${tempTag}（真夏の高活性期）。魚影は濃いですが、11〜15時の炎天下は浅場の水温上昇で食い気が落ちやすく熱中症リスクも高いです。`;
      movement = `朝マヅメ（日の出 ${dawnStr} 前後〜8:30）と夕マヅメ（日没 ${duskStr} 前後）が圧倒的ゴールデンタイム。日中は橋脚・船影・堤防の日陰の足元だけを狙い、こまめに水分補給を。`;
      rig = `①朝夕はサビキ4〜5号＋チューブアミ姫（豆アジ・イワシ・サバ・サッパ） ②日中は足元胴突き（青イソメ/オキアミ）でベラ・カワハギ・カサゴ ③砂地へちょい投げ（キス針7号）でシロギス・ハゼ。`;
    } else {
      reality = `${month}月・${tempTag}（春・秋の好シーズン）。回遊魚と足元の底物の両方が活発で、1年の中で最もボウズ逃れが成立しやすい時期です。`;
      movement = pt === 'pier' || pt === 'bay'
        ? `朝夕のマヅメ（日の出 ${dawnStr} / 日没 ${duskStr}）は回遊狙いのサビキ、日中は堤防キワ・橋脚周りを足元胴突きで探り歩くと途切れず魚信が出やすいです。`
        : `朝夕マヅメの波が落ち着いたタイミングで砂地のブレイク（手前の深み）をちょい投げでゆっくりズル引きするのが有効です。`;
      rig = `①サビキ4〜5号＋チューブアミ姫（回遊時） ②足元胴突き（ハリス1.5号＋青イソメ/サバ切身）でカサゴ・ベラ・カワハギ ③砂地へちょい投げ（キス針7号）でシロギス・ハゼ。`;
    }
  } else if (effectiveFishId === 'bigfin_squid') {
    if (isSpring) {
      reality = `アオリイカ【春・親イカ${seasonTier}】（${tempTag}）。数は少ない代わりに1〜2kg級の大型が狙えるシーズン。濁り・強風に極端に弱いためクリアな潮が前提です。`;
      movement = `春イカは「待ちの釣り」。藻場（アマモ・ホンダワラ）周りやかけ上がりの変化点で、朝夕マヅメ（${dawnStr}/${duskStr}）〜満月周りの夜にじっくりボトム付近を回遊待ちするのが王道です。`;
      rig = `エギ3.5号（ノーマル＆シャロー）メイン。大きくシャクりすぎず、底取り後の長いフォール（5〜8秒）で抱かせる意識が効きます。`;
    } else if (isAutumn) {
      reality = `アオリイカ【秋・新子${seasonTier}】（${tempTag}）。数釣り＆初心者でも最も釣果を出しやすい好期。港内シャローまで接岸します。`;
      movement = `秋イカは「ランガン勝負」。堤防の角・スロープ・常夜灯周り・海藻の切れ目をテンポよく探り歩き、追尾してきたら足元サイトで小型エギへ落とすと抱きます。`;
      rig = `エギ2.5〜3.0号（9月は2.5号中心、10〜11月は3.0号へサイズアップ）。濁りが出た日は下地金・赤テープ、澄み潮はケイムラ・クリア系が定番。`;
    } else {
      reality = `アオリイカ【${seasonTier}】（${tempTag}）。関東ショアでは厳しい時期です。深場・黒潮寄りの温暖エリア（南房総など）限定で狙うか、別魚種への切替も検討してください。`;
      movement = `浅場にはほぼ残らないため、潮通しの良い先端やディープエリアのボトムを夕マヅメ（${duskStr}）〜夜前半にスローに探るピンポイント勝負になります。`;
      rig = `エギ3.5号（ディープ／スーパーシャローを使い分け）。反応ゼロなら青イソメ胴突きでカサゴ・メバルへ切り替えるとボウズ回避できます。`;
    }
  } else if (effectiveFishId === 'hirame') {
    reality = `ヒラメ【${seasonTier}】（${tempTag}）。${month >= 10 || month <= 1 ? 'ベイト接岸で座布団級も出る好期' : isSpring ? '浅場へ差す春フラット期' : '高水温期は深場へ落ちやすく厳しめ'}。※茨城県では30cm未満はリリース義務あり。`;
    movement = `日の出（${dawnStr}）30分前〜8:30の朝マヅメが最優先。${pt === 'surf' ? 'サーフでは離岸流の払い出しと手前のカケアガリ（波打ち際5〜20m）を丁寧にランガンしてください。' : '堤防・桟橋からは手前のブレイクや小魚の溜まる潮目を丁寧に探ります。'}`;
    rig = spot.castRestricted
      ? `※遠投禁止エリアのため足元〜アンダースローの泳がせ釣り（小アジ・銀兵）または軽量ジグヘッドワームで手前の底を丁寧に探ってください。`
      : `①手前・浅場はフローティングミノー120mm ②向かい風や沖のブレイクは20〜30gシンペン・メタルジグ ③食い渋り時はジグヘッド20g＋シャッドテールワームの底スロー。`;
  } else if (effectiveFishId === 'magochi') {
    reality = `マゴチ【${seasonTier}】（${tempTag}）。${[6, 7, 8, 9].includes(month) ? '真昼でもしっかり食う盛夏デイゲームの主役！' : '水温低下期は活性が落ちやすいです。'}`;
    movement = `マヅメにこだわらず日中（9〜16時）でも十分成立。砂地のブレイクや河口ボトムを、ランガンしながら底から50cm以内を徹底して探ります。`;
    rig = spot.castRestricted
      ? `※遠投禁止エリアのため足元〜ちょい投げの泳がせ釣り（小アジ等）または軽量ワームの底ズル引きで狙ってください。`
      : `14〜28gジグヘッド＋4インチシャッドテールワーム（赤金・ピンク・グリパン）でリフト＆フォール／底トントン。`;
  } else if (effectiveFishId === 'seabass') {
    const pattern = [3, 4, 5].includes(month)
      ? '春バチ抜け・マイクロベイト期（細身シンペンをゆっくり水面直下）'
      : isAutumn
        ? '秋の落ちアユ・イナッコ荒食い最盛期（12cm級ミノー＆トップも効く！）'
        : [1, 2].includes(month)
          ? '真冬の産卵アフター激渋期（深場・明暗スロー狙い）'
          : '夏〜初冬のベイト追い期（潮目・橋脚のヨレ）';
    reality = `スズキ【${seasonTier}】（${tempTag}）。今は「${pattern}」です。`;
    movement = `上げ3分・下げ7分の潮が効く時間帯（河口は特に下げ潮）、日没（${duskStr}）〜夜の橋脚明暗・流芯ヨレが本命。雨後の軽い笹濁りはプラス要素です。`;
    rig = [3, 4, 5].includes(month)
      ? `細身シンキングペンシル8〜11cmをデッドスロー（引き波が出る速さ）。`
      : isAutumn
        ? `12cm前後フローティングミノー／バイブレーション／シンペンでレンジを刻む。`
        : `9cm級ミノー・バイブレーション・ジグヘッドワームでボトム〜中層をスローに。`;
  } else if (effectiveFishId === 'aji') {
    reality = `アジ【${seasonTier}】（${tempTag}）。${isAutumn ? '脂の乗った良型（20cm超）も狙える最盛期！' : isWinter ? '低水温で群れの回遊ムラが大きい時期' : '豆〜中アジの数釣りが狙える時期'}。`;
    movement = `日の出（${dawnStr}）・日没（${duskStr}）前後1時間と常夜灯周りの夜（特に新月闇夜）が本命。回遊の足が速いため時合30分前には仕掛けを入れて待機するのが鍵。`;
    rig = isAutumn
      ? `サビキ5〜6号＋アミ姫（底〜中層）またはアジング1〜1.5gジグ単（クリア系2インチワーム）。`
      : `豆アジ混じりなら針小さめ（サビキ3〜4号・スキン/ハゲ皮）、アジングは0.8〜1g軽量ジグ単。`;
  } else if (effectiveFishId === 'mebaru') {
    reality = `メバル・カサゴ【${seasonTier}】（${tempTag}）。${isWinter || [3, 4, 5].includes(month) ? '冬〜春の王道ターゲット！水温が低くても安定して口を使います。' : '夏場はカサゴ中心の底狙いに絞るのが現実的です。'}`;
    movement = `日没（${duskStr}）〜夜（17〜22時・新月闇夜が好条件）が本命。堤防の壁際・テトラの隙間・常夜灯の明暗境を、同じ場所で粘らずテンポよく探り歩くのがコツです。`;
    rig = `①餌なら青イソメ胴突き／ブラクリ（底〜壁際） ②ルアーなら1〜2gジグヘッド＋1.5〜2インチワームをゆっくりただ巻き（メバルは表層〜中層、カサゴは底ベタ）。`;
  } else if (effectiveFishId === 'black_bream') {
    const mode = [3, 4, 5].includes(month) ? '春の乗っ込み期（浅場接岸）' : [6, 7, 8, 9, 10].includes(month) ? '夏〜秋のチニング＆落とし込み最盛期' : '低水温で深場・底ベタ寄り';
    reality = `クロダイ【${seasonTier}】（${tempTag}）。今は「${mode}」。軽い濁りや波気は警戒心を下げる好材料です。`;
    movement = `日中〜夕マヅメの潮が動くタイミングに、護岸ヘチ（壁際10cm）・河口のカキ殻帯・橋脚際をタイトに狙い歩きます。`;
    rig = [6, 7, 8, 9, 10].includes(month)
      ? `フリーリグ5〜7g＋クロー系ワーム（チニング）またはヘチ落とし込み（カニ・イガイ・青イソメ）。`
      : `ウキフカセ（オキアミ）またはヘチ落とし込み・ブッコミ（青イソメ/コーン）。`;
  } else if (effectiveFishId === 'blue_runner') {
    reality = `青物【${seasonTier}】（${tempTag}）。${isAutumn ? 'イナダ・サバ・ワカシの回遊最盛期！' : '回遊ムラが出やすいため朝マヅメ一点集中が現実的です。'}`;
    movement = `勝負は日の出（${dawnStr}）30分前〜8:00の朝マヅメに集中（昼以降は急落）。海鳥の旋回・ナブラ・潮目のヨレが出た瞬間に即アプローチできるよう準備を。`;
    rig = spot.castRestricted
      ? `※遠投禁止エリアのためオーバーヘッドキャスト厳禁。サビキで釣った小アジを使った足元〜ちょい投げの泳がせ釣りがルール適合＆高実績です。`
      : `20〜40gメタルジグ（ブルピン・ゼブラグロー）のワンピッチジャーク、または弓角・泳がせ釣り（小アジ・銀兵）。`;
  } else if (effectiveFishId === 'hairtail') {
    reality = `タチウオ【${seasonTier}】（${tempTag}）。日中はほぼ釣れず、夕マヅメ〜夜の短時間時合にすべてが集中する魚です。`;
    movement = `日没（${duskStr}）1時間前から場所に入り、暗くなり始めの30〜60分間の時合を逃さないこと。時合後は中層〜ボトムをゆっくり探ります。`;
    rig = `テンヤ＋キビナゴ（電気ウキ／引き釣り）またはワインド14〜21g（グロー系）。歯が鋭いためワイヤーリーダーまたはフロロ8号以上必須。`;
  } else if (effectiveFishId === 'blackfin_seabass') {
    reality = `ヒラスズキ【${seasonTier}】（${tempTag}）。外洋の波・サラシが必須の玄人向けターゲット。安全装備（磯スパイク＆救命胴衣）は絶対に妥協しないでください。`;
    movement = `波高1.0〜1.7mの適度なサラシが広がる朝マヅメ（${dawnStr}前後）が本命（※1.8m以上は大波危険のため中止推奨）。セットの大波を10分以上観察してから立ち位置を決定。`;
    rig = `120〜140mmリップレスミノー／シンペンをサラシの払い出しに乗せてドリフト。`;
  } else {
    reality = `${targetFish.name}【${seasonTier}】（${tempTag}）。潮の動き（${dayObj.tideName}）とマヅメ帯の集中勝負が基本です。`;
    movement = `ベスト時合は ${String(sum.bestHour).padStart(2, '0')}:00前後。1時間前から入って地形と潮目を確認し、反応なければ見切って移動するのが効率的です。`;
    rig = `${targetFish.gear}。渋い時間の保険に青イソメ胴突きを忍ばせておくとボウズを防げます。`;
  }

  // 4. Wind, Gust, Wave & Cold/Heat Field Adjustment
  const extraTempNote = sum.feelsLike !== null && sum.feelsLike <= 3
    ? ` 体感${sum.feelsLike}℃とかなり冷え込むため、防寒・手袋・カイロ必須です。`
    : sum.feelsLike !== null && sum.feelsLike >= 32
      ? ` 体感${sum.feelsLike}℃の猛暑のため、帽子・飲料・休憩を徹底してください。`
      : '';

  let adjust = '';
  if (effWind >= 6.5 || (sum.windGust ?? 0) >= 13) {
    adjust = `${sum.windDirJa}風が強め（実効${effWind}m/s・突風${sum.windGust ?? '-'}m/s・${sum.windRelLabel}）。糸フケでアタリが消えやすいため、オモリやルアーを一段重くして竿先を海面に下げ、風裏側・足元重視で攻めると快適です。${extraTempNote}`;
  } else if (sum.windSheltered && (sum.rawWind ?? 0) >= 4 && (spot.windShelterFactor ?? 0.72) <= 0.80) {
    adjust = `${sum.windDirJa}風の風裏（外気${sum.rawWind}m/s → 実効${effWind}m/s）で釣りやすい好条件。軽めのオモリ・ジグヘッドでも底やレンジが取りやすく、繊細なアタリを拾えます。${extraTempNote}`;
  } else if (sum.effWave !== null && sum.effWave >= 1.2) {
    adjust = `やや波気あり（実効${sum.effWave}m${sum.waveExposed ? '・正面波' : ''}）。波が這い上がる低い護岸・テトラ帯は避け、足場の高い安全エリアや港内側で無理なく釣ってください。${extraTempNote}`;
  } else {
    adjust = `風（${sum.windDirJa}${effWind}m/s・${sum.windRelLabel}）・波ともに落ち着いており、軽めの仕掛けで丁寧にレンジや底をトレースできる好コンディションです。${extraTempNote}`;
  }

  return { reality, movement, rig, adjust };
}

function parseRodProfile(rod) {
  const name = typeof rod === 'string' ? rod : (rod?.name || '');
  const spec = typeof rod === 'string' ? '' : (rod?.spec || '');
  const use = typeof rod === 'string' ? '' : (rod?.use || '');
  const text = `${name} ${spec} ${use}`;

  let minG = null;
  let maxG = null;
  const gMatch = text.match(/(\d+(?:\.\d+)?)\s*[〜~\-]\s*(\d+(?:\.\d+)?)\s*g/i);
  if (gMatch) {
    minG = Number(gMatch[1]);
    maxG = Number(gMatch[2]);
  } else {
    const gouMatch = text.match(/(\d+(?:\.\d+)?)\s*[〜~\-]\s*(\d+(?:\.\d+)?)\s*号/);
    if (gouMatch) {
      minG = Math.round(Number(gouMatch[1]) * 3.75 * 10) / 10;
      maxG = Math.round(Number(gouMatch[2]) * 3.75 * 10) / 10;
    }
  }

  const isThrowRod = /振出投げ|ショートスイング|投げ竿|サーフ振出|遠投磯|ちょい投げ/.test(text);
  const isLightLure = /アジング|メバリング|ライトゲーム|UL|ソリッドティップ/.test(text);
  const isEging = /エギング|エギ/.test(text);
  const isSurfOrSeaLure = /シーバス|サーフルアー|フラット|ショアジギ|ジギング|ML|MH|9\.|10\./.test(text) && !isThrowRod;
  const shortName = name.replace(/^ダイワ\s*|^シマノ\s*/i, '').trim() || name;

  return { name, shortName, spec, minG, maxG, isThrowRod, isLightLure, isEging, isSurfOrSeaLure };
}

/**
 * Generates concrete tackle recommendations (rod, reel, line, rig/lure weight)
 * tailored to spot terrain, cast restrictions, target fish, season & wind,
 * plus an honest zero-sycophancy compatibility check against registered tackle.
 */
export function buildTackleRecommendation({ spot, dayObj, sum, fishId, tackleMaster = null }) {
  const month = Number(dayObj.dateKey.slice(5, 7));
  const isWinter = [12, 1, 2].includes(month);
  const isAutumn = [9, 10, 11].includes(month);
  const pt = spot.pointType;
  const effWind = sum.effWind ?? 3;
  const effWave = sum.effWave ?? 0.5;
  const windy = effWind >= 4.5 || (sum.windGust ?? 0) >= 10 || effWave >= 1.0;
  const effectiveFishId = fishId === 'best' ? sum.fishId : fishId;

  let rod = '';
  let reel = '';
  let line = '';
  let rig = '';
  let shortSummary = '';
  let needCategory = 'bait_throw';
  let idealMinG = 15;
  let idealMaxG = 45;

  if (effectiveFishId === 'bouzu_escape') {
    if (spot.castRestricted) {
      rod = '万能竿・コンパクト竿・エギング竿 2.4〜3.0m（足元〜ちょい投げ対応）';
      reel = 'スピニング 2500〜3000番';
      line = 'ナイロン3号（または PE0.8〜1.0号＋リーダー3〜4号）';
      rig = isWinter
        ? `足元胴突き（袖5〜7号・オモリ${windy ? '8〜12号' : '5〜10号'}・青イソメ2〜3cm短め）＋周囲で回遊時のみサビキ4〜5号`
        : `サビキ4〜5号＋チューブアミ姫（オモリ${windy ? '8〜10号' : '6〜8号'}）＋足元胴突き（青イソメ）`;
      shortSummary = `万能竿2.4〜3m / 2500-3000番 / ${isWinter ? '足元胴突き(青イソメ)' : 'サビキ＋足元胴突き'}`;
      needCategory = 'bait_drop';
      idealMinG = 18;
      idealMaxG = 45;
    } else if (pt === 'surf') {
      rod = 'ちょい投げ竿・振出投げ竿 3.0〜3.9m（錘負荷10〜20号）';
      reel = 'スピニング 3000〜4000番';
      line = 'PE1.0〜1.5号＋力糸（またはナイロン3〜4号）';
      rig = `ジェット天秤/L型天秤（オモリ${windy ? '15〜20号' : '10〜15号'}）＋キス針6〜7号（ハリス1.5〜2号）＋青イソメ/ジャリメ`;
      shortSummary = `振出投げ竿3〜3.9m / 3000-4000番 / 天秤${windy ? '15-20号' : '10-15号'}＋青イソメ`;
      needCategory = 'bait_throw';
      idealMinG = 37;
      idealMaxG = 75;
    } else {
      rod = 'ちょい投げ竿・万能振出竿 2.7〜3.3m（錘負荷8〜15号）またはエギング竿 8.6ft M';
      reel = 'スピニング 2500〜3000番';
      line = 'PE0.8〜1.0号＋リーダー3〜4号（またはナイロン3号）';
      rig = isWinter
        ? `①天秤ちょい投げ（オモリ${windy ? '10〜15号' : '8〜12号'}・キス針6〜7号・青イソメ） ②足元胴突き（袖5〜7号・オモリ${windy ? '10号' : '6〜10号'}）`
        : `①サビキ4〜5号＋アミ姫（カゴ${windy ? '8〜10号' : '6〜8号'}） ②天秤ちょい投げ/足元胴突き（青イソメ）`;
      shortSummary = `万能/ちょい投げ竿2.7〜3.3m / 2500-3000番 / ${isWinter ? `天秤${windy ? '10-15号' : '8-12号'}・胴突き(青イソメ)` : 'サビキ＋ちょい投げ'}`;
      needCategory = 'bait_throw';
      idealMinG = 22;
      idealMaxG = 56;
    }
  } else if (effectiveFishId === 'hirame' || effectiveFishId === 'magochi') {
    if (spot.castRestricted) {
      rod = '万能竿・シーバス竿 8.6〜9.6ft M（泳がせ／手前ワーム用）';
      reel = 'スピニング 3000〜4000番';
      line = 'PE1.0〜1.2号＋フロロリーダー5〜6号';
      rig = '遠投禁止のため足元〜アンダースローの泳がせ仕掛け（小アジ/銀兵・オモリ8〜12号）または14〜20gワーム';
      shortSummary = '8.6〜9.6ft M / 3000-4000番 / 足元泳がせ(小アジ) or 軽量ワーム';
      needCategory = 'bait_drop';
      idealMinG = 20;
      idealMaxG = 45;
    } else {
      rod = pt === 'surf' ? 'サーフロッド 10〜10.6ft M〜MH（ルアー10〜45g）' : 'シーバス/フラットロッド 9.0〜9.6ft M（ルアー10〜35g）';
      reel = 'スピニング 4000番（ハイギア XG/HG）';
      line = 'PE1.0〜1.2号＋フロロリーダー5〜6号（20〜25lb）';
      rig = windy
        ? `向かい風/波対策：30〜40gシンペン・メタルジグ、または28gジグヘッド＋4インチシャッドワーム`
        : `20〜30gシンペン・120mmミノー・20gジグヘッド＋4インチシャッドワーム`;
      shortSummary = `${pt === 'surf' ? 'サーフ竿10ft M' : 'シーバス竿9.6ft M'} / 4000番 / PE1号 / ${windy ? '30-40gシンペン・ジグ' : '20-30gシンペン・ワーム'}`;
      needCategory = 'mid_lure';
      idealMinG = windy ? 28 : 18;
      idealMaxG = 42;
    }
  } else if (effectiveFishId === 'seabass') {
    rod = pt === 'surf' ? 'シーバス/サーフロッド 9.6〜10ft M' : 'シーバスロッド 8.6〜9.6ft ML〜M（ルアー7〜30g）';
    reel = 'スピニング 3000〜4000番';
    line = 'PE0.8〜1.0号＋フロロリーダー4〜5号（16〜20lb）';
    rig = windy
      ? '20〜26gバイブレーション・ヘビーシンペン（風切り優先）'
      : '9〜12cmミノー・シンペン（10〜20g）・14〜20gバイブレーション';
    shortSummary = `シーバス竿8.6〜9.6ft ML-M / 3000番 / PE1号 / ${windy ? '20-26gバイブ・シンペン' : '9-12cmミノー・シンペン'}`;
    needCategory = 'mid_lure';
    idealMinG = 10;
    idealMaxG = 28;
  } else if (effectiveFishId === 'blue_runner') {
    if (spot.castRestricted) {
      rod = '磯竿3号 / 振出投げ竿 3.0〜3.6m（泳がせ用）';
      reel = 'スピニング 3000〜4000番';
      line = 'PE1.2〜1.5号＋リーダー5〜6号（またはナイロン4号）';
      rig = '遠投禁止：サビキで釣った小アジの足元〜ちょい投げ泳がせ仕掛け（オモリ10〜15号）';
      shortSummary = '磯竿3号・振出竿 / 3000-4000番 / 小アジ泳がせ(オモリ10-15号)';
      needCategory = 'bait_drop';
      idealMinG = 35;
      idealMaxG = 60;
    } else {
      rod = 'ライトショアジギングロッド 9.6〜10ft M〜MH（ジグ20〜50g）';
      reel = 'スピニング 4000番（ハイギア）';
      line = 'PE1.2〜1.5号＋フロロリーダー6〜7号（25lb前後）';
      rig = `${windy ? '30〜40g' : '20〜40g'}メタルジグ（ブルピン・ゼブラグロー）または弓角・泳がせ釣り`;
      shortSummary = `LSJ竿9.6〜10ft M-MH / 4000番 / PE1.2-1.5号 / ${windy ? '30-40gジグ' : '20-40gジグ'}`;
      needCategory = 'heavy_lure';
      idealMinG = 25;
      idealMaxG = 45;
    }
  } else if (effectiveFishId === 'aji') {
    rod = 'サビキ用万能竿 2.7〜3.6m（錘6〜12号）またはアジングロッド 6〜7ft UL';
    reel = 'サビキ：2500〜3000番 ／ アジング：2000番';
    line = 'サビキ：ナイロン2〜3号（PE0.8号） ／ アジング：エステル0.3号 or PE0.2〜0.3号＋リーダー1号';
    rig = isAutumn
      ? `サビキ5〜6号＋アミ姫（カゴ${windy ? '10号' : '6〜8号'}）／ アジング${windy ? '1.5〜2g' : '1〜1.5g'}ジグ単`
      : `サビキ3〜5号＋アミ姫（カゴ${windy ? '8〜10号' : '6〜8号'}）／ アジング${windy ? '1.2〜1.5g' : '0.8〜1g'}ジグ単`;
    shortSummary = `万能竿2.7-3.6m(サビキ) or アジング竿6ft / ${isAutumn ? 'サビキ5-6号' : 'サビキ3-5号'}・ジグ単`;
    needCategory = 'light_or_sabiki';
    idealMinG = 1;
    idealMaxG = 38;
  } else if (effectiveFishId === 'mebaru') {
    rod = 'メバリング/ライトゲーム竿 7〜7.6ft UL〜L（ルアー0.5〜7g）または万能竿（胴突きエサ用）';
    reel = 'スピニング 2000〜2500番';
    line = 'ルアー：PE0.3〜0.4号＋リーダー1〜1.5号 ／ エサ：PE0.8号 or ナイロン2〜3号';
    rig = `①青イソメ胴突き・ブラクリ（オモリ${windy ? '8〜10号' : '3〜8号'}） ②${windy ? '2〜3g' : '1〜2g'}ジグヘッド＋1.5〜2インチワーム`;
    shortSummary = `ライト竿7ft UL-L(ワーム) or 万能竿(胴突き) / 2000-2500番 / 青イソメ胴突き・1-2gワーム`;
    needCategory = 'light_or_sabiki';
    idealMinG = 1;
    idealMaxG = 38;
  } else if (effectiveFishId === 'black_bream') {
    rod = 'チニングロッド 7.6〜8ft ML（ルアー3〜15g）または磯竿1.5号／ヘチ竿';
    reel = 'スピニング 2500〜3000番';
    line = 'PE0.6〜0.8号＋フロロリーダー2.5〜3号（フカセはナイロン2号）';
    rig = [6, 7, 8, 9, 10].includes(month)
      ? `フリーリグ${windy ? '7〜10g' : '5〜7g'}＋クロー系ワーム、またはヘチ落とし込み（カニ/青イソメ）`
      : 'ヘチ落とし込み・ブッコミ（青イソメ/コーン・オモリ8〜12号）またはウキフカセ';
    shortSummary = `チニング竿7.6ft ML / 2500-3000番 / PE0.6-0.8号 / フリーリグ・落とし込み`;
    needCategory = 'light_or_sabiki';
    idealMinG = 5;
    idealMaxG = 38;
  } else if (effectiveFishId === 'bigfin_squid') {
    rod = 'エギングロッド 8.3〜8.6ft ML〜M（エギ2.5〜3.5号）';
    reel = 'スピニング 2500〜3000番（シャロースプール）';
    line = 'PE0.6〜0.8号＋フロロリーダー2〜2.5号';
    rig = isAutumn ? `エギ2.5〜3.0号${windy ? '（ディープ/シンカー追加）' : ''}` : `エギ3.5号${windy ? '（ディープ/シンカー追加）' : '（ノーマル＆シャロー）'}`;
    shortSummary = `エギング竿8.3〜8.6ft ML-M / 2500番 / PE0.6号 / エギ${isAutumn ? '2.5-3.0号' : '3.5号'}`;
    needCategory = 'eging';
    idealMinG = 10;
    idealMaxG = 22;
  } else if (effectiveFishId === 'hairtail') {
    rod = 'シーバス/ワインドロッド 8.6〜9ft M（ルアー10〜30g）または磯竿2〜3号（電気ウキ）';
    reel = 'スピニング 3000番';
    line = 'PE0.8〜1.0号＋フロロ5号＋先糸ワイヤー（またはフロロ8〜10号）';
    rig = '引き釣りテンヤ（3〜5号）＋キビナゴ／ワインド14〜21g（グロー系）※歯対策のワイヤー必須';
    shortSummary = '8.6-9ft M / 3000番 / PE0.8-1号＋ワイヤー / テンヤ(キビナゴ)・ワインド';
    needCategory = 'mid_lure';
    idealMinG = 14;
    idealMaxG = 30;
  } else if (effectiveFishId === 'blackfin_seabass') {
    rod = 'ヒラスズキロッド 10.6〜11ft M〜MH（磯専用）＋磯スパイク＆救命胴衣必須';
    reel = 'スピニング 4000〜5000番（XG）';
    line = 'PE1.5〜2.0号＋フロロリーダー7〜8号（30lb）';
    rig = '120〜140mmリップレスミノー・シンペン（20〜35g）';
    shortSummary = 'ヒラ竿11ft MH / 4000-5000番 / PE1.5-2号 / 120-140mmミノー（※要磯装備）';
    needCategory = 'heavy_lure';
    idealMinG = 20;
    idealMaxG = 40;
  } else {
    rod = '万能竿・シーバス竿 8.6〜9.6ft M';
    reel = 'スピニング 3000番';
    line = 'PE0.8〜1.0号＋リーダー3〜4号';
    rig = FISH_MAP[effectiveFishId]?.gear || '足元胴突き・ちょい投げ（青イソメ）';
    shortSummary = '万能竿8.6-9.6ft M / 3000番 / PE0.8-1号';
    needCategory = 'bait_throw';
    idealMinG = 15;
    idealMaxG = 40;
  }

  // Evaluate compatibility against user's registered tackle (zero sycophancy!)
  const rods = (tackleMaster?.rods || []).map(parseRodProfile).filter((r) => r.name);
  const reels = tackleMaster?.reels || [];
  const primaryReel = reels[0] ? (typeof reels[0] === 'string' ? reels[0] : reels[0].name) : '';
  const reelLineUnconfirmed = reels.some((r) => typeof r !== 'string' && (!r.line || /未登録|未確認/.test(r.line)));
  const lineReminder = reelLineUnconfirmed
    ? ` ※${primaryReel || '手持ちリール'}の糸号数が未確認（${line.split('（')[0]}目安）。`
    : '';

  let myCheck = { status: 'none', badge: '', headline: '', detail: '' };

  if (rods.length > 0) {
    // Score each registered rod for this target & spot
    let best = null;
    for (const r of rods) {
      let status = 'partial';
      let headline = '';
      let detail = '';

      if (needCategory === 'bait_throw') {
        if (r.isThrowRod) {
          status = 'good';
          const optWeight = r.minG && r.minG >= 35 ? (windy ? '15号' : '10〜15号') : (windy ? '10〜12号' : '8〜10号');
          headline = `手持ち「${r.shortName}」で適合（天秤${optWeight}・胴突き◎）`;
          detail = `錘負荷に素直に合うエサ釣り（天秤ちょい投げ＋青イソメ／足元胴突き）が本領発揮。${r.minG && r.minG >= 35 ? '※20g前後の軽量ルアーは下限未満のため非推奨。' : ''}${lineReminder}`;
        } else if (r.isEging || r.isSurfOrSeaLure) {
          status = 'good';
          headline = `手持ち「${r.shortName}」でちょい投げ・胴突きOK`;
          detail = `オモリ5〜8号の軽いちょい投げ・足元胴突きなら高感度でそのまま対応できます。${lineReminder}`;
        } else {
          status = 'partial';
          headline = `手持ち「${r.shortName}」は足元・軽オモリ限定`;
          detail = `オモリ3〜5号程度の足元胴突きに絞れば対応可能です。${lineReminder}`;
        }
      } else if (needCategory === 'bait_drop') {
        if (r.isThrowRod) {
          status = spot.castRestricted ? 'partial' : 'good';
          headline = spot.castRestricted
            ? `遠投禁止：手持ち「${r.shortName}」は足元胴突き・アンダースロー限定`
            : `手持ち「${r.shortName}」で足元胴突き・泳がせ対応可`;
          detail = `オーバーヘッド遠投は不可ですが、足元に落とす胴突き（オモリ8〜12号＋青イソメ）やサビキ・足元泳がせなら問題なく使えます。${lineReminder}`;
        } else {
          status = 'good';
          headline = `手持ち「${r.shortName}」で足元狙い適合`;
          detail = `足元胴突き・サビキ・手前ワームに扱いやすい長さです。${lineReminder}`;
        }
      } else if (needCategory === 'light_or_sabiki') {
        if (r.isLightLure) {
          status = 'good';
          headline = `手持ち「${r.shortName}」でライトゲーム適合`;
          detail = `ジグ単・軽量ワームをそのまま快適に扱えます。${lineReminder}`;
        } else if (r.isThrowRod) {
          status = 'partial';
          headline = `手持ち「${r.shortName}」はエサ釣り専用（ライトワーム不可）`;
          detail = `1〜5gのジグ単・ワームは竿が硬く重いため物理的に不可。この竿で行くならサビキ（カゴ8〜10号）または足元胴突き・ブッコミ（オモリ10号＋青イソメ）へ振り切ってください。${lineReminder}`;
        } else {
          status = 'partial';
          headline = `手持ち「${r.shortName}」はエサ釣り・重めリグ寄り`;
          detail = `極軽量1gジグ単は扱いづらいため、フロートリグ・重めリグかエサ釣りが現実的です。${lineReminder}`;
        }
      } else if (needCategory === 'eging') {
        if (r.isEging) {
          status = 'good';
          headline = `手持ち「${r.shortName}」でエギング適合`;
          detail = `エギ2.5〜3.5号をそのまま快適にシャクれます。${lineReminder}`;
        } else {
          status = 'mismatch';
          headline = `手持ち「${r.shortName}」はエギング不向き`;
          detail = `エギ（10〜20g）は${r.minG ? `適正下限（${r.minG}g）未満で` : ''}繊細なシャクリやイカのアタリが取れません。専用エギング竿（8.3〜8.6ft ML〜M）推奨、手持ち竿で行くなら五目エサへ切替を。${lineReminder}`;
        }
      } else if (needCategory === 'mid_lure') {
        if (r.isSurfOrSeaLure || (r.isEging && pt !== 'surf')) {
          status = 'good';
          headline = `手持ち「${r.shortName}」でルアー適合`;
          detail = `20g前後のミノー・シンペン・バイブレーションを快適に投げられます。${lineReminder}`;
        } else if (r.isThrowRod) {
          status = 'mismatch';
          headline = `手持ち「${r.shortName}」は20g前後ルアー不向き`;
          detail = `${r.minG ? `適正錘負荷の下限（${r.minG}g）を下回るため` : '振出投げ竿のため'}20gルアーは飛距離・底取り感度とも大きく落ちます。この竿で戦うなら35〜40g級ジグか天秤エサへ切替、ルアー本命なら9〜10ft Mのルアー竿が必須です。${lineReminder}`;
        } else {
          status = 'partial';
          headline = `手持ち「${r.shortName}」は軽めルアー限定`;
          detail = `竿の許容重量内のルアーに絞って運用してください。${lineReminder}`;
        }
      } else if (needCategory === 'heavy_lure') {
        if (r.isSurfOrSeaLure) {
          status = 'good';
          headline = `手持ち「${r.shortName}」でショアジギ適合`;
          detail = `30〜40gジグやミノーをそのまま扱えます。${lineReminder}`;
        } else if (r.isThrowRod && effectiveFishId === 'blue_runner') {
          status = 'partial';
          headline = `手持ち「${r.shortName}」は40gジグただ巻き／泳がせなら可`;
          detail = `重めの振出竿のため激しい連続シャクリは疲労しますが、40g級メタルジグのただ巻き・弓角・小アジ泳がせ（オモリ10〜15号）なら錘負荷に適合します。${lineReminder}`;
        } else {
          status = 'mismatch';
          headline = `手持ち「${r.shortName}」はこの釣法に不向き`;
          detail = `外洋の重いルアー操作や磯のやり取りには専用ロッド（${rod}）が必要です。${lineReminder}`;
        }
      }

      const rank = status === 'good' ? 3 : status === 'partial' ? 2 : 1;
      if (!best || rank > best.rank) {
        best = { rank, status, headline, detail };
      }
    }

    if (best) {
      myCheck = {
        status: best.status,
        badge: best.status === 'good' ? '✅ 手持ち適合' : best.status === 'partial' ? '△ 条件付き対応' : '⚠ 手持ち竿不向き',
        headline: best.headline,
        detail: best.detail,
      };
    }
  }

  return {
    ideal: { rod, reel, line, rig, shortSummary },
    myCheck,
  };
}

