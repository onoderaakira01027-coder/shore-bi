/**
 * SHORE BI v5.1 Browser Scoring & Live Open-Meteo Engine
 * - Live parallel fetch: Open-Meteo Weather (15 days) + Marine (8 days)
 * - Pinpoint wind-shelter, wave-shelter, cast-bearing, and 4-constituent approximate tide
 * - 10 species + bouzu_escape scoring with 2-tier Week1 (precise) / Week2 (long-range) verdicts
 */

export const FISH_MASTERS = [
  { id: 'bouzu_escape', name: '★ ボウズ逃れ（五目エサ）', short: '五目エサ', isMetaMode: true, w: { tide: 0.55, mazume: 1.0, pressure: 0.4, wave: 1.3, turb: 0.75, temp: 0.9, wind: 1.4, moon: 0.1 }, dayB: 10, mazB: 14, nightB: 2, prefT: ['pier', 'bay'], temp: [15, 25], peak: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], shoulder: [], offMult: 1.0, gear: '①足元胴突き(ハリス1.5〜2号＋オモリ3〜5号＋青イソメ/サバ切身) ②ちょい投げ(オモリ5〜8号＋キス針7号) ③サビキ4〜5号＋チューブアミ姫' },
  { id: 'aji', name: 'アジ', short: 'アジ', w: { tide: 1.1, mazume: 1.6, pressure: 0.7, wave: 0.6, turb: 1.0, temp: 0.9, wind: 1.3, moon: 0.5 }, dayB: -6, mazB: 16, nightB: 12, prefT: ['pier', 'bay'], temp: [14, 25], peak: [5, 6, 7, 9, 10, 11], shoulder: [4, 8, 12], offMult: 0.38, gear: 'サビキ釣り（4〜6号・アミ姫） or アジング1gジグ単' },
  { id: 'mebaru', name: 'メバル・カサゴ（根魚）', short: '根魚', w: { tide: 1.0, mazume: 1.0, pressure: 0.7, wave: 0.9, turb: 1.1, temp: 0.9, wind: 1.4, moon: 0.7 }, dayB: -14, mazB: 10, nightB: 18, prefT: ['rock', 'pier', 'bay'], temp: [9, 19], peak: [12, 1, 2, 3, 4, 5], shoulder: [10, 11, 6], offMult: 0.42, gear: '胴突きブラクリ（青イソメ） or 1〜2gジグヘッドワーム' },
  { id: 'hirame', name: 'ヒラメ', short: 'ヒラメ', w: { tide: 1.0, mazume: 1.3, pressure: 0.9, wave: 1.0, turb: 1.3, temp: 1.1, wind: 1.0, moon: 0.3 }, dayB: 2, mazB: 14, nightB: -26, prefT: ['surf', 'pier'], temp: [13, 22], peak: [10, 11, 12, 4, 5], shoulder: [1, 2, 3, 6, 9], offMult: 0.38, gear: 'ミノー120mm / 20〜30gシンペン・ジグヘッドワーム' },
  { id: 'seabass', name: 'スズキ（シーバス）', short: 'スズキ', w: { tide: 1.4, mazume: 1.2, pressure: 1.0, wave: 0.9, turb: 0.4, temp: 0.9, wind: 0.8, moon: 0.6 }, dayB: -8, mazB: 12, nightB: 14, prefT: ['bay', 'surf', 'pier'], temp: [12, 24], peak: [4, 5, 6, 9, 10, 11], shoulder: [3, 7, 8, 12], offMult: 0.58, gear: '9〜12cmフローティングミノー / バイブレーション' },
  { id: 'black_bream', name: 'クロダイ', short: 'クロダイ', w: { tide: 1.2, mazume: 0.9, pressure: 1.0, wave: 0.6, turb: 0.3, temp: 1.0, wind: 0.8, moon: 0.4 }, dayB: 6, mazB: 10, nightB: 2, prefT: ['bay', 'pier', 'rock'], temp: [14, 26], peak: [3, 4, 5, 6, 7, 8, 9, 10], shoulder: [11, 2], offMult: 0.45, gear: 'ウキフカセ / ヘチ落とし込み / フリーリグ5〜7g' },
  { id: 'blue_runner', name: '青物（イナダ・サバ）', short: '青物', w: { tide: 1.2, mazume: 1.6, pressure: 0.8, wave: 0.8, turb: 1.2, temp: 1.0, wind: 0.9, moon: 0.4 }, dayB: 4, mazB: 18, nightB: -28, prefT: ['pier', 'surf', 'rock'], temp: [16, 26], peak: [9, 10, 11], shoulder: [5, 6, 7, 8, 12], offMult: 0.35, gear: '20〜40gメタルジグ / 弓角 / 飲ませ釣り' },
  { id: 'magochi', name: 'マゴチ', short: 'マゴチ', w: { tide: 1.0, mazume: 1.0, pressure: 0.8, wave: 0.9, turb: 1.0, temp: 1.2, wind: 0.9, moon: 0.3 }, dayB: 10, mazB: 10, nightB: -24, prefT: ['surf', 'bay', 'pier'], temp: [18, 28], peak: [6, 7, 8, 9], shoulder: [5, 10, 11], offMult: 0.35, gear: '20gジグヘッド＋シャッドテールワーム（底トントン）' },
  { id: 'bigfin_squid', name: 'アオリイカ', short: 'アオリイカ', w: { tide: 1.1, mazume: 1.3, pressure: 0.8, wave: 1.0, turb: 1.9, temp: 1.3, wind: 1.6, moon: 1.3 }, dayB: 0, mazB: 14, nightB: 8, prefT: ['rock', 'pier'], temp: [16, 26], peak: [4, 5, 6, 9, 10, 11], shoulder: [3, 7, 12], offMult: 0.35, gear: 'エギ2.5〜3.5号（秋2.5〜3号／春3.5号）' },
  { id: 'hairtail', name: 'タチウオ', short: 'タチウオ', w: { tide: 1.0, mazume: 1.5, pressure: 0.8, wave: 0.8, turb: 1.1, temp: 1.1, wind: 1.0, moon: 0.8 }, dayB: -38, mazB: 18, nightB: 12, prefT: ['pier', 'bay', 'surf'], temp: [15, 24], peak: [8, 9, 10, 11], shoulder: [7, 12], offMult: 0.35, gear: 'テンヤ＋キビナゴ / ワインド（ワイヤーリーダー推奨）' },
  { id: 'blackfin_seabass', name: 'ヒラスズキ', short: 'ヒラスズキ', w: { tide: 1.0, mazume: 1.3, pressure: 0.9, wave: 1.7, turb: 0.9, temp: 1.0, wind: 0.6, moon: 0.4 }, dayB: 0, mazB: 14, nightB: -10, prefT: ['rock', 'surf'], temp: [13, 22], peak: [11, 12, 1, 2, 3, 4], shoulder: [5, 10], offMult: 0.38, gear: '120〜140mmリップレスミノー（磯スパイク＆救命胴衣必須）' },
];

