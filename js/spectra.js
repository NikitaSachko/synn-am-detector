// spectra.js — спектры с выводом значений снизу.
// Поддерживает режимы 'am' (4 спектра) и 'freq' (3 спектра для частотного детектора).

function fmtFreqGlobal(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  if (Math.abs(val) < 1e-6) return '0 кГц';
  const khz = val / 1000;
  const abs = Math.abs(khz);
  if (abs >= 10) return khz.toFixed(1) + ' кГц';
  return khz.toFixed(2) + ' кГц';
}

function updateSpecSummary(svg, lines) {
  if (!svg) return;
  const card = svg.closest('.spectrum-card');
  if (!card) return;
  let summary = card.querySelector('.spec-summary');
  if (!summary) {
    summary = document.createElement('div');
    summary.className = 'spec-summary';
    summary.style.cssText =
      'margin-top:10px;padding:8px 10px;border-top:1px dashed var(--border);' +
      'background:color-mix(in srgb, var(--bg) 70%, transparent);' +
      'border-radius:6px;font:12px -apple-system,Segoe UI,sans-serif;' +
      'color:var(--muted);line-height:1.5;';
    card.appendChild(summary);
  }
  summary.innerHTML = lines.join('<br>');
}

function buildSpectra(params) {
  const { fm, fc, m } = params;
  const mode = (params.mode === 'sync' || params.mode === 'freq') ? 'freq' : 'am';
  const F = fm;
  const f0 = fc;

  if (mode === 'freq') {
    renderFreqSpectrum1('spec1', f0, F, m);
    renderFreqSpectrum2('spec2', f0);
    renderFreqSpectrum3('spec3', F, f0);
    return;
  }

  const globalMaxFreq = Math.max(2 * f0 + F * 4, f0 * 1.8);
  const halfBand = Math.max(F * 3.2, f0 * 0.18);
  const sharedBands = [
    { center: 0,      half: halfBand },
    { center: f0,     half: halfBand },
    { center: 2 * f0, half: halfBand },
  ];
  const sharedYMax = 1.05;

  const stems1 = [
    { f: f0 - F, amp: m * 0.5, label: 'f₀−F' },
    { f: f0,     amp: 1.0,     label: 'f₀ (несущая)' },
    { f: f0 + F, amp: m * 0.5, label: 'f₀+F' },
  ];
  renderSpectrum('spec1', {
    color: 'var(--accent)', fc: f0, stems: stems1,
    bands: sharedBands, maxFreq: globalMaxFreq, yMax: sharedYMax,
  });
  updateSpecSummary(document.getElementById('spec1'), [
    '<b>Значения составляющих:</b>',
    ...stems1.map(s => `${s.label}: <b>${fmtFreqGlobal(s.f)}</b> (Umk = ${s.amp.toFixed(2)})`)
  ]);

  const stems2 = [
    { f: 0,          amp: 0.60,     label: 'DC' },
    { f: F,          amp: m * 0.60, label: 'F' },
    { f: f0 - F,     amp: m * 0.35, label: 'f₀−F' },
    { f: f0,         amp: 0.85,     label: 'f₀ (несущая)' },
    { f: f0 + F,     amp: m * 0.35, label: 'f₀+F' },
    { f: 2 * f0 - F, amp: m * 0.15, label: '2f₀−F' },
    { f: 2 * f0,     amp: 0.40,     label: '2f₀' },
    { f: 2 * f0 + F, amp: m * 0.15, label: '2f₀+F' },
  ];
  renderSpectrum('spec2', {
    color: 'var(--accent2)', fc: f0, stems: stems2,
    bands: sharedBands, maxFreq: globalMaxFreq, yMax: sharedYMax,
  });
  updateSpecSummary(document.getElementById('spec2'), [
    '<b>Значения составляющих:</b>',
    ...stems2.map(s => `${s.label}: <b>${fmtFreqGlobal(s.f)}</b> (Umk = ${s.amp.toFixed(2)})`)
  ]);

  const stems3 = [
    { f: 0, amp: 0.60,     label: 'DC' },
    { f: F, amp: m * 0.55, label: 'F' },
  ];
  renderSpectrum('spec3', {
    color: 'var(--accent3)', stems: stems3,
    bands: sharedBands, maxFreq: globalMaxFreq, yMax: sharedYMax,
  });
  updateSpecSummary(document.getElementById('spec3'), [
    '<b>Значения составляющих:</b>',
    ...stems3.map(s => `${s.label}: <b>${fmtFreqGlobal(s.f)}</b> (Umk = ${s.amp.toFixed(2)})`)
  ]);

  const stems4 = [{ f: F, amp: m * 0.55, label: 'F' }];
  renderSpectrum('spec4', {
    color: 'var(--accent4)', stems: stems4,
    bands: sharedBands, maxFreq: globalMaxFreq, yMax: sharedYMax,
  });
  updateSpecSummary(document.getElementById('spec4'), [
    '<b>Значения составляющих:</b>',
    ...stems4.map(s => `${s.label}: <b>${fmtFreqGlobal(s.f)}</b> (Umk = ${s.amp.toFixed(2)})`)
  ]);
}

