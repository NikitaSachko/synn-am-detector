// schematic.js — две схемы:
// 1) Амплитудный детектор (VD1 → C1||R1 → C2)
// 2) Частотный одноконтурный детектор (L1||C1 → VD → C2||R1 → C3)
//    Вход — ЧМ с постоянной амплитудой; на контуре — АЧМ U_к(t).

let _activeGroupId = null;
let _currentMode = 'am';

function buildSchematic(container) {
  container.innerHTML = '';
  const svg = createSvg(container, _currentMode);
  bindGroups(svg);
  setupMiniChartZoom(svg);
}

function setSchematicMode(mode) {
  _currentMode = (mode === 'sync' || mode === 'freq') ? 'freq' : 'am';
  buildSchematic(document.getElementById('schematic'));
}

function createSvg(container, mode) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1640 820');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const commonStyle = `
    .wire      { stroke: var(--text); stroke-width: 2; fill: none; }
    .comp      { stroke: var(--text); stroke-width: 2; fill: none; }
    .comp-fill { fill: var(--text); stroke: none; }
    .node      { fill: var(--text); }
    .term      { fill: var(--card); stroke: var(--text); stroke-width: 2; }
    .subl      { fill: var(--muted); font: 12px -apple-system, sans-serif; text-anchor: middle; }
    .lbl       { fill: var(--text);  font: 600 15px -apple-system, sans-serif; }
    .title     { fill: var(--muted); font: 13px -apple-system, sans-serif; text-anchor: middle; }
    .legend    { fill: var(--muted); font: 13px -apple-system, sans-serif; text-anchor: start; }
    .frame     { fill: var(--card); stroke-width: 2; rx: 12; }
    .sig       { fill: none; stroke-width: 2; }
    .sig-env   { fill: none; stroke-width: 1.6; stroke-dasharray: 5 4; opacity: 0.75; }
    .gridline  { stroke: var(--grid); stroke-width: 1; }
    .axis-line { stroke: var(--muted); stroke-width: 1.3; }
    .cur-line  { stroke-width: 1.2; stroke-dasharray: 3 3; opacity: 0.55; }
    .cur-dot   { stroke: var(--card); stroke-width: 2; }
    .cur-val   { font: 700 11px -apple-system, sans-serif; paint-order: stroke; stroke: var(--card); stroke-width: 3px; }
    .current-flow {
      fill: none; stroke-width: 3.2; stroke-linecap: round; stroke-dasharray: 8 12;
      animation: flowCurrent 1s linear infinite;
    }
    @keyframes flowCurrent { from { stroke-dashoffset: 20; } to { stroke-dashoffset: 0; } }
    .dash-conn { fill: none; stroke-width: 2; stroke-dasharray: 6 6; animation: flowDash 1.4s linear infinite; }
    @keyframes flowDash { to { stroke-dashoffset: -24; } }
    .conn-dot { stroke: var(--card); stroke-width: 2; }
    .flow-in  { stroke: var(--blue); }
    .flow-grn { stroke: var(--green); }
    .flow-red { stroke: var(--rust); }
    .dot-blue  { fill: var(--blue); }
    .dot-green { fill: var(--green); }
    .dot-red   { fill: var(--rust); }
    .el-group { cursor: pointer; transition: filter .15s ease; }
    .el-group:hover, .el-group.active { filter: drop-shadow(0 0 8px var(--hl)); }
    .hit-area { fill: transparent; stroke: none; pointer-events: all; }
  `;

  let body = '';

  if (mode === 'freq') {
    body = `
      <circle cx="210" cy="230" r="5.5" class="term"/>
      <circle cx="210" cy="490" r="5.5" class="term"/>
      <line x1="182" y1="265" x2="182" y2="455" class="wire"/>
      <polygon points="182,258 176,273 188,273" class="comp-fill"/>
      <polygon points="182,462 176,447 188,447" class="comp-fill"/>
      <text x="168" y="365" class="lbl" text-anchor="end">S<tspan baseline-shift="sub" font-size="11">ЧМ</tspan>(t)</text>

      <line x1="210" y1="230" x2="590" y2="230" class="wire"/>
      <line x1="624" y1="230" x2="990" y2="230" class="wire"/>
      <line x1="1006" y1="230" x2="1120" y2="230" class="wire"/>
      <line x1="210" y1="490" x2="1120" y2="490" class="wire"/>

      <!-- Колебательный контур L1 || C1 -->
      <g class="el-group" data-el="c1">
        <rect class="hit-area" x="285" y="255" width="160" height="210"/>
        <line x1="360" y1="230" x2="360" y2="285" class="wire"/>
        <line x1="360" y1="435" x2="360" y2="490" class="wire"/>
        <line x1="310" y1="285" x2="410" y2="285" class="wire"/>
        <line x1="310" y1="435" x2="410" y2="435" class="wire"/>

        <line x1="310" y1="285" x2="310" y2="325" class="wire"/>
        <path d="M 310 325
                 A 9 9 0 0 0 310 343
                 A 9 9 0 0 0 310 361
                 A 9 9 0 0 0 310 379
                 A 9 9 0 0 0 310 397" class="comp"/>
        <line x1="310" y1="397" x2="310" y2="435" class="wire"/>
        <text x="292" y="365" class="lbl" text-anchor="end">L1</text>

        <line x1="410" y1="285" x2="410" y2="352" class="wire"/>
        <line x1="390" y1="352" x2="430" y2="352" class="comp"/>
        <line x1="390" y1="368" x2="430" y2="368" class="comp"/>
        <line x1="410" y1="368" x2="410" y2="435" class="wire"/>
        <text x="438" y="365" class="lbl" text-anchor="start">C1</text>
      </g>

      <line x1="510" y1="255" x2="510" y2="465" class="wire" stroke-width="1.6"/>
      <polygon points="510,248 504,263 516,263" class="comp-fill"/>
      <polygon points="510,472 504,457 516,457" class="comp-fill"/>
      <text x="524" y="365" class="lbl" text-anchor="start">U<tspan baseline-shift="sub" font-size="11">к</tspan>(t)</text>

      <g class="el-group" data-el="vd">
        <rect class="hit-area" x="580" y="205" width="65" height="50"/>
        <polygon points="590,214 590,246 624,230" class="comp"/>
        <line x1="624" y1="214" x2="624" y2="246" class="comp"/>
        <text x="607" y="202" class="lbl">VD</text>
      </g>

      <g class="el-group" data-el="c2">
        <rect class="hit-area" x="690" y="325" width="80" height="90"/>
        <line x1="730" y1="230" x2="730" y2="345" class="wire"/>
        <line x1="708" y1="345" x2="752" y2="345" class="comp"/>
        <line x1="708" y1="361" x2="752" y2="361" class="comp"/>
        <line x1="730" y1="361" x2="730" y2="490" class="wire"/>
        <text x="762" y="358" class="lbl">C2</text>
      </g>

      <g class="el-group" data-el="r1">
        <rect class="hit-area" x="830" y="320" width="80" height="100"/>
        <line x1="870" y1="230" x2="870" y2="330" class="wire"/>
        <rect x="854" y="330" width="32" height="80" class="comp"/>
        <line x1="870" y1="410" x2="870" y2="490" class="wire"/>
        <text x="898" y="375" class="lbl">R1</text>
      </g>

      <g class="el-group" data-el="c3">
        <rect class="hit-area" x="960" y="200" width="80" height="60"/>
        <line x1="990" y1="200" x2="990" y2="260" class="comp"/>
        <line x1="1006" y1="200" x2="1006" y2="260" class="comp"/>
        <text x="998" y="188" class="lbl">C3</text>
      </g>

      <circle cx="1120" cy="230" r="5.5" class="term"/>
      <circle cx="1120" cy="490" r="5.5" class="term"/>
      <line x1="1148" y1="265" x2="1148" y2="455" class="wire"/>
      <polygon points="1148,258 1142,273 1154,273" class="comp-fill"/>
      <polygon points="1148,462 1142,447 1154,447" class="comp-fill"/>
      <text x="1162" y="365" class="lbl" text-anchor="start">u(t)</text>

      <circle cx="360" cy="230" r="4.5" class="node"/>
      <circle cx="360" cy="490" r="4.5" class="node"/>
      <circle cx="730" cy="230" r="4.5" class="node"/>
      <circle cx="730" cy="490" r="4.5" class="node"/>
      <circle cx="870" cy="230" r="4.5" class="node"/>
      <circle cx="870" cy="490" r="4.5" class="node"/>

      <line x1="210" y1="230" x2="590" y2="230" class="current-flow flow-in"/>
      <line x1="624" y1="230" x2="990" y2="230" class="current-flow flow-in"/>
      <line x1="1006" y1="230" x2="1120" y2="230" class="current-flow flow-red"/>

      <line x1="360" y1="230" x2="360" y2="285" class="current-flow flow-grn"/>
      <line x1="360" y1="435" x2="360" y2="490" class="current-flow flow-grn"/>
      <line x1="730" y1="230" x2="730" y2="345" class="current-flow flow-grn"/>
      <line x1="730" y1="361" x2="730" y2="490" class="current-flow flow-grn"/>
      <line x1="870" y1="230" x2="870" y2="330" class="current-flow flow-grn"/>
      <line x1="870" y1="410" x2="870" y2="490" class="current-flow flow-grn"/>
      <line x1="210" y1="490" x2="1120" y2="490" class="current-flow flow-grn" opacity="0.35"/>

      <path class="dash-conn" stroke="var(--blue)" d="M 182 490 C 182 545, 260 560, 340 560"/>
      <circle cx="182" cy="490" r="4" class="conn-dot" fill="var(--blue)"/>
      <circle cx="340" cy="560" r="4.5" class="conn-dot" fill="var(--blue)"/>

      <path class="dash-conn" stroke="var(--purple)" d="M 510 230 C 510 190, 510 170, 510 160"/>
      <circle cx="510" cy="230" r="4" class="conn-dot" fill="var(--purple)"/>
      <circle cx="510" cy="160" r="4.5" class="conn-dot" fill="var(--purple)"/>

      <path class="dash-conn" stroke="var(--green)" d="M 1148 365 C 1165 365, 1175 390, 1190 390"/>
      <circle cx="1148" cy="365" r="4" class="conn-dot" fill="var(--green)"/>
      <circle cx="1190" cy="390" r="4.5" class="conn-dot" fill="var(--green)"/>

      <!-- 1. S_ЧМ(t) — чистый ЧМ с постоянной амплитудой -->
      <text x="50" y="44" class="lbl" fill="var(--purple)">S<tspan baseline-shift="sub" font-size="11">ЧМ</tspan>(t)</text>
      <text x="270" y="44" class="title">входной ЧМ-сигнал (постоянная амплитуда)</text>
      <rect x="40" y="54" width="450" height="155" rx="12" class="frame" stroke="var(--purple)"/>
      <path id="sig-uk-env-top" class="sig-env" stroke="var(--purple)" d=""/>
      <path id="sig-uk-env-bot" class="sig-env" stroke="var(--purple)" d=""/>
      <path id="sig-uk" class="sig" stroke="var(--purple)" d=""/>

      <text x="50" y="510" class="lbl" fill="var(--blue)">S<tspan baseline-shift="sub" font-size="11">ЧМ</tspan>(t)</text>
      <text x="270" y="510" class="title">АЧМ на контуре L1‖C1 (огибающая + ЧМ)</text>
      <rect x="40" y="520" width="450" height="155" rx="12" class="frame" stroke="var(--blue)"/>
      <path id="sig-in-env-top" class="sig-env" stroke="var(--blue)" d=""/>
      <path id="sig-in-env-bot" class="sig-env" stroke="var(--blue)" d=""/>
      <path id="sig-in" class="sig" stroke="var(--blue)" d=""/>

      <text x="1180" y="310" class="lbl" fill="var(--green)">u(t)</text>
      <text x="1410" y="310" class="title">выход после C3</text>
      <rect x="1170" y="320" width="440" height="155" rx="12" class="frame" stroke="var(--green)"/>
      <path id="sig-out" class="sig" stroke="var(--green)" d=""/>

      <text x="820" y="720" class="title">Одноконтурный частотный детектор: S_ЧМ(t) → L1‖C1 → VD → C2‖R1 → C3 → u(t)</text>
    `;
  } else {
    // АМПЛИТУДНЫЙ ДЕТЕКТОР
    body = `
      <line x1="580" y1="520" x2="1120" y2="520" class="wire"/>
      <circle cx="580" cy="330" r="5.5" class="term"/>
      <circle cx="580" cy="520" r="5.5" class="term"/>
      <line x1="580" y1="340" x2="580" y2="510" class="wire"/>
      <line x1="556" y1="355" x2="556" y2="495" class="wire"/>
      <polygon points="556,347 550,362 562,362" class="comp-fill"/>
      <polygon points="556,503 550,488 562,488" class="comp-fill"/>
      <text x="540" y="430" class="lbl" text-anchor="end">S<tspan baseline-shift="sub" font-size="11">AM</tspan>(t)</text>

      <line x1="580" y1="330" x2="710" y2="330" class="wire"/>
      <line x1="580" y1="330" x2="710" y2="330" class="current-flow flow-in"/>

      <g class="el-group" data-el="vd1">
        <rect class="hit-area" x="690" y="280" width="90" height="85"/>
        <polygon points="710,308 710,352 754,330" class="comp"/>
        <line x1="754" y1="308" x2="754" y2="352" class="comp"/>
        <text x="730" y="294" class="lbl">VD1</text>
      </g>

      <line x1="754" y1="330" x2="930" y2="330" class="wire"/>
      <line x1="754" y1="330" x2="930" y2="330" class="current-flow flow-in"/>
      <circle cx="840" cy="330" r="4.5" class="node"/>
      <circle cx="930" cy="330" r="4.5" class="node"/>

      <g class="el-group" data-el="c1">
        <rect class="hit-area" x="800" y="380" width="100" height="100"/>
        <line x1="840" y1="330" x2="840" y2="410" class="wire"/>
        <line x1="812" y1="410" x2="868" y2="410" class="comp"/>
        <line x1="812" y1="428" x2="868" y2="428" class="comp"/>
        <line x1="840" y1="428" x2="840" y2="520" class="wire"/>
        <text x="882" y="424" class="lbl">C1</text>
      </g>
      <line x1="840" y1="330" x2="840" y2="410" class="current-flow flow-grn"/>
      <line x1="840" y1="428" x2="840" y2="520" class="current-flow flow-grn"/>
      <circle cx="840" cy="520" r="4.5" class="node"/>

      <g class="el-group" data-el="r1">
        <rect class="hit-area" x="895" y="340" width="110" height="155"/>
        <line x1="930" y1="330" x2="930" y2="375" class="wire"/>
        <rect x="914" y="375" width="32" height="100" class="comp"/>
        <line x1="930" y1="475" x2="930" y2="520" class="wire"/>
        <text x="962" y="430" class="lbl">R1</text>
      </g>
      <line x1="930" y1="330" x2="930" y2="375" class="current-flow flow-grn"/>
      <line x1="930" y1="475" x2="930" y2="520" class="current-flow flow-grn"/>
      <circle cx="930" cy="520" r="4.5" class="node"/>

      <g class="el-group" data-el="c2">
        <rect class="hit-area" x="980" y="265" width="100" height="115"/>
        <line x1="930" y1="330" x2="1020" y2="330" class="wire"/>
        <line x1="1020" y1="298" x2="1020" y2="362" class="comp"/>
        <line x1="1038" y1="298" x2="1038" y2="362" class="comp"/>
        <line x1="1038" y1="330" x2="1120" y2="330" class="wire"/>
        <text x="1029" y="284" class="lbl">C2</text>
      </g>
      <line x1="930" y1="330" x2="1020" y2="330" class="current-flow flow-red"/>
      <line x1="1038" y1="330" x2="1120" y2="330" class="current-flow flow-red"/>

      <circle cx="1120" cy="330" r="5.5" class="term"/>
      <circle cx="1120" cy="520" r="5.5" class="term"/>
      <line x1="1120" y1="340" x2="1120" y2="510" class="wire"/>
      <line x1="1144" y1="355" x2="1144" y2="495" class="wire"/>
      <polygon points="1144,347 1138,362 1150,362" class="comp-fill"/>
      <polygon points="1144,503 1138,488 1150,488" class="comp-fill"/>
      <text x="1160" y="430" class="lbl" text-anchor="start">u(t)</text>

      <line x1="580" y1="520" x2="930" y2="520" class="current-flow flow-in" opacity="0.4"/>
      <line x1="930" y1="520" x2="1120" y2="520" class="current-flow flow-red" opacity="0.4"/>

      <path class="dash-conn" stroke="var(--purple)" d="M 490 131 C 585 131, 640 205, 705 262 C 752 302, 772 296, 790 318"/>
      <circle cx="490" cy="131" r="4" class="conn-dot" fill="var(--purple)"/>
      <circle cx="790" cy="318" r="4.5" class="conn-dot" fill="var(--purple)"/>

      <path class="dash-conn" stroke="var(--blue)" d="M 490 360 C 520 360, 532 392, 552 422"/>
      <circle cx="490" cy="360" r="4" class="conn-dot" fill="var(--blue)"/>
      <circle cx="552" cy="422" r="4.5" class="conn-dot" fill="var(--blue)"/>

      <path class="dash-conn" stroke="var(--rust)" d="M 1170 228 C 1090 228, 1060 218, 980 224 C 922 228, 898 262, 886 324"/>
      <circle cx="1170" cy="228" r="4" class="conn-dot" fill="var(--rust)"/>
      <circle cx="886" cy="324" r="4.5" class="conn-dot" fill="var(--rust)"/>

      <path class="dash-conn" stroke="var(--green)" d="M 1170 430 C 1160 430, 1154 428, 1148 425"/>
      <circle cx="1170" cy="430" r="4" class="conn-dot" fill="var(--green)"/>
      <circle cx="1148" cy="425" r="4.5" class="conn-dot" fill="var(--green)"/>

      <text x="50" y="44" class="lbl" fill="var(--purple)">U<tspan baseline-shift="sub" font-size="11">д</tspan>(t)</text>
      <text x="270" y="44" class="title">после диода VD1 (полуволны + огибающая)</text>
      <rect x="40" y="54" width="450" height="155" rx="12" class="frame" stroke="var(--purple)"/>
      <path id="sig-ud-env-top" class="sig-env" stroke="var(--purple)" d=""/>
      <path id="sig-ud" class="sig" stroke="var(--purple)" d=""/>

      <text x="50" y="242" class="lbl" fill="var(--blue)">S<tspan baseline-shift="sub" font-size="11">AM</tspan>(t)</text>
      <text x="270" y="242" class="title">вход, АМ-сигнал (с огибающей)</text>
      <rect x="40" y="252" width="450" height="155" rx="12" class="frame" stroke="var(--blue)"/>
      <path id="sig-in-env-top" class="sig-env" stroke="var(--blue)" d=""/>
      <path id="sig-in-env-bot" class="sig-env" stroke="var(--blue)" d=""/>
      <path id="sig-in" class="sig" stroke="var(--blue)" d=""/>

      <text x="1180" y="140" class="lbl" fill="var(--rust)">U<tspan baseline-shift="sub" font-size="11">фнч</tspan>(t)</text>
      <text x="1410" y="140" class="title">огибающая на C1‖R1</text>
      <rect x="1170" y="150" width="440" height="155" rx="12" class="frame" stroke="var(--rust)"/>
      <path id="sig-rc" class="sig" stroke="var(--rust)" d=""/>

      <text x="1180" y="340" class="lbl" fill="var(--green)">u(t)</text>
      <text x="1410" y="340" class="title">выход после C2</text>
      <rect x="1170" y="350" width="440" height="155" rx="12" class="frame" stroke="var(--green)"/>
      <path id="sig-out" class="sig" stroke="var(--green)" d=""/>

      <text x="820" y="630" class="title">Некогерентный амплитудный детектор: VD1 → (C1 ‖ R1) → C2</text>
    `;
  }

  svg.innerHTML = `<defs><style>${commonStyle}</style></defs>${body}`;
  container.appendChild(svg);
  return svg;
}

const MINI_BOXES_AM = [
  { id: 'sig-ud',  x: 40,   y: 54,  w: 450, h: 155 },
  { id: 'sig-in',  x: 40,   y: 252, w: 450, h: 155 },
  { id: 'sig-rc',  x: 1170, y: 150, w: 440, h: 155 },
  { id: 'sig-out', x: 1170, y: 350, w: 440, h: 155 },
];

const MINI_BOXES_FREQ = [
  { id: 'sig-uk',  x: 40,   y: 54,  w: 450, h: 155 },
  { id: 'sig-in',  x: 40,   y: 520, w: 450, h: 155 },
  { id: 'sig-out', x: 1170, y: 320, w: 440, h: 155 },
];

const MINI_LAYOUT = { padL: 16, padT: 8, padR: 10, padB: 16 };

function getViewFor(path) {
  if (!path._view) path._view = { zoomX: 1, zoomY: 1 };
  return path._view;
}

function setupMiniChartZoom(svg) {
  const boxes = _currentMode === 'freq' ? MINI_BOXES_FREQ : MINI_BOXES_AM;
  const getSvgPoint = (clientX, clientY) => {
    const pt = svg.createSVGPoint();
    pt.x = clientX; pt.y = clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };
  const findBox = (p) => boxes.find(b =>
    p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h
  ) || null;

  svg.addEventListener('wheel', (ev) => {
    const b = findBox(getSvgPoint(ev.clientX, ev.clientY));
    if (!b) return;
    ev.preventDefault();
    const path = document.getElementById(b.id);
    if (!path) return;
    const v = getViewFor(path);
    const factor = ev.deltaY < 0 ? 1.12 : 1 / 1.12;
    if (ev.shiftKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
      v.zoomX = Math.max(0.2, Math.min(25, v.zoomX * factor));
    } else if (ev.altKey) {
      v.zoomY = Math.max(0.2, Math.min(25, v.zoomY * factor));
    } else {
      v.zoomX = Math.max(0.2, Math.min(25, v.zoomX * factor));
      v.zoomY = Math.max(0.2, Math.min(25, v.zoomY * factor));
    }
  }, { passive: false });

  svg.addEventListener('dblclick', (ev) => {
    const b = findBox(getSvgPoint(ev.clientX, ev.clientY));
    if (!b) return;
    const path = document.getElementById(b.id);
    if (path) path._view = { zoomX: 1, zoomY: 1 };
  });
}

function bindGroups(svg) {
  svg.querySelectorAll('.el-group').forEach(g => {
    const id = g.getAttribute('data-el');
    g.addEventListener('mouseenter', () => g.classList.add('active'));
    g.addEventListener('mouseleave', () => { if (_activeGroupId !== id) g.classList.remove('active'); });
    g.addEventListener('click', ev => {
      ev.stopPropagation();
      if (_activeGroupId === id) { closePopup(svg); return; }
      openPopup(svg, g, id);
    });
  });
  svg.addEventListener('click', () => closePopup(svg));
}

function closePopup(svg) {
  const old = svg.querySelector('.el-popup');
  if (old) old.remove();
  svg.querySelectorAll('.el-group.active').forEach(e => e.classList.remove('active'));
  _activeGroupId = null;
}

function openPopup(svg, group, id) {
  closePopup(svg);
  _activeGroupId = id;
  group.classList.add('active');
  const info = ELEMENT_INFO[id] || ELEMENT_INFO['vd'];
  const bbox = group.getBBox();
  const vb = svg.viewBox.baseVal;
  const popupW = 360, popupH = 150;
  let px = bbox.x + bbox.width / 2 - popupW / 2;
  let py = bbox.y - popupH - 18;
  if (py < 10) py = bbox.y + bbox.height + 18;
  px = Math.max(10, Math.min(px, vb.width - popupW - 10));

  const NS = 'http://www.w3.org/2000/svg';
  const pop = document.createElementNS(NS, 'g');
  pop.setAttribute('class', 'el-popup');
  pop.innerHTML = `
    <rect x="${px}" y="${py}" width="${popupW}" height="${popupH}" rx="12"
          fill="var(--card)" stroke="var(--ui-accent)" stroke-width="2"/>
    <text x="${px + 16}" y="${py + 28}" font-size="15" font-weight="700" fill="var(--text)">${info.title}</text>
    <g id="pop-close" style="cursor:pointer;">
      <rect x="${px + popupW - 38}" y="${py + 8}" width="28" height="28" rx="6" fill="var(--bg)"/>
      <text x="${px + popupW - 24}" y="${py + 27}" text-anchor="middle" font-size="18" font-weight="700" fill="var(--muted)">×</text>
    </g>
    <foreignObject x="${px + 14}" y="${py + 40}" width="${popupW - 28}" height="${popupH - 46}">
      <div xmlns="http://www.w3.org/1999/xhtml"
           style="font: 12.5px -apple-system, sans-serif; color: var(--muted); line-height: 1.4;">
        ${info.text}
      </div>
    </foreignObject>
  `;
  pop.querySelector('#pop-close').addEventListener('click', ev => {
    ev.stopPropagation(); closePopup(svg);
  });
  pop.addEventListener('click', ev => ev.stopPropagation());
  svg.appendChild(pop);
}

const ELEMENT_INFO = {
  vd1: { title: 'Диод VD1', text: 'Пропускает положительные полуволны входного АМ-сигнала, выполняя некогерентное детектирование.' },
  vd:  { title: 'Диод VD', text: 'Детектирует (выпрямляет) АЧМ-колебание U_к(t), снимаемое с контура L1||C1.' },
  c1:  { title: 'Колебательный контур L1||C1', text: 'Параллельный LC-контур, расстроенный относительно несущей. Преобразует ЧМ в АЧМ (изменение амплитуды на склоне резонансной кривой).' },
  c2:  { title: 'Конденсатор фильтра C2', text: 'Совместно с R1 сглаживает выпрямленные полуволны, выделяя низкочастотную огибающую.' },
  c3:  { title: 'Разделительный конденсатор C3', text: 'Отсекает постоянную составляющую после RC-фильтра, пропуская только переменный полезный сигнал.' },
  r1:  { title: 'Резистор нагрузки R1', text: 'Задаёт разряд конденсатора фильтра (постоянная времени τ = R1·C2).' }
};

function updateMinis(res) {
  if (_currentMode === 'freq') {
    // sig-uk: АЧМ на контуре (огибающая + ЧМ)
    drawInBox('sig-uk',  res.uk,     40,   54,  450, 155, 'var(--purple)', res.envelopeUk);
    // sig-in: чистый ЧМ (постоянная амплитуда 1.0)
    drawInBox('sig-in',  res.input,  40,   520, 450, 155, 'var(--blue)',   res.envelope);
    drawInBox('sig-out', res.output, 1170, 320, 440, 155, 'var(--green)');
  } else {
    drawInBox('sig-ud',  res.ud,     40,   54,  450, 155, 'var(--purple)', res.envelopeUd);
    drawInBox('sig-in',  res.input,  40,   252, 450, 155, 'var(--blue)',   res.envelope);
    drawInBox('sig-rc',  res.rcOut,  1170, 150, 440, 155, 'var(--rust)');
    drawInBox('sig-out', res.output, 1170, 350, 440, 155, 'var(--green)');
  }
}

function drawInBox(id, data, x0, y0, w, h, color, envelope) {
  const path = document.getElementById(id);
  if (!path) return;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = path.ownerSVGElement;
  const { padL, padT, padR, padB } = MINI_LAYOUT;
  const plotX = x0 + padL, plotY = y0 + padT;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const isUnipolar = (id === 'sig-ud' || id === 'sig-rc');
  const yZero = isUnipolar ? (plotY + plotH) : (plotY + plotH / 2);

  const clipId = 'clip-' + id;
  if (!svg.querySelector('#' + clipId)) {
    const defs = svg.querySelector('defs');
    const cp = document.createElementNS(NS, 'clipPath');
    cp.setAttribute('id', clipId);
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', plotX); r.setAttribute('y', plotY);
    r.setAttribute('width', plotW); r.setAttribute('height', plotH);
    r.setAttribute('rx', 4);
    cp.appendChild(r); defs.appendChild(cp);
  }
  path.setAttribute('clip-path', `url(#${clipId})`);
  const view = getViewFor(path);
  const step = Math.max(1, Math.floor(data.length / 400));

  let mean = 0, count = 0, maxDev = 1e-6;
  if (isUnipolar) {
    for (let i = 0; i < data.length; i += step) {
      if (data[i] > maxDev) maxDev = data[i];
      if (envelope && envelope[i] > maxDev) maxDev = envelope[i];
    }
    path._mean = 0;
  } else {
    for (let i = 0; i < data.length; i += step) { mean += data[i]; count++; }
    mean = count ? mean / count : 0;
    for (let i = 0; i < data.length; i += step) {
      const dev = Math.abs(data[i] - mean);
      if (dev > maxDev) maxDev = dev;
      if (envelope) {
        const ev = Math.abs(envelope[i] - mean);
        if (ev > maxDev) maxDev = ev;
      }
    }
    if (path._mean === undefined) path._mean = mean;
    else path._mean += (mean - path._mean) * 0.08;
  }
  if (path._maxDev === undefined) path._maxDev = maxDev;
  else if (maxDev > path._maxDev * 1.05) path._maxDev = maxDev;
  else path._maxDev += (maxDev - path._maxDev) * 0.03;

  const useMean = isUnipolar ? 0 : path._mean;
  const useMaxDev = (path._maxDev || 1);

  if (!path._axesAdded) {
    const g = document.createElementNS(NS, 'g');
    let bg = '';
    for (let i = 1; i < 4; i++) {
      const gy = plotY + (plotH * i) / 4;
      bg += `<line x1="${plotX}" y1="${gy.toFixed(1)}" x2="${plotX + plotW}" y2="${gy.toFixed(1)}" class="gridline"/>`;
    }
    for (let i = 1; i < 6; i++) {
      const gx = plotX + (plotW * i) / 6;
      bg += `<line x1="${gx.toFixed(1)}" y1="${plotY}" x2="${gx.toFixed(1)}" y2="${plotY + plotH}" class="gridline"/>`;
    }
    bg += `<line x1="${plotX}" y1="${yZero.toFixed(1)}" x2="${plotX + plotW}" y2="${yZero.toFixed(1)}" class="axis-line"/>`;
    bg += `<line x1="${plotX}" y1="${plotY}" x2="${plotX}" y2="${plotY + plotH}" class="axis-line"/>`;
    g.innerHTML = bg;
    path.parentNode.insertBefore(g, path);
    path._axesAdded = true;
  }

  const sampleAtS = (arr, s) => {
    if (!arr || arr.length < 2) return 0;
    const len = arr.length;
    const bufFrac = Math.max(0, Math.min(1, s / view.zoomX));
    const idx = bufFrac * (len - 1);
    const i0 = Math.floor(idx);
    const i1 = Math.min(len - 1, i0 + 1);
    const a = idx - i0;
    return arr[i0] * (1 - a) + arr[i1] * a;
  };

  const yOf = (v) => {
    if (isUnipolar) return yZero - (v / useMaxDev) * plotH * 0.94 * view.zoomY;
    const norm = (v - useMean) / useMaxDev;
    return yZero - norm * (plotH / 2) * 0.92 * view.zoomY;
  };

  const steps = 1000;
  let d = '';
  for (let k = 0; k <= steps; k++) {
    const s = k / steps;
    const x = plotX + s * plotW;
    const y = yOf(sampleAtS(data, s));
    d += (k === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
  }
  path.setAttribute('d', d);
  path.setAttribute('stroke', color);

  if (envelope) {
    const pTop = document.getElementById(id + '-env-top');
    const pBot = document.getElementById(id + '-env-bot');
    let dTop = '', dBot = '';
    for (let k = 0; k <= steps; k++) {
      const s = k / steps;
      const x = plotX + s * plotW;
      const ev = sampleAtS(envelope, s);
      const yTop = yOf(ev);
      const yBot = isUnipolar ? yZero : yOf(-ev);
      dTop += (k === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + yTop.toFixed(1) + ' ';
      dBot += (k === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + yBot.toFixed(1) + ' ';
    }
    if (pTop) { pTop.setAttribute('d', dTop); pTop.setAttribute('stroke', color); pTop.setAttribute('clip-path', `url(#${clipId})`); }
    if (pBot) { pBot.setAttribute('d', dBot); pBot.setAttribute('stroke', color); pBot.setAttribute('clip-path', `url(#${clipId})`); }
  }

  if (!path._cursor) {
    const gCur = document.createElementNS(NS, 'g');
    gCur.setAttribute('clip-path', `url(#${clipId})`);
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('class', 'cur-line'); line.setAttribute('stroke', color);
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('class', 'cur-dot'); dot.setAttribute('r', '4.2'); dot.setAttribute('fill', color);
    const txt = document.createElementNS(NS, 'text');
    txt.setAttribute('class', 'cur-val'); txt.setAttribute('fill', color);
    gCur.appendChild(line); gCur.appendChild(dot); gCur.appendChild(txt);
    path.parentNode.appendChild(gCur);
    path._cursor = { g: gCur, line, dot, txt };
  }

  const animSpeed = window.__animSpeed || 1;
  const tSec = performance.now() / 1000;
  const sweepPeriod = 3.2;
  const phaseOffset = (x0 * 0.0015) % 1;
  const sCur = ((tSec * animSpeed / sweepPeriod) + phaseOffset) % 1;
  const cx = plotX + sCur * plotW;
  const val = sampleAtS(data, sCur);
  const cy = yOf(val);

  let curOpacity = 1;
  const fade = 0.06;
  if (sCur < fade) curOpacity = sCur / fade;
  else if (sCur > 1 - fade) curOpacity = (1 - sCur) / fade;

  const cur = path._cursor;
  cur.g.setAttribute('opacity', curOpacity.toFixed(2));
  cur.line.setAttribute('x1', cx.toFixed(1));
  cur.line.setAttribute('y1', plotY.toFixed(1));
  cur.line.setAttribute('x2', cx.toFixed(1));
  cur.line.setAttribute('y2', (plotY + plotH).toFixed(1));
  cur.dot.setAttribute('cx', cx.toFixed(1));
  cur.dot.setAttribute('cy', cy.toFixed(1));

  const sign = val >= 0 ? '+' : '−';
  const valStr = sign + Math.abs(val).toFixed(2);
  const textAbove = (cx > plotX + plotW - 44);
  const tx = textAbove ? cx - 6 : cx + 6;
  const ty = Math.max(plotY + 11, Math.min(plotY + plotH - 4, cy - 6));
  cur.txt.setAttribute('x', tx.toFixed(1));
  cur.txt.setAttribute('y', ty.toFixed(1));
  cur.txt.setAttribute('text-anchor', textAbove ? 'end' : 'start');
  cur.txt.textContent = valStr;
}