export const FISH_MAP = Object.fromEntries(FISH_MASTERS.map((f) => [f.id, f]));

const AREA_PRESENCE = {
  south_boso:    { bouzu_escape: 1.0, hirame: 0.9, magochi: 0.8, blue_runner: 1.0, seabass: 0.8, blackfin_seabass: 1.0, aji: 1.0, mebaru: 1.0, black_bream: 1.0, bigfin_squid: 1.0, hairtail: 0.6 },
  ibaraki_oarai: { bouzu_escape: 1.0, hirame: 1.0, magochi: 1.0, blue_runner: 0.9, seabass: 1.0, blackfin_seabass: 0.1, aji: 1.0, mebaru: 1.0, black_bream: 0.9, bigfin_squid: 0.2, hairtail: 0.3 },
  tokyo_bay_in:  { bouzu_escape: 1.0, hirame: 0.2, magochi: 0.9, blue_runner: 0.6, seabass: 1.0, blackfin_seabass: 0.0, aji: 1.0, mebaru: 0.9, black_bream: 1.0, bigfin_squid: 0.0, hairtail: 0.8 },
  yokosuka:      { bouzu_escape: 1.0, hirame: 0.4, magochi: 0.7, blue_runner: 0.9, seabass: 0.9, blackfin_seabass: 0.2, aji: 1.0, mebaru: 1.0, black_bream: 1.0, bigfin_squid: 0.7, hairtail: 0.9 },
  miura:         { bouzu_escape: 1.0, hirame: 0.5, magochi: 0.6, blue_runner: 0.9, seabass: 0.8, blackfin_seabass: 0.9, aji: 0.9, mebaru: 1.0, black_bream: 1.0, bigfin_squid: 1.0, hairtail: 0.5 },
  shonan_seisho: { bouzu_escape: 1.0, hirame: 1.0, magochi: 1.0, blue_runner: 1.0, seabass: 0.9, blackfin_seabass: 0.5, aji: 0.8, mebaru: 0.7, black_bream: 0.7, bigfin_squid: 0.7, hairtail: 0.7 },
  default:       { bouzu_escape: 1.0, hirame: 0.8, magochi: 0.8, blue_runner: 0.9, seabass: 0.9, blackfin_seabass: 0.5, aji: 0.9, mebaru: 0.9, black_bream: 0.9, bigfin_squid: 0.7, hairtail: 0.7 },
};

const WAVE_PEN_MULT = { surf: 1.0, rock: 1.25, pier: 0.9, bay: 0.55 };
const TURB_PEN_MULT = { bay: 1.4, surf: 1.2, pier: 1.0, rock: 0.7 };
export const PT_LABELS = { surf: 'サーフ', rock: '地磯', pier: '堤防・桟橋', bay: '内湾・河口' };
export const BEARING_LABELS = { 0: '北向き', 45: '北東向き', 90: '東向き', 135: '南東向き', 180: '南向き', 225: '南西向き', 270: '西向き', 315: '北西向き' };

const DEG = Math.PI / 180;
const normDeg = (d) => ((d % 360) + 360) % 360;
const angDiff = (a, b) => {
  const d = Math.abs(normDeg(a) - normDeg(b));
  return d > 180 ? 360 - d : d;
};
const windDirJa = (d) => ['北', '北東', '東', '南東', '南', '南西', '西', '北西'][Math.round(normDeg(d) / 45) % 8];

function isWindSheltered(windDeg, ranges) {
  if (!Array.isArray(ranges) || ranges.length === 0) return false;
  const w = normDeg(windDeg);
  return ranges.some(([min, max]) => w >= min && w <= max);
}