function syncAxes(html) {
  const W = 760, H = 270, padL = 60, padB = 62, padT = 22;
  const y0 = H - padB;
  html += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${y0}" class="spec-axis"/>`;
  html += `<line x1="${padL}" y1="${y0}" x2="${W - 30}" y2="${y0}" class="spec-axis"/>`;
  html += `<polygon points="${W - 30},${y0} ${W - 40},${y0 - 4} ${W - 40},${y0 + 4}" fill="var(--muted)"/>`;
  html += `<polygon points="${padL},${padT} ${padL - 4},${padT + 10} ${padL + 4},${padT + 10}" fill="var(--muted)"/>`;
  html += `<text x="${W - 24}" y="${y0 + 16}" class="spec-axislbl" text-anchor="end">ω</text>`;
  return html;
}

function renderFreqSpectrum1(svgId, f0, F, m) {
  const svg = document.getElementById(svgId);
  if (!svg) return;
  const W = 760, H = 270, y0 = H - 62;
  const cx = W / 2, cxL = cx - 105, cxR = cx + 105;
  let html = syncAxes('');
  const dome = (x, w, h) =>
    `<path d="M ${x - w / 2} ${y0} C ${x - w / 2} ${y0 - h}, ${x + w / 2} ${y0 - h}, ${x + w / 2} ${y0} Z"
           fill="none" stroke="var(--accent)" stroke-width="2"/>`;

  html += dome(cxL, 84, 65);
  html += dome(cxR, 84, 65);
  html += `<line x1="${cx}" y1="${y0}" x2="${cx}" y2="${y0 - 145}" stroke="var(--accent)" stroke-width="3"/>`;
  html += `<circle cx="${cx}" cy="${y0 - 145}" r="4" fill="var(--accent)"/>`;
  html += `<text x="${cx}" y="${y0 - 152}" class="spec-amp" fill="var(--accent)">1.00</text>`;

  html += `<text x="${cxL}" y="${y0 + 18}" class="spec-freq" fill="var(--accent)">f₀−F</text>`;
  html += `<text x="${cxL}" y="${y0 + 31}" class="spec-freq" fill="var(--accent)">${fmtFreqGlobal(f0 - F)}</text>`;
  html += `<text x="${cx}" y="${y0 + 18}" class="spec-freq" fill="var(--accent)" font-weight="700">f₀</text>`;
  html += `<text x="${cx}" y="${y0 + 31}" class="spec-freq" fill="var(--accent)" font-weight="700">${fmtFreqGlobal(f0)}</text>`;
  html += `<text x="${cxR}" y="${y0 + 18}" class="spec-freq" fill="var(--accent)">f₀+F</text>`;
  html += `<text x="${cxR}" y="${y0 + 31}" class="spec-freq" fill="var(--accent)">${fmtFreqGlobal(f0 + F)}</text>`;
  html += `<text x="${60}" y="32" class="spec-axislbl" text-anchor="start">S_ЧМ(ω)</text>`;
  svg.innerHTML = html;

  updateSpecSummary(svg, [
    '<b>Значения снизу спектра:</b>',
    `f₀−F: <b>${fmtFreqGlobal(f0 - F)}</b> · f₀: <b>${fmtFreqGlobal(f0)}</b> · f₀+F: <b>${fmtFreqGlobal(f0 + F)}</b>`
  ]);
}

