// plot.js — осциллограф с вертикальным смещением сигнала относительно оси 0,
// бегущей анимацией, метками и масштабированием колесом/пальцами.

class Plot {
  constructor(canvas, colorVar) {
    this.canvas   = canvas;
    this.ctx      = canvas.getContext('2d');
    this.colorVar = colorVar || '--accent';
    this.onMeasure = null;
    this.data = null;
    this.scaleMax = 0;

    this.durationSeconds = 0.001;

    this.padL  = 50;
    this.padR  = 14;
    this.padT  = 12;
    this.padB  = 26;

    this.mode = 'time';
    this.markers = [];
    this.levels  = [];

    this.zoomX = 1;
    this.zoomY = 1;
    this.yOffset = 0; // смещение сигнала относительно оси 0 (в долях scaleMax)

    this.hoverS    = null;
    this.hoverYPx  = null;
    this.dragging  = null;
    this.activeIdx = 0;
    this._lastPointerId = 1;

    this._activePointers = new Map();
    this._pinchDist = null;
    this._pinchZoomX = 1;
    this._pinchZoomY = 1;

    this.setupHiDPI();
    requestAnimationFrame(() => {
      this.setupHiDPI();
      if (this.data) this.draw(this.data);
    });
    window.addEventListener('resize', () => {
      this.setupHiDPI();
      if (this.data) this.draw(this.data);
    });
  }

  setYOffset(v) {
    this.yOffset = v;
    if (this.data) this.draw(this.data);
  }

  resetZoom() {
    this.zoomX = 1;
    this.zoomY = 1;
    if (this.data) this.draw(this.data);
    this.emitMeasure();
  }

  setMode(mode) {
    this.mode = mode;
    this.dragging = null;
    this.activeIdx = 0;
    if (this.data) this.draw(this.data);
    this.emitMeasure();
  }

  clearMarkers() {
    this.markers = [];
    this.levels  = [];
    this.activeIdx = 0;
    if (this.data) this.draw(this.data);
    this.emitMeasure();
  }

  _plotW() { return this.width - this.padL - this.padR; }
  _plotH() { return this.height - this.padT - this.padB; }
  _yZero() { return this.padT + this._plotH() / 2; }

  _xOfS(s) { return this.padL + s * this._plotW(); }
  _sOfX(xPx) { return (xPx - this.padL) / this._plotW(); }

  // Значение без вертикального смещения (для оси Y и линий уровня)
  _yOfValue(value) {
    const scaleMax = this.scaleMax || 1;
    return this._yZero() - (value / scaleMax) * this.zoomY * (this._plotH() / 2) * 0.96;
  }
  _valueOfY(yPx) {
    const scaleMax = this.scaleMax || 1;
    return ((this._yZero() - yPx) / ((this._plotH() / 2) * 0.96)) * scaleMax / this.zoomY;
  }

  // Сигнал и метки: учитывают вертикальное смещение yOffset
  _yOfSignal(value) {
    const base = this._yOfValue(value);
    const shift = this.yOffset * (this._plotH() / 2) * 0.9;
    return base - shift;
  }

  _sampleAtS(s) {
    if (!this.data || this.data.length < 2) return 0;
    const len = this.data.length;
    const bufFrac = Math.max(0, Math.min(1, s / this.zoomX));
    const idx = bufFrac * (len - 1);
    const i0 = Math.floor(idx);
    const i1 = Math.min(len - 1, i0 + 1);
    const a  = idx - i0;
    return this.data[i0] * (1 - a) + this.data[i1] * a;
  }

  _valueAtS(s) { return this._sampleAtS(s); }