// Tide & Astro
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
function tideHeight(ms, h) {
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
function sunTimesJst(dateKey) {
  const [y, m, day] = dateKey.split('-').map(Number);
  const doy = Math.floor((Date.UTC(y, m - 1, day) - Date.UTC(y, 0, 0)) / 86400000);
  const decl = 23.44 * Math.sin(((2 * Math.PI) / 365) * (doy - 81));
  const cosH = Math.max(-0.99, Math.min(0.99, -Math.tan(35.0 * DEG) * Math.tan(decl * DEG)));
  const half = (Math.acos(cosH) / DEG) / 15;
  return { sunrise: 11.7 - half, sunset: 11.7 + half };
}
function calcTide(ms, dateKey, hour, harm) {
  const cur = tideHeight(ms, harm);
  const rate = tideHeight(ms + 1800000, harm) - tideHeight(ms - 1800000, harm);
  const dir = Math.abs(rate) < 3.5 ? 'slack' : rate > 0 ? 'rising' : 'falling';
  const maxR = Math.max(20, (harm.m2Amp + harm.s2Amp) * 0.52);
  const normRate = Math.min(1, Math.abs(rate) / maxR);
  const age = moonAgeAt(ms);
  const sun = sunTimesJst(dateKey);
  const isM = Math.abs(hour + 0.5 - sun.sunrise) <= 1.25;
  const isE = Math.abs(hour + 0.5 - sun.sunset) <= 1.25;
  const isDay = hour + 0.5 >= sun.sunrise + 0.9 && hour + 0.5 <= sun.sunset - 0.9;
  const isNight = !isDay && !isM && !isE;
  return {
    tideHeightCm: Math.round(cur * 10) / 10,
    tideRateCmPerHr: Math.round(rate * 10) / 10,
    tideDirection: dir,
    isTide3to7: dir !== 'slack' && normRate >= 0.48,
    moonAge: Math.round(age * 10) / 10,
    tideName: tideNameFromMoon(age),
    isM, isE, isDay, isNight,
  };
}

// Live fetch per spot
async function fetchSpotHours(spot, tidePort) {
  const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${spot.lat.toFixed(4)}&longitude=${spot.lon.toFixed(4)}&hourly=wind_speed_10m,wind_direction_10m,pressure_msl,precipitation,cloud_cover,weather_code&wind_speed_unit=ms&timezone=Asia%2FTokyo&past_days=2&forecast_days=15`;
  const mLat = spot.marineLat ?? spot.lat;
  const mLon = spot.marineLon ?? spot.lon;
  const mUrl = `https://marine-api.open-meteo.com/v1/marine?latitude=${mLat.toFixed(4)}&longitude=${mLon.toFixed(4)}&hourly=wave_height,swell_wave_period,sea_surface_temperature&timezone=Asia%2FTokyo&past_days=2&forecast_days=8`;

  const [wRes, mRes] = await Promise.all([fetch(wUrl), fetch(mUrl).catch(() => null)]);
  if (!wRes.ok) throw new Error(`気象API取得失敗 (${wRes.status}) : ${spot.name}`);
  const wj = await wRes.json();
  const mj = mRes && mRes.ok ? await mRes.json() : null;

  const times = wj.hourly?.time || [];
  const mIdx = new Map();
  (mj?.hourly?.time || []).forEach((t, i) => mIdx.set(t, i));

  const jstNow = new Date(Date.now() + 9 * 3600000);
  const todayDateKey = `${jstNow.getUTCFullYear()}-${String(jstNow.getUTCMonth() + 1).padStart(2, '0')}-${String(jstNow.getUTCDate()).padStart(2, '0')}`;
  let start = times.findIndex((t) => t.startsWith(todayDateKey + 'T00:00'));
  if (start < 0) start = Math.max(0, times.length - 336);

  const end = Math.min(times.length, start + 336);
  const wSpd = wj.hourly.wind_speed_10m || [];
  const wDir = wj.hourly.wind_direction_10m || [];
  const pMsl = wj.hourly.pressure_msl || [];
  const prec = wj.hourly.precipitation || [];
  const cld = wj.hourly.cloud_cover || [];
  const wcd = wj.hourly.weather_code || [];

  const mWav = mj?.hourly?.wave_height || [];
  const mSwl = mj?.hourly?.swell_wave_period || [];
  const mTmp = mj?.hourly?.sea_surface_temperature || [];

  const rows = [];
  for (let i = start; i < end; i++) {
    const t = times[i];
    const ms = new Date(`${t}:00+09:00`).getTime();
    const dateKey = t.slice(0, 10);
    const hour = Number(t.slice(11, 13));
    const month = Number(t.slice(5, 7));

    let p24 = 0;
    for (let k = Math.max(0, i - 23); k <= i; k++) p24 += Number(prec[k] ?? 0);

    const mi = mIdx.get(t);
    const rw = mi !== undefined && mWav[mi] != null ? Number(mWav[mi]) : null;
    const rs = mi !== undefined && mSwl[mi] != null ? Number(mSwl[mi]) : null;
    const rt = mi !== undefined && mTmp[mi] != null ? Number(mTmp[mi]) : null;
    let t24 = null;
    if (rt !== null && i >= 24) {
      const pi = mIdx.get(times[i - 24]);
      if (pi !== undefined && mTmp[pi] != null) t24 = Math.round((rt - Number(mTmp[pi])) * 10) / 10;
    }

    const rawWind = Math.round(Number(wSpd[i] ?? 0) * 10) / 10;
    const windDir = Math.round(Number(wDir[i] ?? 0));
    const sheltered = isWindSheltered(windDir, spot.windShelterRanges);
    const effWind = Math.round((sheltered ? rawWind * 0.65 : rawWind) * 10) / 10;
    const effWave = rw !== null ? Math.round(rw * (spot.waveShelterFactor ?? 1.0) * 100) / 100 : null;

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
    const tide = calcTide(ms, dateKey, hour, tidePort);

    rows.push({
      index: rows.length,
      dayIndex,
      forecastTier,
      dateKey,
      hour,
      month,
      rawWind,
      effWind,
      windDir,
      windSheltered: sheltered,
      pressureMsl: Math.round(Number(pMsl[i] ?? 1013) * 10) / 10,
      pressureChange3h: Math.round((Number(pMsl[i] ?? 1013) - Number(pMsl[Math.max(0, i - 3)] ?? 1013)) * 10) / 10,
      precip1h: Math.round(Number(prec[i] ?? 0) * 10) / 10,
      precip24h: Math.round(p24 * 10) / 10,
      cloudCover: Math.round(Number(cld[i] ?? 40)),
      weatherCode: Number(wcd[i] ?? 1),
      rawWave: rw !== null ? Math.round(rw * 100) / 100 : null,
      effWave,
      swellPeriod: rs !== null ? Math.round(rs * 10) / 10 : null,
      seaTemp: rt !== null ? Math.round(rt * 10) / 10 : null,
      seaTempChange24h: t24,
      marineMissing: rw === null || rs === null || rt === null,
      onshoreBait,
      ...tide,
    });
  }
  return rows;
}

function evalSafety(env, spot) {
  const out = [];
  const isW2 = env.forecastTier === 'week2';
  if (env.rawWind >= 14 || env.effWind >= 12) out.push({ sev: 'danger', label: '暴風警報級', metric: `実効${env.effWind}m/s (外気${env.rawWind}m/s)` });
  else if (env.effWind >= 9.5) out.push({ sev: 'warning', label: '強風注意', metric: `実効${env.effWind}m/s` });

  if (!isW2 && env.marineMissing) {
    out.push({ sev: 'warning', label: '海象欠損', metric: '気象庁予報要確認' });
  }
  if (env.effWave !== null) {
    const dangerWave = spot.pointType === 'rock' ? 1.8 : spot.pointType === 'surf' ? 2.2 : 2.5;
    const warnWave = spot.pointType === 'rock' ? 1.3 : spot.pointType === 'surf' ? 1.6 : 2.0;
    if (env.effWave >= dangerWave || (env.rawWave !== null && env.rawWave >= 3.2)) {
      out.push({ sev: 'danger', label: '高波危険', metric: `実効${env.effWave}m (沖${env.rawWave}m)` });
    } else if (env.effWave >= warnWave) {
      out.push({ sev: 'warning', label: '波高注意', metric: `実効${env.effWave}m` });
    }
  }
  if (env.swellPeriod !== null && env.effWave !== null && env.swellPeriod >= 11 && env.effWave >= 1.0) {
    out.push({ sev: spot.pointType === 'rock' ? 'danger' : 'warning', label: '長周期うねり', metric: `${env.swellPeriod}s / ${env.effWave}m` });
  }
  if ([95, 96, 99].includes(env.weatherCode)) out.push({ sev: 'danger', label: '雷雨危険', metric: '即撤退' });
  else if (env.precip1h >= 5) out.push({ sev: 'warning', label: '強雨', metric: `${env.precip1h}mm/h` });
  return out;
}

function scoreFishAtHour(env, spot, areaId, fish) {
  const presenceMap = AREA_PRESENCE[areaId] || AREA_PRESENCE.default;
  const pArea = presenceMap[fish.id] ?? 0.5;
  if (pArea === 0) return { fishId: fish.id, score: 0, rank: '対象外' };

  const pt = spot.pointType;
  const isW2 = env.forecastTier === 'week2';
  const windRel = angDiff(env.windDir, spot.castBearing);

  let gA = 0;
  const tideFlow = env.isTide3to7 ? 10 : env.tideDirection === 'slack' ? -6 : 4;
  const tideRange = env.tideName === '大潮' ? 4 : env.tideName === '中潮' ? 3 : env.tideName === '小潮' ? -2 : 0;
  gA += (tideFlow + tideRange) * fish.w.tide;

  let tod = 0;
  const isWinter = [12, 1, 2, 3].includes(env.month);
  const isMidSummer = [7, 8].includes(env.month);
  if (fish.id === 'bouzu_escape' && isWinter) {
    // 冬季の五目エサは真昼間が渋く、夕マヅメ〜日没直後(15〜20時)と朝マヅメが圧倒的に有利
    if (env.isE) tod = 18;
    else if (env.isM) tod = 15;
    else if (env.hour >= 17 && env.hour <= 20) tod = 10;
    else if (env.isDay) tod = 2;
    else tod = 0;
  } else if (fish.id === 'bouzu_escape' && isMidSummer) {
    // 真夏(7〜8月)の炎天下ド真ん中(11〜15時)は浅場水温上昇で渋く、朝夕マヅメが圧倒的に有利
    if (env.isM || env.isE) tod = 16;
    else if (env.isDay && env.hour >= 11 && env.hour <= 15) tod = 4;
    else if (env.isDay) tod = 10;
    else tod = 5;
  } else if (fish.id === 'bigfin_squid') {
    // アオリイカ：秋(9〜11月)は新子で日中サイトも成立、春(4〜6月)は親イカでマヅメ＆夜重視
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

  let gB = 0;
  if (!isW2 && env.effWave !== null) {
    let wPt = 0;
    if (fish.sarashi) {
      if (env.effWave >= 1.2 && env.effWave <= 2.4) wPt = 14;
      else if (env.effWave >= 2.8) wPt = -25;
      else if (env.effWave < 0.7) wPt = -12;
      else wPt = 4;
    } else {
      if (env.effWave <= 0.6) wPt = 6;
      else if (env.effWave <= 1.1) wPt = 2;
      else if (env.effWave <= 1.6) wPt = -6 * WAVE_PEN_MULT[pt];
      else wPt = -16 * WAVE_PEN_MULT[pt];
    }
    gB += wPt * fish.w.wave;
  }

  let turb = 0;
  if (env.precip24h >= 30) turb = -14 * TURB_PEN_MULT[pt];
  else if (env.precip24h >= 12) turb = -6 * TURB_PEN_MULT[pt];
  else if (env.precip24h >= 3 && env.precip24h < 12 && (fish.id === 'seabass' || fish.id === 'black_bream')) turb = 4;
  gB += turb * fish.w.turb;

  if (!isW2 && env.seaTemp !== null) {
    const [tmin, tmax] = fish.temp;
    let tPt = 0;
    if (env.seaTemp >= tmin && env.seaTemp <= tmax) tPt = 5;
    else {
      const diff = env.seaTemp < tmin ? tmin - env.seaTemp : env.seaTemp - tmax;
      const slope = fish.id === 'bouzu_escape' ? 3.2 : 4.5;
      tPt = -Math.min(18, diff * slope);
    }
    if (env.seaTempChange24h !== null && env.seaTempChange24h <= -1.5) tPt -= 6;
    gB += tPt * fish.w.temp;
  }

  let gC = 0;
  let windPt = 0;
  if (env.effWind <= 3.0) {
    windPt = 6;
  } else if (env.effWind <= 6.0) {
    if (windRel >= 130) windPt = 5;
    else if (windRel <= 50) windPt = -4;
    else windPt = -2;
  } else if (env.effWind <= 9.0) {
    if (windRel >= 130) windPt = 1;
    else if (windRel <= 50) windPt = -14;
    else windPt = -10;
  } else {
    windPt = -22;
  }
  if (env.windSheltered && env.rawWind >= 4.0) windPt += 5;
  gC += windPt * fish.w.wind;

  if (fish.id === 'bigfin_squid' && env.isNight) {
    const isFull = Math.abs(env.moonAge - 14.8) <= 2.5;
    if (isFull && env.cloudCover <= 45) gC += 7 * fish.w.moon;
    else if (isFull && env.cloudCover > 75) gC -= 2;
  }

  let ptBonus = fish.prefT.includes(pt) ? 5 : -4;
  if (fish.id === 'bouzu_escape') {
    if (pt === 'pier' || pt === 'bay') ptBonus = 10;
    else if (pt === 'surf') ptBonus = (spot.waveShelterFactor ?? 1.0) >= 0.95 ? -9 : -3;
    else if (pt === 'rock') ptBonus = -12;
  }
  const spotBonus = Math.round(((spot.fishBonus && spot.fishBonus[fish.id]) || 0) * (fish.id === 'bouzu_escape' ? 0.7 : 0.6));
  const baitBonus = env.onshoreBait && ['blue_runner', 'seabass', 'hirame', 'aji', 'bouzu_escape'].includes(fish.id) ? 4 : 0;

  // 冬期(12〜3月)の五目エサは夏秋よりベース活性が落ちる現実を反映
  let winterBaseOffset = 0;
  if (fish.id === 'bouzu_escape' && isWinter) {
    winterBaseOffset = areaId === 'ibaraki_oarai' ? -6 : -4;
  }

  // 3段階シーズン補正：最盛期(1.0) / 端境期・準シーズン(0.76) / オフシーズン(offMult)
  let pSeason = fish.offMult ?? 0.38;
  if (Array.isArray(fish.peak) && fish.peak.includes(env.month)) pSeason = 1.0;
  else if (Array.isArray(fish.shoulder) && fish.shoulder.includes(env.month)) pSeason = 0.76;
  const pTotal = Math.min(1.0, pArea * pSeason);

  const raw = 42 + winterBaseOffset + gA * 0.50 + gB * 0.48 + gC * 0.58 + ptBonus + spotBonus + baitBonus;
  const finalScore = Math.max(0, Math.min(98, Math.round(raw * pTotal)));
  const rank = finalScore >= 76 ? '激熱' : finalScore >= 62 ? '好機' : finalScore >= 46 ? '成立' : '渋い';
  return { fishId: fish.id, score: finalScore, rank };
}

function summarizeSpotDay(spot, dayHours, areaId) {
  const tier = dayHours[0]?.forecastTier || 'week1';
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
      rawWind: h.rawWind,
      effWind: h.effWind,
      windDir: h.windDir,
      windDirJa: windDirJa(h.windDir),
      windSheltered: h.windSheltered,
      windRel: Math.round(angDiff(h.windDir, spot.castBearing)),
      rawWave: tier === 'week2' ? null : h.rawWave,
      effWave: tier === 'week2' ? null : h.effWave,
      swell: tier === 'week2' ? null : h.swellPeriod,
      seaTemp: tier === 'week2' ? null : h.seaTemp,
      precip24h: h.precip24h,
      tideCm: Math.round(h.tideHeightCm),
      tideDir: h.tideDirection,
      tideName: h.tideName,
      maz: h.isM || h.isE,
      danger: hasDanger,
      warn: hasWarn,
      alerts: alerts.map((a) => `${a.label}(${a.metric})`),
    });
  }

  function evalVerdictForFish(fishKey) {
    let bestHourObj = hourly[6] || hourly[0];
    let bestEffScore = -999;
    let safeHours = 0;
    let dangerHours = 0;
    let marineMissingHours = 0;

    for (const hr of hourly) {
      const rawVal = fishKey === 'best' ? hr.bestScore : (hr.byFish[fishKey] ?? 0);
      if (hr.danger) dangerHours++;
      else safeHours++;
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
    const allDanger = safeHours === 0 || dangerHours >= 18;

    let verdict, label;
    if (tier === 'week2') {
      if (allDanger || bestHourObj.danger) { verdict = 'nogo'; label = '× 荒天予想'; }
      else if (bestHourObj.warn) { verdict = 'caution'; label = '△ 天気注意'; }
      else if (score >= 74) { verdict = 'go_prime'; label = '☆ 潮・予報◎'; }
      else if (score >= 56) { verdict = 'go'; label = '○ 予定候補'; }
      else { verdict = 'caution'; label = '△ 渋め目安'; }
    } else {
      if (marineMissingHours >= 20) { verdict = 'nogo'; label = '× 海象不明'; }
      else if (allDanger || bestHourObj.danger) { verdict = 'nogo'; label = '× 中止推奨'; }
      else if (bestHourObj.warn) { verdict = 'caution'; label = '△ 注意'; }
      else if (score >= 74) { verdict = 'go_prime'; label = '◎ 狙い目'; }
      else if (score >= 56) { verdict = 'go'; label = '○ 成立'; }
      else { verdict = 'caution'; label = '△ 渋め'; }
    }

    const windRelLabel = bestHourObj.windRel >= 130 ? '追い風' : bestHourObj.windRel <= 50 ? '向かい風' : '横風';
    const tags = [];
    if (bestHourObj.windSheltered && bestHourObj.rawWind >= 4) tags.push('風裏◎');
    if (windRelLabel === '追い風' && bestHourObj.effWind >= 3) tags.push('追い風');
    if (spot.waveShelterFactor <= 0.65 && bestHourObj.rawWave !== null && bestHourObj.rawWave >= 1.2) tags.push('波裏◎');
    if (bestHourObj.maz) tags.push('マヅメ');

    return {
      score,
      verdict,
      label,
      bestHour: bestHourObj.h,
      fishId,
      fishShort: FISH_MAP[fishId]?.short || fishId,
      effWind: bestHourObj.effWind,
      rawWind: bestHourObj.rawWind,
      windDirJa: bestHourObj.windDirJa,
      windRelLabel,
      windSheltered: bestHourObj.windSheltered,
      effWave: bestHourObj.effWave,
      rawWave: bestHourObj.rawWave,
      seaTemp: bestHourObj.seaTemp,
      tideName: bestHourObj.tideName,
      tags,
      alerts: bestHourObj.alerts,
    };
  }

  const summaries = { best: evalVerdictForFish('best') };
  for (const f of FISH_MASTERS) summaries[f.id] = evalVerdictForFish(f.id);

  return {
    dateKey: dayHours[0].dateKey,
    tier,
    tideName: dayHours[12]?.tideName || dayHours[0].tideName,
    summaries,
    hourly,
  };
}

