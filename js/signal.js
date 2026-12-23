// signal.js — расчёт для двух режимов: 'am' (амплитудный) и 'sync' (одноконтурный/синхронный).
// Напряжение на контуре L1||C1 — гармонический несущий сигнал U_г(t) с плавной огибающей.

const N_PERIODS = 3;
const FM_SIM = 20;
const SAMPLES_PER_CYCLE = 48;

function computePipeline(params) {
  const mode = params.mode || 'am';
  const { fmHz, fcHz, m, r, c, c2 } = params;
  const vdThreshold = params.vdThreshold ?? 0;
  const detuneHz = params.detune ?? 0;
  const tOffset = params.tOffset || 0;

  const fm = Math.max(fmHz, 0.01);
  const fc = Math.max(fcHz, 0.02);

  // Визуальное отношение несущей к модуляции: 4..10 циклов на лепесток,
  // чтобы гармоническая несущая Uг(t) читалась гладко, как на фото конспекта
  const ratio = fc / fm;
  const ratioVis = Math.max(4, Math.min(10, ratio));

  const n = Math.round(N_PERIODS * ratioVis * SAMPLES_PER_CYCLE);
  const duration = N_PERIODS / FM_SIM;
  const dt = duration / n;

  const fmSim = FM_SIM;
  const fcSim = fmSim * ratioVis;
  const detuneSim = (detuneHz / fc) * fcSim;
  const wRes = 2 * Math.PI * (fcSim + detuneSim);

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

  const input      = new Float32Array(n);
  const envelope   = new Float32Array(n);
  const uk         = new Float32Array(n); // гармоническое напряжение Uг(t) на контуре
  const envelopeUk = new Float32Array(n);
  const ud         = new Float32Array(n);
  const envelopeUd = new Float32Array(n);
  const rcOut      = new Float32Array(n);
  const output     = new Float32Array(n);

  let acc1 = 0;
  let acc2 = 0;

  const wm = 2 * Math.PI * fmSim;
  const wc = 2 * Math.PI * fcSim;

  for (let i = 0; i < total; i++) {
    const t = tOffset + (i - warmN) * dt;
    const env = 1 + m * Math.cos(wm * t);
    const raw = env * Math.cos(wc * t);

    let ukVal = raw;
    let envK = env;

    if (mode === 'sync') {
      // Контур L1||C1: расстроенный гармонический сигнал Uг(t)
      const gainK = 1 / Math.sqrt(1 + Math.pow(4 * ((wc - wRes) / Math.max(wRes, 1)), 2));
      envK = env * gainK;
      ukVal = envK * Math.cos(wRes * t);
    }

    // Нелинейный элемент (диод)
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
      envelope[k]   = env;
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