  enableMarkers(onMeasure) {
    this.onMeasure = onMeasure;
    const cv = this.canvas;
    cv.style.touchAction = 'none';
    cv.addEventListener('contextmenu', (ev) => ev.preventDefault());

    cv.addEventListener('pointermove', (ev) => {
      const rect = cv.getBoundingClientRect();
      const xPx = (ev.clientX - rect.left) * (this.width / rect.width);
      const yPx = (ev.clientY - rect.top)  * (this.height / rect.height);

      if (this._activePointers.has(ev.pointerId)) {
        this._activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      }

      if (this._activePointers.size === 2 && this._pinchDist) {
        const pts = Array.from(this._activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const ratio = Math.max(0.2, Math.min(10, dist / this._pinchDist));
        this.zoomX = Math.max(0.2, Math.min(25, this._pinchZoomX * ratio));
        this.zoomY = Math.max(0.2, Math.min(25, this._pinchZoomY * ratio));
        if (this.data) this.draw(this.data);
        return;
      }

      cv.style.cursor = 'crosshair';
      this.hoverS   = this._sOfX(xPx);
      this.hoverYPx = yPx;

      if (this.dragging !== null) {
        if (this.mode === 'time') {
          const s = this._sOfX(xPx);
          const tNorm = s * this.zoomX;
          const value = this._sampleAtS(s);
          this.markers[this.dragging] = { tNorm, value };
        } else {
          const value = this._valueOfY(yPx);
          this.levels[this.dragging] = { value };
        }
        if (this.data) this.draw(this.data);
        this.emitMeasure();
      } else {
        if (this.data) this.draw(this.data);
      }
    });

    cv.addEventListener('pointerdown', (ev) => {
      const rect = cv.getBoundingClientRect();
      const xPx = (ev.clientX - rect.left) * (this.width / rect.width);
      const yPx = (ev.clientY - rect.top)  * (this.height / rect.height);

      if (xPx < this.padL || xPx > this.width - this.padR) return;
      if (yPx < this.padT || yPx > this.height - this.padB) return;

      this._activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

      if (this._activePointers.size === 2) {
        this.dragging = null;
        const pts = Array.from(this._activePointers.values());
        this._pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this._pinchZoomX = this.zoomX;
        this._pinchZoomY = this.zoomY;
        return;
      }

      if (this.mode === 'time') {
        const hit = this.findMarkerNear(xPx, yPx);
        if (hit !== -1) {
          this.dragging = hit;
          this.activeIdx = hit;
          this._lastPointerId = ev.pointerId;
          cv.setPointerCapture(ev.pointerId);
          if (this.data) this.draw(this.data);
          return;
        }

        const s = this._sOfX(xPx);
        const tNorm = s * this.zoomX;
        const value = this._sampleAtS(s);

        if (this.markers.length === 0) {
          this.markers[0] = { tNorm, value };
          this.activeIdx = 0;
        } else if (this.markers.length === 1) {
          this.markers[1] = { tNorm, value };
          this.activeIdx = 1;
        } else {
          this.activeIdx = 1 - this.activeIdx;
          this.markers[this.activeIdx] = { tNorm, value };
        }
        this.dragging = this.activeIdx;
      } else {
        const value = this._valueOfY(yPx);
        const hit = this.findLevelNear(yPx);
        if (hit !== -1) {
          this.dragging = hit;
          this.activeIdx = hit;
          this._lastPointerId = ev.pointerId;
          cv.setPointerCapture(ev.pointerId);
          if (this.data) this.draw(this.data);
          return;
        }

        if (this.levels.length === 0) {
          this.levels[0] = { value };
          this.activeIdx = 0;
        } else if (this.levels.length === 1) {
          this.levels[1] = { value };
          this.activeIdx = 1;
        } else {
          this.activeIdx = 1 - this.activeIdx;
          this.levels[this.activeIdx] = { value };
        }
        this.dragging = this.activeIdx;
      }

      this._lastPointerId = ev.pointerId;
      cv.setPointerCapture(ev.pointerId);
      if (this.data) this.draw(this.data);
      this.emitMeasure();
    });

    const endPointer = (ev) => {
      this._activePointers.delete(ev.pointerId);
      if (this._activePointers.size < 2) this._pinchDist = null;

      if (this.dragging !== null) {
        this.dragging = null;
        if (cv.hasPointerCapture && cv.hasPointerCapture(ev.pointerId)) {
          cv.releasePointerCapture(ev.pointerId);
        }
        this.emitMeasure();
      }
    };

    cv.addEventListener('pointerup', endPointer);
    cv.addEventListener('pointercancel', endPointer);

    cv.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      const factor = ev.deltaY < 0 ? 1.1 : 1 / 1.1;
      if (ev.shiftKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
        this.zoomX = Math.max(0.2, Math.min(25, this.zoomX * factor));
      } else if (ev.altKey) {
        this.zoomY = Math.max(0.2, Math.min(25, this.zoomY * factor));
      } else {
        this.zoomX = Math.max(0.2, Math.min(25, this.zoomX * factor));
        this.zoomY = Math.max(0.2, Math.min(25, this.zoomY * factor));
      }
      if (this.data) this.draw(this.data);
    }, { passive: false });