const CACHE_TTL_MS = 20 * 60 * 1000;

export async function fetchGroupForecast(groupKey, groupConfig, { forceRefresh = false } = {}) {
  const cacheKey = `shore_bi_v53_${groupKey}`;
  let staleCached = null;
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const cached = JSON.parse(raw);
      if (cached && cached.spotCount === groupConfig.spots.length && cached.payload) {
        staleCached = cached.payload;
        if (!forceRefresh && Date.now() - cached.savedAt < CACHE_TTL_MS) {
          return { ...cached.payload, fromCache: true, offlineFallback: false };
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  let allHours;
  try {
    allHours = await Promise.all(groupConfig.spots.map((sp) => fetchSpotHours(sp, groupConfig.tidePort)));
  } catch (err) {
    if (staleCached) {
      return { ...staleCached, fromCache: true, offlineFallback: true };
    }
    throw err;
  }
  const dateSet = new Set();
  allHours[0].forEach((h) => dateSet.add(h.dateKey));
  const dates = Array.from(dateSet).slice(0, 14);

  const spots = groupConfig.spots.map((sp, idx) => {
    const hrs = allHours[idx];
    const days = dates.map((dk) => summarizeSpotDay(sp, hrs.filter((h) => h.dateKey === dk), groupConfig.areaId));
    return {
      id: sp.id,
      name: sp.name,
      shortName: sp.shortName || sp.name,
      lat: sp.lat,
      lon: sp.lon,
      pointType: sp.pointType,
      pointTypeLabel: PT_LABELS[sp.pointType] || sp.pointType,
      castBearing: sp.castBearing,
      bearingLabel: BEARING_LABELS[sp.castBearing] || `${sp.castBearing}°`,
      waveShelterFactor: sp.waveShelterFactor ?? 1.0,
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
    tidePortName: groupConfig.tidePort?.name || '',
    excludedNotices: groupConfig.excludedNotices || [],
    fetchedAtJst,
    dates,
    spots,
  };

  try {
    localStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), spotCount: groupConfig.spots.length, payload }));
  } catch {
    // ignore quota errors
  }

  return { ...payload, fromCache: false, offlineFallback: false };
}