function renderFreqSpectrum2(svgId, f0) {
  const svg = document.getElementById(svgId);
  if (!svg) return;
  const W = 760, H = 270, y0 = H - 62, cx = W / 2;
  let html = syncAxes('');
  html += `<line x1="${cx}" y1="${y0}" x2="${cx}" y2="${y0 - 145}" stroke="var(--accent2)" stroke-width="3"/>`;
  html += `<circle cx="${cx}" cy="${y0 - 145}" r="4" fill="var(--accent2)"/>`;
  html += `<text x="${cx + 8}" y="${y0 - 150}" class="spec-amp" fill="var(--accent2)">Umk = 1.00</text>`;
  html += `<text x="${cx}" y="${y0 + 18}" class="spec-freq" fill="var(--accent2)" font-weight="700">f₀</text>`;
  html += `<text x="${cx}" y="${y0 + 31}" class="spec-freq" fill="var(--accent2)" font-weight="700">${fmtFreqGlobal(f0)}</text>`;
  svg.innerHTML = html;

  updateSpecSummary(svg, [
    '<b>Значения снизу спектра:</b>',
    `Частота контура: <b>${fmtFreqGlobal(f0)}</b> · Umk = <b>1.00</b>`
  ]);
}

function renderFreqSpectrum3(svgId, F, f0) {
  const svg = document.getElementById(svgId);
  if (!svg) return;
  const W = 760, H = 270, y0 = H - 62;
  let html = syncAxes('');

  const xLow = 180;
  html += `<path d="M ${xLow - 48} ${y0} C ${xLow - 48} ${y0 - 72}, ${xLow + 48} ${y0 - 72}, ${xLow + 48} ${y0} Z"
                fill="none" stroke="var(--accent3)" stroke-width="2.2"/>`;
  html += `<text x="${xLow}" y="${y0 - 78}" class="spec-amp" fill="var(--accent3)">Umk = 0.60</text>`;
  html += `<text x="${xLow}" y="${y0 + 18}" class="spec-freq" fill="var(--accent3)">F</text>`;
  html += `<text x="${xLow}" y="${y0 + 31}" class="spec-freq" fill="var(--accent3)">${fmtFreqGlobal(F)}</text>`;

  html += `<line x1="${xLow + 54}" y1="${y0 - 88}" x2="${xLow + 18}" y2="${y0 - 38}" stroke="var(--muted)" stroke-width="1.5"/>`;
  html += `<polygon points="${xLow + 18},${y0 - 38} ${xLow + 28},${y0 - 43} ${xLow + 25},${y0 - 31}" fill="var(--muted)"/>`;
  html += `<text x="${xLow + 60}" y="${y0 - 92}" class="spec-axislbl" text-anchor="start">АЧХ ФНЧ</text>`;

  const xHigh = W - 150;
  html += `<path d="M ${xHigh - 42} ${y0} C ${xHigh - 42} ${y0 - 48}, ${xHigh + 42} ${y0 - 48}, ${xHigh + 42} ${y0} Z"
                fill="none" stroke="var(--accent4)" stroke-width="2"/>`;
  html += `<line x1="${xHigh + 68}" y1="${y0}" x2="${xHigh + 68}" y2="${y0 - 95}" stroke="var(--accent4)" stroke-width="2"/>`;
  html += `<text x="${xHigh}" y="${y0 + 18}" class="spec-freq" fill="var(--accent4)">2f₀</text>`;
  html += `<text x="${xHigh}" y="${y0 + 31}" class="spec-freq" fill="var(--accent4)">${fmtFreqGlobal(2 * f0)}</text>`;
  svg.innerHTML = html;

  updateSpecSummary(svg, [
    '<b>Значения снизу спектра:</b>',
    `Полезная НЧ-составляющая F: <b>${fmtFreqGlobal(F)}</b> (АЧХ ФНЧ)`,
    `Подавленная ВЧ-составляющая 2f₀: <b>${fmtFreqGlobal(2 * f0)}</b>`
  ]);
}

function makeScale(maxFreq, bands, padL, innerW) {
  const sorted = bands.slice().sort((a, b) => a.center - b.center);
  const segs = [];
  const gapWeight = 1.0, bandWeight = 2.2;
  if (sorted[0].center - sorted[0].half > 0) {
    segs.push({ from: 0, to: sorted[0].center - sorted[0].half, isBand: false, weight: gapWeight });
  }
  sorted.forEach((b, i) => {
    const from = Math.max(0, b.center - b.half);
    const to = Math.min(maxFreq, b.center + b.half);
    segs.push({ from, to, isBand: true, center: b.center, half: b.half, weight: bandWeight });
    const nextFrom = (i + 1 < sorted.length) ? Math.max(0, sorted[i + 1].center - sorted[i + 1].half) : maxFreq;
    if (nextFrom > to) segs.push({ from: to, to: nextFrom, isBand: false, weight: gapWeight });
  });
  const totalWeight = segs.reduce((s, sg) => s + sg.weight, 0);
  let acc = padL;
  segs.forEach(sg => {
    sg.pxFrom = acc;
    sg.pxTo = acc + (sg.weight / totalWeight) * innerW;
    acc = sg.pxTo;
  });
  return function scaleF(f) {
    for (const sg of segs) {
      if (f >= sg.from && f <= sg.to) {
        const t = (f - sg.from) / (sg.to - sg.from || 1);
        return sg.pxFrom + t * (sg.pxTo - sg.pxFrom);
      }
    }
    if (f < segs[0].from) return segs[0].pxFrom;
    return segs[segs.length - 1].pxTo;
  };
}