    cv.addEventListener('dblclick', () => this.resetZoom());
  }

  findMarkerNear(xPx, yPx) {
    let best = -1, bestDist = 22;
    this.markers.forEach((m, i) => {
      const s = m.tNorm / this.zoomX;
      const mx = this._xOfS(s);
      const my = this._yOfSignal(m.value);
      if (mx < this.padL || mx > this.width - this.padR) return;
      const d  = Math.hypot(mx - xPx, my - yPx);
      const dx = Math.abs(mx - xPx);
      if (d < bestDist || dx < 12) {
        if (d < bestDist) bestDist = d;
        best = i;
      }
    });
    return best;
  }

  findLevelNear(yPx) {
    let best = -1, bestDist = 16;
    this.levels.forEach((l, i) => {
      const ly = this._yOfValue(l.value);
      const d = Math.abs(ly - yPx);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    return best;
  }

  emitMeasure() {
    if (this.onMeasure) this.onMeasure(this.computeMeasurements());
  }

  computeMeasurements() {
    const out = { mode: this.mode, dt: null, f: null, du: null, u1: null, u2: null };

    if (this.mode === 'time') {
      if (this.markers.length >= 1) out.u1 = this.markers[0].value;
      if (this.markers.length >= 2) {
        out.u2 = this.markers[1].value;
        const dT = Math.abs(this.markers[1].tNorm - this.markers[0].tNorm);
        out.dt = dT * this.durationSeconds;
        out.f  = out.dt > 1e-12 ? 1 / out.dt : null;
        out.du = Math.abs(this.markers[1].value - this.markers[0].value);
      }
    } else {
      if (this.levels.length >= 1) out.u1 = this.levels[0].value;
      if (this.levels.length >= 2) {
        out.u2 = this.levels[1].value;
        out.du = Math.abs(this.levels[1].value - this.levels[0].value);
      }
    }
    return out;
  }

  setupHiDPI() {
    const dpr  = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    const w    = Math.max(1, Math.round(rect.width));
    const h    = Math.max(1, Math.round(rect.height));
    this.canvas.width  = w * dpr;
    this.canvas.height = h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width  = w; this.height = h;
  }

  cssVar(name) {
    return getComputedStyle(document.body).getPropertyValue(name).trim();
  }

  draw(data) {
    this.data = data;
    if (!data || !data.length) return;

    const { ctx, width: W, height: H } = this;
    ctx.clearRect(0, 0, W, H);

    const plotW = this._plotW();
    const plotH = this._plotH();
    const x0 = this.padL;
    const y0 = this.padT;
    const yZero = this._yZero();

    let max = 1e-6;
    for (let i = 0; i < data.length; i++) {
      const v = Math.abs(data[i]);
      if (v > max) max = v;
    }
    const targetMax = niceMax(max);
    if (!this.scaleMax) {
      this.scaleMax = targetMax;
    } else if (max * 1.05 > this.scaleMax) {
      this.scaleMax = targetMax;
    } else {
      this.scaleMax += (targetMax - this.scaleMax) * 0.08;
    }
    const scaleMax = this.scaleMax;

    ctx.fillStyle = this.cssVar('--card');
    ctx.fillRect(0, 0, W, H);

    // Сетка
    ctx.strokeStyle = this.cssVar('--grid');
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < 8; i++) {
      const x = Math.round(x0 + (plotW * i) / 8) + 0.5;
      ctx.moveTo(x, y0); ctx.lineTo(x, y0 + plotH);
    }
    for (let i = 1; i < 4; i++) {
      const y = Math.round(y0 + (plotH * i) / 4) + 0.5;
      ctx.moveTo(x0, y); ctx.lineTo(x0 + plotW, y);
    }
    ctx.stroke();

    // Оси
    ctx.strokeStyle = this.cssVar('--muted');
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0 + 0.5, y0);
    ctx.lineTo(x0 + 0.5, y0 + plotH);
    ctx.moveTo(x0, yZero + 0.5);
    ctx.lineTo(x0 + plotW, yZero + 0.5);
    ctx.stroke();

    // Подписи Y
    ctx.fillStyle = this.cssVar('--muted');
    ctx.font = '10px -apple-system, sans-serif';
    ctx.textAlign = 'right';
    const yTicks = 4;
    for (let i = 0; i <= yTicks; i++) {
      const sy = i / yTicks;
      const yPx = y0 + sy * plotH;
      const val = this._valueOfY(yPx);
      ctx.fillText((val >= 0 ? '+' : '') + val.toFixed(2), x0 - 6, yPx + 3);
    }
    ctx.fillStyle = this.cssVar('--ui-accent');
    ctx.font = '700 9px -apple-system, sans-serif';
    ctx.fillText('U, В', x0 - 6, y0 - 2);

    // Подписи X
    const maxT = this.durationSeconds * this.zoomX;
    const useMicro = maxT < 1e-3;
    const timeScale = useMicro ? 1e6 : 1e3;
    const timeUnit = useMicro ? 'мкс' : 'мс';

    ctx.fillStyle = this.cssVar('--muted');
    ctx.font = '10px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    const xTicks = 6;
    for (let i = 0; i <= xTicks; i++) {
      const sx = i / xTicks;
      const xPx = x0 + sx * plotW;
      const tVal = sx * maxT * timeScale;
      ctx.fillText(tVal.toFixed(tVal >= 100 ? 0 : 1), xPx, y0 + plotH + 14);
    }
    ctx.fillStyle = this.cssVar('--ui-accent');
    ctx.font = '700 9px -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('t, ' + timeUnit, x0 + plotW, y0 + plotH + 24);

    // Кривая (с учётом вертикального смещения)
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, plotW, plotH);
    ctx.clip();

    ctx.strokeStyle = this.cssVar(this.colorVar);
    ctx.lineWidth = 2;
    ctx.beginPath();
    const steps = Math.max(200, Math.round(plotW));
    for (let k = 0; k <= steps; k++) {
      const s = k / steps;
      const val = this._valueAtS(s);
      const x = x0 + s * plotW;
      const y = this._yOfSignal(val);
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Наведение
    if (this.mode === 'time' && this.hoverS !== null && !this.dragging) {
      if (this.hoverS >= 0 && this.hoverS <= 1) {
        const hx = this._xOfS(this.hoverS);
        const hv = this._valueAtS(this.hoverS);
        const hy = this._yOfSignal(hv);

        ctx.strokeStyle = 'rgba(181, 69, 36, 0.4)';
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(hx, y0); ctx.lineTo(hx, y0 + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#b54524';
        ctx.beginPath();
        ctx.arc(hx, hy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Метки M1 / M2
    if (this.mode === 'time') {
      const colors = ['#b54524', '#1d5f8a'];
      this.markers.forEach((m, idx) => {
        const isActive = idx === this.activeIdx;
        const col = colors[idx];
        const s = m.tNorm / this.zoomX;
        const x = this._xOfS(s);
        const y = this._yOfSignal(m.value);

        if (s < 0 || s > 1) return;

        ctx.strokeStyle = col;
        ctx.globalAlpha = isActive ? 0.9 : 0.45;
        ctx.lineWidth = isActive ? 1.8 : 1.1;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(x, y0); ctx.lineTo(x, y0 + plotH);
        ctx.moveTo(x0, y); ctx.lineTo(x0 + plotW, y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.globalAlpha = 1;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x, y, isActive ? 5.5 : 4.2, 0, Math.PI * 2);
        ctx.fill();

        const sign = m.value >= 0 ? '+' : '−';
        const valStr = sign + Math.abs(m.value).toFixed(2) + ' В';
        ctx.font = (isActive ? '700 ' : '600 ') + '11px -apple-system, sans-serif';
        ctx.fillStyle = col;
        ctx.fillText('M' + (idx + 1), x + 8, y0 + 14);
        ctx.font = '10px -apple-system, sans-serif';
        ctx.fillText(valStr, x + 8, y0 + 27);
      });

      if (this.markers.length >= 2) {
        const s1 = this.markers[0].tNorm / this.zoomX;
        const s2 = this.markers[1].tNorm / this.zoomX;
        const x1 = this._xOfS(s1);
        const y1 = this._yOfSignal(this.markers[0].value);
        const x2 = this._xOfS(s2);
        const y2 = this._yOfSignal(this.markers[1].value);
        const xm = (x1 + x2) / 2;
        const du = Math.abs(this.markers[1].value - this.markers[0].value);

        if (xm >= x0 && xm <= x0 + plotW) {
          ctx.strokeStyle = '#b54524';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(xm, y1);
          ctx.lineTo(xm, y2);
          ctx.stroke();

          ctx.fillStyle = '#b54524';
          ctx.font = '600 11px -apple-system, sans-serif';
          ctx.fillText('ΔU = ' + du.toFixed(3) + ' В', xm + 6, (y1 + y2) / 2);
        }
      }
    }

    // Линии уровня (не смещаются относительно оси 0)
    if (this.mode === 'level') {
      const colors = ['#b54524', '#1d5f8a'];
      this.levels.forEach((lv, idx) => {
        const isActive = idx === this.activeIdx;
        const col = colors[idx];
        const y = this._yOfValue(lv.value);

        ctx.strokeStyle = col;
        ctx.lineWidth = isActive ? 2.2 : 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(x0, y); ctx.lineTo(x0 + plotW, y);
        ctx.stroke();
        ctx.setLineDash([]);

        const sign = lv.value >= 0 ? '+' : '−';
        const valStr = 'U' + (idx + 1) + ' = ' + sign + Math.abs(lv.value).toFixed(2) + ' В';
        ctx.fillStyle = col;
        ctx.font = (isActive ? '700 ' : '600 ') + '11px -apple-system, sans-serif';
        ctx.fillText(valStr, x0 + 8, y - 6);
      });

      if (this.levels.length >= 2) {
        const y1 = this._yOfValue(this.levels[0].value);
        const y2 = this._yOfValue(this.levels[1].value);
        const xm = x0 + plotW * 0.78;
        const du = Math.abs(this.levels[1].value - this.levels[0].value);

        ctx.strokeStyle = '#b54524';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(xm, y1);
        ctx.lineTo(xm, y2);
        ctx.stroke();

        ctx.fillStyle = '#b54524';
        ctx.font = '700 11px -apple-system, sans-serif';
        ctx.fillText('ΔU = ' + du.toFixed(3) + ' В', xm + 8, (y1 + y2) / 2);
      }
    }

    ctx.restore();
  }
}

function niceMax(v) {
  const exp = Math.floor(Math.log10(v));
  const base = Math.pow(10, exp);
  const n = v / base;
  let nice;
  if (n <= 1) nice = 1; else if (n <= 2) nice = 2;
  else if (n <= 5) nice = 5; else nice = 10;
  return nice * base;
}
