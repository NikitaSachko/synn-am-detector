// signal.js — два режима:
// 'am'   — амплитудный детектор (AM вход → VD1 → C1||R1 → C2)
// 'freq' — частотный (одноконтурный) детектор:
//          чистый ЧМ-вход с ПОСТОЯННОЙ амплитудой → контур L1||C1 (расстроен) → АЧМ U_к(t) → VD → C2||R1 → C3 → u(t)

const N_PERIODS = 3;
const FM_SIM = 20;
const SAMPLES_PER_CYCLE = 48;

function computePipeline(params) {
  const mode = (params.mode === 'sync' || params.mode === 'freq') ? 'freq' : 'am';
  const { fmHz, fcHz, m, r, c, c2 } = params;
  const vdThreshold = params.vdThreshold ?? 0;
  const detuneHz = Math.abs(params.detune ?? 8e3) || 8e3;
  const tOffset = params.tOffset || 0;

  const fm = Math.max(fmHz, 0.01);
  const fc = Math.max(fcHz, 0.02);

  const ratio = fc / fm;
  const ratioVis = Math.max(4, Math.min(10, ratio));

  const n = Math.round(N_PERIODS * ratioVis * SAMPLES_PER_CYCLE);
  const duration = N_PERIODS / FM_SIM;
  const dt = duration / n;

  const fmSim = FM_SIM;
  const fcSim = fmSim * ratioVis;

  const rcReal = (r * 1000) * (c * 1e-9);
  const rc2Real = (r * 1000) * ((c2 || 10) * 1e-6);
  const cutoffReal = 1 / (2 * Math.PI * Math.max(rcReal, 1e-12));
  const cutoff2Real = 1 / (2 * Math.PI * Math.max(rc2Real, 1e-12));

  const cutoffSim = fmSim * (cutoffReal / fm);
  const cutoff2Sim = fmSim * (cutoff2Real / fm);

  const alpha1 = 1 - Math.exp(-2 * Math.PI * Math.max(cutoffSim, 1e-3) * dt);
  const alpha2 = 1 - Math.exp(-2 * Math.PI * Math.max(cutoff2Sim, 1e-5) * dt);

  const warmN = n;
  const total = warmN + n;

  const input      = new Float32Array(n); // для freq: чистый ЧМ (постоянная амплитуда)
  const envelope   = new Float32Array(n); // для freq: 1.0 (постоянная)
  const uk         = new Float32Array(n); // АЧМ на контуре
  const envelopeUk = new Float32Array(n); // огибающая АЧМ
  const ud         = new Float32Array(n);
  const envelopeUd = new Float32Array(n);
  const rcOut      = new Float32Array(n);
  const output     = new Float32Array(n);

  let acc1 = 0;
  let acc2 = 0;

  const wm = 2 * Math.PI * fmSim;
  const wc = 2 * Math.PI * fcSim;

  // В режиме частотного детектора контур расстроен: f_res = f0 + detune
  const devSim = (detuneHz / fc) * fcSim;
  const fResSim = fcSim + devSim;
  const beta = devSim / Math.max(fmSim, 1e-6); // индекс ЧМ = Δf / F

  for (let i = 0; i < total; i++) {
    const t = tOffset + (i - warmN) * dt;
    const modCos = Math.cos(wm * t);
    const modSin = Math.sin(wm * t);

    let raw = 0;
    let envVal = 1.0;
    let ukVal = 0;
    let envK = 1.0;

    if (mode === 'freq') {
      // Чистый ЧМ сигнал: постоянная амплитуда 1.0, мгновенная частота f0 + dev*cos(wm*t)
      const phi = wc * t + beta * modSin;
      raw = Math.cos(phi);

      // Мгновенная частота (в модельном масштабе)
      const fInst = fcSim + devSim * modCos;

      // Резонансная кривая контура L1||C1 (центр fResSim, Q ~ 6)
      const Q = 6;
      const x = fInst / fResSim - fResSim / Math.max(fInst, 1e-6);
      const K = 1 / Math.sqrt(1 + Q * Q * x * x);

      // Масштабируем в диапазон 0.5..1.5 (как АЧМ на фото: огибающая + ЧМ)
      envK = 0.5 + 1.0 * K;
      ukVal = envK * Math.cos(phi);

      envVal = 1.0; // входной ЧМ — строго постоянная амплитуда
    } else {
      // Амплитудный детектор: входной АМ
      const env = 1 + m * modCos;
      raw = env * Math.cos(wc * t);
      ukVal = raw;
      envK = env;
      envVal = env;
    }

    // Диодный детектор
    const u = ukVal - vdThreshold;
    const d = u > 0 ? (u + 0.35 * u * u) : 0;

    // Верхняя огибающая пиков после диода
    const envU = Math.max(0, envK - vdThreshold);
    const envD = envU > 0 ? (envU + 0.35 * envU * envU) : 0;

    acc1 += alpha1 * (d - acc1);
    acc2 += alpha2 * (acc1 - acc2);
    const outVal = acc1 - acc2;

    if (i >= warmN) {
      const k = i - warmN;
      input[k]      = raw;
      envelope[k]   = envVal;
      uk[k]         = ukVal;
      envelopeUk[k] = envK;
      ud[k]         = d;
      envelopeUd[k] = envD;
      rcOut[k]      = acc1;
      output[k]     = outVal;
    }
  }

  return {
    input, envelope, uk, envelopeUk, ud, envelopeUd, rcOut, output,
    cutoff: cutoffReal,
    rcSec: rcReal,
    durationReal: N_PERIODS / fm,
    visScale: 1,
  };
}