function renderSpectrum(svgId, cfg) {
  const svg = document.getElementById(svgId);
  if (!svg) return;
  const W = 760, H = 310, padL = 44, padR = 28, padT = 34, padB = 112;
  const innerW = W - padL - padR, innerH = H - padT - padB;
  const maxFreq = cfg.maxFreq || 600;
  const bands = cfg.bands || [{ center: maxFreq / 2, half: maxFreq / 2 }];
  const yMax = cfg.yMax || 1.05;
  const scaleF = makeScale(maxFreq, bands, padL, innerW);
  const scaleA = a => padT + innerH - (a / yMax) * innerH * 0.85;

  let html = '';
  for (let i = 1; i < 4; i++) {
    const gy = padT + (innerH * i) / 4;
    html += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" class="spec-grid"/>`;
  }
  html += `<line x1="${padL}" y1="${padT + innerH}" x2="${W - padR}" y2="${padT + innerH}" class="spec-axis"/>`;
  html += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + innerH}" class="spec-axis"/>`;
  html += `<text x="${padL - 8}" y="${padT + 10}" class="spec-axislbl">Umk</text>`;
  html += `<text x="${W - padR}" y="${padT + innerH + 18}" class="spec-axislbl">f, кГц</text>`;

  if (!cfg.stems) { svg.innerHTML = html; return; }

  const items = cfg.stems.slice().sort((a, b) => a.f - b.f).map(st => ({
    ...st,
    isCarrier: cfg.fc !== undefined && Math.abs(st.f - cfg.fc) < 1e-3,
    x: scaleF(st.f),
    yTop: scaleA(st.amp),
    yBase: padT + innerH,
  }));

  const minDistX = 62, minX = padL + 28, maxX = W - padR - 28, yFreqFixed = padT + innerH + 16;
  items.forEach(it => { it.freqX = Math.max(minX, Math.min(maxX, it.x)); });
  for (let pass = 0; pass < 15; pass++) {
    for (let i = 0; i < items.length - 1; i++) {
      const a = items[i], b = items[i + 1];
      const diff = b.freqX - a.freqX;
      if (diff < minDistX) {
        const shift = (minDistX - diff) / 2;
        a.freqX -= shift; b.freqX += shift;
      }
    }
    items.forEach(it => { it.freqX = Math.max(minX, Math.min(maxX, it.freqX)); });
  }

  items.forEach(it => {
    const sw = it.isCarrier ? 3.2 : 2.2;
    html += `<line x1="${it.x.toFixed(1)}" y1="${it.yBase}" x2="${it.x.toFixed(1)}" y2="${it.yTop.toFixed(1)}"
                   stroke="${cfg.color}" stroke-width="${sw}" class="spec-stem"/>`;
    html += `<circle cx="${it.x.toFixed(1)}" cy="${it.yTop.toFixed(1)}" r="${it.isCarrier ? 4.2 : 3.5}" fill="${cfg.color}"/>`;
    html += `<text x="${it.x.toFixed(1)}" y="${(it.yTop - 8).toFixed(1)}" class="spec-amp" fill="${cfg.color}">${it.amp.toFixed(2)}</text>`;

    if (Math.abs(it.freqX - it.x) > 2) {
      html += `<line x1="${it.x.toFixed(1)}" y1="${it.yBase}" x2="${it.freqX.toFixed(1)}" y2="${(yFreqFixed - 10).toFixed(1)}"
                     stroke="${cfg.color}" stroke-width="0.9" opacity="0.45"/>`;
    }

    const label = it.label || ('f=' + it.f.toFixed(1));
    html += `<text x="${it.freqX.toFixed(1)}" y="${yFreqFixed.toFixed(1)}" class="spec-freq" fill="${cfg.color}" font-weight="${it.isCarrier ? '700' : '600'}">${label}</text>`;
    html += `<text x="${it.freqX.toFixed(1)}" y="${(yFreqFixed + 11).toFixed(1)}" class="spec-freq" fill="${cfg.color}">${fmtFreqGlobal(it.f)}</text>`;
  });
  svg.innerHTML = html;
}