/**
 * Generates concrete, honest, real-world field advice tailored to
 * season (3-tier peak/shoulder/off), sea temperature, spot terrain,
 * wind/wave, all 10 species + bouzu_escape, and time window.
 */
export function buildTacticalAdvice({ spot, dayObj, sum, fishId, timeWindow }) {
  const month = Number(dayObj.dateKey.slice(5, 7));
  const isWinter = [12, 1, 2, 3].includes(month);
  const isMidSummer = [7, 8].includes(month);
  const isSpring = [3, 4, 5, 6].includes(month);
  const isAutumn = [9, 10, 11].includes(month);
  const pt = spot.pointType;
  const seaTemp = sum.seaTemp;
  const effWind = sum.effWind ?? 3;
  const effectiveFishId = fishId === 'best' ? sum.fishId : fishId;
  const isBouzu = effectiveFishId === 'bouzu_escape';
  const targetFish = FISH_MAP[effectiveFishId] || FISH_MASTERS[0];
  const sun = sunTimesJst(dayObj.dateKey);
  const duskStart = Math.floor(sun.sunset - 1.2);
  const duskEnd = Math.ceil(sun.sunset + 1.2);
  const dawnH = Math.floor(sun.sunrise);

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
        ? (seaTemp < 14.5 ? `水温${seaTemp}℃（冬期・低水温で渋め）` : `水温${seaTemp}℃（冬期としてはまだ魚が動く帯）`)
        : `${month}月（冬期・底物中心）`;
      reality = `${tempNote}。サビキ単独で群れ待ちするとボウズリスクが高い時期です。主役は「生きエサ（青イソメ）＋底ベタ」に振り切るのが一番手堅いです。`;
      const hasDusk = timeWindow.end >= duskStart && timeWindow.start <= duskEnd;
      const timingHint = hasDusk
        ? `特に ${duskStart}:30〜${duskEnd}:00（日没前後）はカサゴ・メバル・ドンコ・アジが一気に口を使い始める最大の勝負タイムです。`
        : `選択時間帯（${timeWindow.short}）は真昼寄りで活性が落ちやすいので、都合がつけば ${duskStart}:30〜${duskEnd}:00（夕マヅメ〜暗くなり始め）を絡めると釣果が跳ね上がります。`;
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
      movement = `朝マヅメ（${dawnH}:00〜8:30）と夕マヅメ（${duskStart}:00〜19:00）が圧倒的ゴールデンタイム。日中は橋脚・船影・堤防のシェード（日陰）の足元だけを狙い、無理せず休憩を挟んでください。`;
      rig = `①朝夕はサビキ4〜5号＋チューブアミ姫（豆アジ・イワシ・サバ・サッパ） ②日中は足元胴突き（青イソメ/オキアミ）でベラ・カワハギ・カサゴ ③砂地へちょい投げ（キス針7号）でシロギス・ハゼ。`;
    } else {
      reality = `${month}月・${tempTag}（春・秋の好シーズン）。回遊魚と足元の底物の両方が活発で、1年の中で最もボウズ逃れが成立しやすい時期です。`;
      movement = pt === 'pier' || pt === 'bay'
        ? `朝夕のマヅメは回遊狙いのサビキ、日中は堤防キワ・橋脚周りを足元胴突きで探り歩くと途切れず魚信が出やすいです。`
        : `朝夕マヅメの波が落ち着いたタイミングで砂地のブレイク（手前の深み）をちょい投げでゆっくりズル引きするのが有効です。`;
      rig = `①サビキ4〜5号＋チューブアミ姫（回遊時） ②足元胴突き（ハリス1.5号＋青イソメ/サバ切身）でカサゴ・ベラ・カワハギ ③砂地へちょい投げ（キス針7号）でシロギス・ハゼ。`;
    }
  } else if (effectiveFishId === 'bigfin_squid') {
    if (isSpring) {
      reality = `アオリイカ【春・親イカ${seasonTier}】（${tempTag}）。数は少ない代わりに1〜2kg級の大型が狙えるシーズン。濁り・強風に極端に弱いためクリアな潮が前提です。`;
      movement = `春イカは「待ちの釣り」。藻場（アマモ・ホンダワラ）周りやかけ上がりの変化点で、朝夕マヅメ〜満月周りの夜にじっくりボトム付近を回遊待ちするのが王道です。`;
      rig = `エギ3.5号（ノーマル＆シャロー）メイン。大きくシャクりすぎず、底取り後の長いフォール（5〜8秒）で抱かせる意識が効きます。`;
    } else if (isAutumn) {
      reality = `アオリイカ【秋・新子${seasonTier}】（${tempTag}）。数釣り＆初心者でも最も釣果を出しやすい好期。港内シャローまで接岸します。`;
      movement = `秋イカは「ランガン勝負」。堤防の角・スロープ・常夜灯周り・海藻の切れ目をテンポよく探り歩き、追尾してきたら足元サイトで小型エギへ落とすと抱きます。`;
      rig = `エギ2.5〜3.0号（9月は2.5号中心、10〜11月は3.0号へサイズアップ）。濁りが出た日は下地金・赤テープ、澄み潮はケイムラ・クリア系が定番。`;
    } else {
      reality = `アオリイカ【${seasonTier}】（${tempTag}）。関東ショアでは厳しい時期です。深場・黒潮寄りの温暖エリア（南房総など）限定で狙うか、別魚種への切替も検討してください。`;
      movement = `浅場にはほぼ残らないため、潮通しの良い先端やディープエリアのボトムを夕マヅメ〜夜前半にスローに探るピンポイント勝負になります。`;
      rig = `エギ3.5号（ディープ／スーパーシャローを使い分け）。反応ゼロなら青イソメ胴突きでカサゴ・メバルへ切り替えるとボウズ回避できます。`;
    }
  } else if (effectiveFishId === 'hirame') {
    reality = `ヒラメ【${seasonTier}】（${tempTag}）。${month >= 10 || month <= 1 ? 'ベイト接岸で座布団級も出る好期' : isSpring ? '浅場へ差す春フラット期' : '高水温期は深場へ落ちやすく厳しめ'}。※茨城県では30cm未満はリリース義務あり。`;
    movement = `朝マヅメ前後（${dawnH}:00〜8:30）が最優先。サーフ・ヘッドランドでは離岸流の払い出しと手前のカケアガリ（波打ち際5〜20m）を丁寧にランガンしてください。`;
    rig = `①手前・浅場はフローティングミノー120mm ②向かい風や沖のブレイクは20〜30gシンペン・メタルジグ ③食い渋り時はジグヘッド20g＋シャッドテールワームの底スロー。`;
  } else if (effectiveFishId === 'magochi') {
    reality = `マゴチ【${seasonTier}】（${tempTag}）。${[6, 7, 8, 9].includes(month) ? '真昼でもしっかり食う盛夏デイゲームの主役！' : '水温低下期は活性が落ちやすいです。'}`;
    movement = `マヅメにこだわらず日中（9〜16時）でも十分成立。サーフのブレイクや河口砂地のボトムを、ランガンしながら底から50cm以内を徹底して探ります。`;
    rig = `14〜28gジグヘッド＋4インチシャッドテールワーム（赤金・ピンク・グリパン）でリフト＆フォール／底トントン。`;
  } else if (effectiveFishId === 'seabass') {
    const pattern = [3, 4, 5].includes(month)
      ? '春バチ抜け・マイクロベイト期（細身シンペンをゆっくり水面直下）'
      : isAutumn
        ? '秋の落ちアユ・イナッコ荒食い最盛期（12cm級ミノー＆トップも効く！）'
        : [1, 2].includes(month)
          ? '真冬の産卵アフター激渋期（深場・明暗スロー狙い）'
          : '夏〜初冬のベイト追い期（潮目・橋脚のヨレ）';
    reality = `スズキ【${seasonTier}】（${tempTag}）。今は「${pattern}」です。`;
    movement = `上げ3分・下げ7分の潮が効く時間帯、特に夕マヅメ〜夜の橋脚明暗・河口流芯のヨレが本命。雨後の軽い笹濁りはむしろプラス要素です。`;
    rig = [3, 4, 5].includes(month)
      ? `細身シンキングペンシル8〜11cmをデッドスロー（引き波が出る速さ）。`
      : isAutumn
        ? `12cm前後フローティングミノー／バイブレーション／シンペンでレンジを刻む。`
        : `9cm級ミノー・バイブレーション・ジグヘッドワームでボトム〜中層をスローに。`;
  } else if (effectiveFishId === 'aji') {
    reality = `アジ【${seasonTier}】（${tempTag}）。${isAutumn ? '脂の乗った良型（20cm超）も狙える最盛期！' : isWinter ? '低水温で群れの回遊ムラが大きい時期' : '豆〜中アジの数釣りが狙える時期'}。`;
    movement = `朝夕マヅメ（特に日没前後1時間）と常夜灯周りの夜が圧倒的本命。回遊の足が速いため、時合の30分前には仕掛けを入れて待機しておくのが鍵です。`;
    rig = isAutumn
      ? `サビキ5〜6号＋アミ姫（底〜中層）またはアジング1〜1.5gジグ単（クリア系2インチワーム）。`
      : `豆アジ混じりなら針小さめ（サビキ3〜4号・スキン/ハゲ皮）、アジングは0.8〜1g軽量ジグ単。`;
  } else if (effectiveFishId === 'mebaru') {
    reality = `メバル・カサゴ【${seasonTier}】（${tempTag}）。${isWinter || month === 4 || month === 5 ? '冬〜春の王道ターゲット！水温が低くても安定して口を使います。' : '夏場はカサゴ中心の底狙いに絞るのが現実的です。'}`;
    movement = `夕マヅメ〜夜（17〜22時）が本命。堤防の壁際・テトラの隙間・常夜灯の明暗境を、同じ場所で粘らずテンポよく探り歩くのが釣果のコツです。`;
    rig = `①餌なら青イソメ胴突き／ブラクリ（底〜壁際） ②ルアーなら1〜2gジグヘッド＋1.5〜2インチワームをゆっくりただ巻き（メバルは表層〜中層、カサゴは底ベタ）。`;
  } else if (effectiveFishId === 'black_bream') {
    const mode = [3, 4, 5].includes(month) ? '春の乗っ込み期（浅場接岸）' : [6, 7, 8, 9].includes(month) ? '夏〜秋のチニング＆落とし込み最盛期' : '低水温で深場・底ベタ寄り';
    reality = `クロダイ【${seasonTier}】（${tempTag}）。今は「${mode}」。軽い濁りや波気は警戒心を下げる好材料です。`;
    movement = `日中〜夕マヅメの潮が動くタイミングに、護岸ヘチ（壁際10cm）・河口のカキ殻帯・橋脚際をタイトに狙い歩きます。`;
    rig = [6, 7, 8, 9, 10].includes(month)
      ? `フリーリグ5〜7g＋クロー系ワーム（チニング）またはヘチ落とし込み（カニ・イガイ・青イソメ）。`
      : `ウキフカセ（オキアミ）またはヘチ落とし込み・ブッコミ（青イソメ/コーン）。`;
  } else if (effectiveFishId === 'blue_runner') {
    reality = `青物【${seasonTier}】（${tempTag}）。${isAutumn ? 'イナダ・サバ・ワカシの回遊最盛期！' : '回遊ムラが出やすいため朝マヅメ一点集中が現実的です。'}`;
    movement = `勝負は夜明け〜8:00の朝マヅメに集中（昼以降は急落）。海鳥の旋回・ナブラ・潮目のヨレが出た瞬間に即キャストできるよう準備しておいてください。`;
    rig = `20〜40gメタルジグ（ブルピン・ゼブラグロー）のワンピッチジャーク、または弓角・泳がせ釣り（小アジ・銀兵）。`;
  } else if (effectiveFishId === 'hairtail') {
    reality = `タチウオ【${seasonTier}】（${tempTag}）。日中はほぼ釣れず、夕マヅメ〜夜の短時間時合にすべてが集中する魚です。`;
    movement = `日没1時間前から場所に入り、暗くなり始めの30〜60分間の「時合」を逃さないこと。時合後は中層〜ボトムをゆっくり探ります。`;
    rig = `テンヤ＋キビナゴ（電気ウキ／引き釣り）またはワインド14〜21g（グロー系）。歯が鋭いためワイヤーリーダーまたはフロロ8号以上必須。`;
  } else if (effectiveFishId === 'blackfin_seabass') {
    reality = `ヒラスズキ【${seasonTier}】（${tempTag}）。外洋の波・サラシが必須の玄人向けターゲット。安全装備（磯スパイク＆救命胴衣）は絶対に妥協しないでください。`;
    movement = `波高1.2〜2.2mの適度なサラシが広がる朝マヅメが本命。セットの大波を10分以上観察してから立ち位置を決め、波被り危険なら即撤退。`;
    rig = `120〜140mmリップレスミノー／シンペンをサラシの払い出しに乗せてドリフト。`;
  } else {
    reality = `${targetFish.name}【${seasonTier}】（${tempTag}）。潮の動き（${dayObj.tideName}）とマヅメ帯の集中勝負が基本です。`;
    movement = `ベスト時合は ${String(sum.bestHour).padStart(2, '0')}:00前後。1時間前から入って地形と潮目を確認し、反応なければ見切って移動するのが効率的です。`;
    rig = `${targetFish.gear}。渋い時間の保険に青イソメ胴突きを忍ばせておくとボウズを防げます。`;
  }

  // 4. Wind & Wave Field Adjustment
  let adjust = '';
  if (effWind >= 6.5) {
    adjust = `${sum.windDirJa}風が強め（実効${effWind}m/s・${sum.windRelLabel}）。糸フケでアタリが消えやすいため、オモリやルアーを一段重くして竿先を海面に下げ、風裏側・足元重視で攻めると快適です。`;
  } else if (sum.windSheltered && (sum.rawWind ?? 0) >= 4) {
    adjust = `${sum.windDirJa}風の風裏（外気${sum.rawWind}m → 実効${effWind}m/s）で釣りやすい好条件。軽めのオモリ・ジグヘッドでも底やレンジが取りやすく、繊細なアタリを拾えます。`;
  } else if (sum.effWave !== null && sum.effWave >= 1.2) {
    adjust = `やや波気あり（実効${sum.effWave}m）。波が這い上がる低い護岸・テトラ帯は避け、足場の高い安全エリアや港内側で無理なく釣ってください。`;
  } else {
    adjust = `風（${sum.windDirJa}${effWind}m/s・${sum.windRelLabel}）・波ともに落ち着いており、軽めの仕掛けで丁寧にレンジや底をトレースできる好コンディションです。`;
  }

  return { reality, movement, rig, adjust };
}


