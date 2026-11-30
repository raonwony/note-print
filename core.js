'use strict';
/* 화면(app.js)과 PDF 내보내기(pdf.js)가 같이 쓰는 규칙들.
   두 곳이 같은 계산을 쓰기 때문에, 화면에서 본 것과 인쇄소 PDF가 같게 나옵니다. */
(function () {
  const NP = (window.NP = window.NP || {});
  NP.MM_PT = 25.4 / 72;

  /* 글꼴: 화면(@font-face, style.css)과 PDF(파일을 직접 넣음)가 같은 파일을 씁니다. */
  NP.fonts = {
    pretendard: { label: 'Pretendard (고딕)', css: "'NP-Pretendard'", files: { 400: 'fonts/Pretendard-Regular.ttf', 700: 'fonts/Pretendard-Bold.ttf' } },
    nanumpen: { label: '나눔손글씨 펜 (손글씨)', css: "'NP-NanumPen'", files: { 400: 'fonts/NanumPenScript-Regular.ttf' } },
    poorstory: { label: '푸어스토리 (손글씨)', css: "'NP-PoorStory'", files: { 400: 'fonts/PoorStory-Regular.ttf' } },
    gaegu: { label: '개구 (손글씨, 일상 글자만)', css: "'NP-Gaegu'", files: { 400: 'fonts/Gaegu-Regular.ttf', 700: 'fonts/Gaegu-Bold.ttf' }, limited: true },
  };

  /* 색: 인쇄용 CMYK(%)로 저장합니다. 검정은 K 한 가지로만 찍습니다.
     group: basic(검정·회색, 고정) / brand(iLang 브랜드 색, 값 수정 가능) / mine(내 색, 추가·삭제 가능) */
  NP.defaultColors = () => [
    { id: 'k100', name: 'Real Black', group: 'basic', c: 0, m: 0, y: 0, k: 100, fixed: true },
    { id: 'k70', name: '진한 회색', group: 'basic', c: 0, m: 0, y: 0, k: 70, fixed: true },
    { id: 'k40', name: '회색', group: 'basic', c: 0, m: 0, y: 0, k: 40, fixed: true },
    { id: 'k20', name: '연한 회색', group: 'basic', c: 0, m: 0, y: 0, k: 20, fixed: true },
    // iLang 브랜드 색상표 (iLang_Final Deck 7쪽)
    { id: 'b-ink', name: 'Ink Black', group: 'brand', c: 0, m: 0, y: 0, k: 92 },
    { id: 'b-char', name: 'Charcoal', group: 'brand', c: 0, m: 22, y: 7, k: 77 },
    { id: 'b-stone', name: 'Stone Gray', group: 'brand', c: 0, m: 3, y: 8, k: 44 },
    { id: 'b-warm', name: 'Warm Gray', group: 'brand', c: 0, m: 2, y: 7, k: 21 },
    { id: 'b-ivory', name: 'Soft Ivory', group: 'brand', c: 0, m: 2, y: 5, k: 7 },
    { id: 'b-paper', name: 'Paper White', group: 'brand', c: 0, m: 1, y: 3, k: 3 },
    { id: 'b-orange', name: 'iLang Orange', group: 'brand', c: 0, m: 56, y: 81, k: 5 },
    { id: 'b-blue', name: 'Ripple Blue', group: 'brand', c: 43, m: 18, y: 0, k: 13 },
    // 브랜드 색에 어울리게 더한 자연스러운 녹색 (#8cb37a 쯤)
    { id: 'b-green', name: 'Leaf Green', group: 'brand', c: 22, m: 0, y: 32, k: 30 },
  ];
  NP.MAX_CUSTOM_COLORS = 12;
  NP.rgbToCmyk = (r, g, b) => { // 브랜드 색상표와 같은 단순 계산식 (r,g,b: 0~255)
    r /= 255; g /= 255; b /= 255;
    const k = 1 - Math.max(r, g, b);
    if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
    const f = v => Math.round((1 - v - k) / (1 - k) * 100);
    return { c: f(r), m: f(g), y: f(b), k: Math.round(k * 100) };
  };
  NP.cmykToHex = (c, m, y, k) => '#' + [c, m, y].map(v => Math.round(255 * (1 - v / 100) * (1 - k / 100)).toString(16).padStart(2, '0')).join('');
  /* 화면에 보이는 색(RGB)은 CMYK를 단순 환산한 것이라 실제 인쇄색과 조금 다를 수 있습니다. */
  NP.cmykToRgb = (c, m, y, k, t = 1) => {
    const f = v => Math.round(255 * (1 - (v * t) / 100) * (1 - (k * t) / 100));
    return `rgb(${f(c)},${f(m)},${f(y)})`;
  };

  /* 모눈 줄·점의 위치 (도련 영역까지 이어서). 가장자리 여백이 같도록 가운데 맞춥니다. */
  NP.gridGeometry = (w, h, size, bleed) => {
    const r3 = v => Math.round(v * 1000) / 1000;
    const ox = (w % size) / 2, oy = (h % size) / 2, xs = [], ys = [];
    for (let i = Math.ceil((-bleed - ox) / size - 1e-9); i <= Math.floor((w + bleed - ox) / size + 1e-9); i++) xs.push(r3(ox + i * size));
    for (let i = Math.ceil((-bleed - oy) / size - 1e-9); i <= Math.floor((h + bleed - oy) / size + 1e-9); i++) ys.push(r3(oy + i * size));
    return { xs, ys, ox, oy };
  };

  /* "칸 나누기" 도형의 안쪽 줄들 (물건 안쪽 기준 mm) */
  NP.cellLines = it => {
    const out = [];
    for (let i = 1; i < it.cols; i++) out.push([it.w * i / it.cols, 0, it.w * i / it.cols, it.h]);
    for (let j = 1; j < it.rows; j++) out.push([0, it.h * j / it.rows, it.w, it.h * j / it.rows]);
    return out;
  };
  NP.dashOf = th => [Math.max(1.5, th * 5), Math.max(1, th * 3)];

  /* 글 속의 {쪽}, {전체}를 쪽 번호로 바꿉니다. */
  NP.resolveText = (text, pageNo, total) => String(text).replace(/\{쪽\}/g, pageNo).replace(/\{전체\}/g, total);

  /* 줄바꿈 규칙: 띄어쓰기에서만 줄을 바꾸고, 한 낱말이 너무 길면 글자 단위로 자릅니다.
     (화면 쪽은 CSS word-break:keep-all + overflow-wrap:anywhere 로 같은 규칙) */
  NP.wrapText = (text, maxW, measure) => {
    const out = [];
    for (const para of String(text).split('\n')) {
      const toks = para.match(/ +|[^ ]+/g) || [];
      let line = '', lw = 0;
      for (const t of toks) {
        if (t[0] === ' ') { line += t; lw += measure(t); continue; }
        const w = measure(t);
        if (lw + w <= maxW + 1e-6) { line += t; lw += w; continue; }
        if (line.trim() !== '') { out.push(line); line = ''; lw = 0; }
        if (w <= maxW + 1e-6) { line = t; lw = w; continue; }
        for (const ch of [...t]) {
          const cw = measure(ch);
          if (lw + cw > maxW + 1e-6 && line !== '') { out.push(line); line = ''; lw = 0; }
          line += ch; lw += cw;
        }
      }
      out.push(line);
    }
    return out;
  };

  /* ---------- 글자 일부만 다른 크기·색 (spans) + 양쪽 맞춤·균등 배분 ----------
     it.spans = [{a, b, pt?, color?}] : it.text 의 글자 번호(a 이상 b 미만) 구간에만 다른 크기·색을 줍니다. */
  NP.charStyles = (it, n) => { // 글자마다 {pt, color}
    const arr = Array.from({ length: n }, () => ({ pt: it.pt, color: it.color }));
    for (const sp of it.spans || []) for (let i = Math.max(0, sp.a); i < Math.min(n, sp.b); i++) { if (sp.pt) arr[i].pt = sp.pt; if (sp.color) arr[i].color = sp.color; }
    return arr;
  };
  NP.resolveChars = (chars, styles, pageNo, total) => { // {쪽}·{전체}를 글자 배열 안에서 바꾸기 (서식은 첫 글자 것)
    const out = [], st = [];
    for (let i = 0; i < chars.length; i++) {
      const two = chars[i] === '{' && chars[i + 1] === '쪽' && chars[i + 2] === '}', all = chars[i] === '{' && chars[i + 1] === '전' && chars[i + 2] === '체' && chars[i + 3] === '}';
      if (two || all) { for (const d of String(two ? pageNo : total)) { out.push(d); st.push(styles[i]); } i += two ? 2 : 3; continue; }
      out.push(chars[i]); st.push(styles[i]);
    }
    return { chars: out, styles: st };
  };
  /* 줄 나누기 (wrapText와 같은 규칙, 글자마다 폭이 달라도 됨). 반환: [{a, b, w, last}] — b는 줄 끝 띄어쓰기를 뺀 끝, w는 그 폭(mm), last는 문단의 마지막 줄 */
  NP.layoutChars = (chars, maxW, mw) => {
    const lines = [], n = chars.length, E = 1e-6;
    const sumW = (a, b) => { let t = 0; for (let j = a; j < b; j++) t += mw(j); return t; };
    const push = (a, b, last) => { let e = b; while (e > a && chars[e - 1] === ' ') e--; lines.push({ a, b: e, w: sumW(a, e), last: !!last }); };
    let p = 0;
    for (;;) {
      let e = p; while (e < n && chars[e] !== '\n') e++;
      let ls = p, lw = 0, k = p, has = false; // has: 이 줄에 띄어쓰기 아닌 글자가 있는가
      while (k < e) {
        const isSp = chars[k] === ' '; let t = k; while (t < e && (chars[t] === ' ') === isSp) t++;
        const tw = sumW(k, t);
        if (isSp) { lw += tw; k = t; continue; }
        if (lw + tw <= maxW + E) { lw += tw; has = true; k = t; continue; }
        if (has) { push(ls, k, false); } ls = k; lw = 0; has = false;
        if (tw <= maxW + E) { lw = tw; has = true; k = t; continue; }
        for (let j = k; j < t; j++) { const cw = mw(j); if (lw + cw > maxW + E && j > ls) { push(ls, j, false); ls = j; lw = 0; } lw += cw; has = true; }
        k = t;
      }
      push(ls, e, true);
      if (e >= n) break;
      p = e + 1;
    }
    return lines;
  };

  /* ---------- 도형 윤곽 (화면 SVG와 PDF가 같은 좌표를 씁니다) ---------- */
  const KAPPA = 0.5522847498;
  function smoothPath(pts, closed) { // 점들을 부드러운 곡선(Catmull-Rom → 베지어)으로 잇기
    const n = pts.length, ops = [];
    if (n < 2) return ops;
    const P = i => (closed ? pts[((i % n) + n) % n] : pts[Math.min(n - 1, Math.max(0, i))]);
    ops.push(['M', pts[0][0], pts[0][1]]);
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      ops.push(['C', p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]]);
    }
    if (closed) ops.push(['Z']);
    return ops;
  }
  NP.shapePath = it => { // 물건 안쪽 좌표(mm, 왼쪽 위가 0,0)의 윤곽선 명령들
    const w = it.w, h = it.h;
    if (it.type === 'path') return smoothPath(it.pts.map(p => [p[0] * w, p[1] * h]), it.closed);
    if (it.kind === 'ellipse') {
      const rx = w / 2, ry = h / 2, cx = rx, cy = ry;
      return [['M', cx + rx, cy], ['C', cx + rx, cy + KAPPA * ry, cx + KAPPA * rx, cy + ry, cx, cy + ry], ['C', cx - KAPPA * rx, cy + ry, cx - rx, cy + KAPPA * ry, cx - rx, cy],
        ['C', cx - rx, cy - KAPPA * ry, cx - KAPPA * rx, cy - ry, cx, cy - ry], ['C', cx + KAPPA * rx, cy - ry, cx + rx, cy - KAPPA * ry, cx + rx, cy], ['Z']];
    }
    if (it.kind === 'triangle') return [['M', w / 2, 0], ['L', w, h], ['L', 0, h], ['Z']];
    if (it.kind === 'star') {
      const n = Math.max(3, Math.min(12, Math.round(it.pts) || 5)), raw = [];
      for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? 0.42 : 1; raw.push([Math.cos(a) * r, Math.sin(a) * r]); }
      const xs = raw.map(p => p[0]), ys = raw.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const ops = raw.map((p, i) => [i ? 'L' : 'M', (p[0] - x0) / (x1 - x0) * w, (p[1] - y0) / (y1 - y0) * h]);
      ops.push(['Z']); return ops;
    }
    const r = Math.max(0, Math.min(it.r || 0, w / 2, h / 2)), k = r * (1 - KAPPA);
    if (r <= 0) return [['M', 0, 0], ['L', w, 0], ['L', w, h], ['L', 0, h], ['Z']];
    return [['M', r, 0], ['L', w - r, 0], ['C', w - k, 0, w, k, w, r], ['L', w, h - r], ['C', w, h - k, w - k, h, w - r, h], ['L', r, h], ['C', k, h, 0, h - k, 0, h - r], ['L', 0, r], ['C', 0, k, k, 0, r, 0], ['Z']];
  };
  NP.opsToD = ops => ops.map(o => o.join(' ').replace(/^(.) /, '$1')).join(' ');
  NP.isClosedShape = it => it.type === 'shape' || (it.type === 'path' && it.closed);

  /* 무늬 채우기(도트·격자·줄)의 표시 위치 — 도형의 왼쪽 위를 기준으로 */
  NP.patternMarks = (pat, w, h) => {
    const g = Math.max(1, pat.gap || 3), out = { dots: [], vl: [], hl: [] };
    if (pat.kind === 'dot') { for (let y = g / 2; y < h + g; y += g) for (let x = g / 2; x < w + g; x += g) { out.dots.push([x, y]); if (out.dots.length > 9000) return out; } }
    else { if (pat.kind === 'grid') for (let x = 0; x <= w + 1e-6; x += g) out.vl.push(x); for (let y = 0; y <= h + 1e-6; y += g) out.hl.push(y); }
    return out;
  };

  /* 화살표: 끝점에 삼각형 머리를 달고, 선은 머리 밑에서 끊어서 뾰족한 끝이 삐져나오지 않게 */
  NP.arrowGeom = it => {
    let { x1, y1, x2, y2 } = it;
    const len = Math.hypot(x2 - x1, y2 - y1), heads = [];
    if (len < 0.01 || (it.ah !== 'arrow' && it.at !== 'arrow')) return { x1, y1, x2, y2, heads };
    const ux = (x2 - x1) / len, uy = (y2 - y1) / len, L = Math.min(len / 2, Math.max(2.5, it.th * 7)), Wd = L * 0.5;
    const make = (tx, ty, dx, dy) => { const bx = tx - dx * L, by = ty - dy * L; return { poly: [[tx, ty], [bx - dy * Wd, by + dx * Wd], [bx + dy * Wd, by - dx * Wd]], base: [bx + dx * L * 0.15, by + dy * L * 0.15] }; };
    if (it.ah === 'arrow') { const m = make(x2, y2, ux, uy); heads.push(m.poly); [x2, y2] = m.base; }
    if (it.at === 'arrow') { const m = make(it.x1, it.y1, -ux, -uy); heads.push(m.poly); [x1, y1] = m.base; }
    return { x1, y1, x2, y2, heads };
  };

  /* ---------- 표 ---------- */
  NP.tableGeom = it => {
    const R = it.rh.length, C = it.cw.length, X = [0], Y = [0];
    for (const v of it.cw) X.push(X[X.length - 1] + v);
    for (const v of it.rh) Y.push(Y[Y.length - 1] + v);
    const owner = Array.from({ length: R }, () => Array(C).fill(null)), cells = [];
    for (const m of it.merges || []) {
      if (m.r < 0 || m.c < 0 || m.r + m.rs > R || m.c + m.cs > C) continue;
      let clash = false; for (let r = m.r; r < m.r + m.rs; r++) for (let c = m.c; c < m.c + m.cs; c++) if (owner[r][c]) clash = true;
      if (clash) continue;
      for (let r = m.r; r < m.r + m.rs; r++) for (let c = m.c; c < m.c + m.cs; c++) owner[r][c] = { r: m.r, c: m.c, rs: m.rs, cs: m.cs };
    }
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (!owner[r][c]) owner[r][c] = { r, c, rs: 1, cs: 1 };
      const o = owner[r][c];
      if (o.r === r && o.c === c) cells.push({ r, c, rs: o.rs, cs: o.cs, x: X[c], y: Y[r], w: X[c + o.cs] - X[c], h: Y[r + o.rs] - Y[r], key: r + ',' + c });
    }
    return { R, C, X, Y, owner, cells };
  };
  NP.tableSegments = it => {
    const g = NP.tableGeom(it), { R, C, X, Y, owner } = g, segs = [], same = (a, b) => a.r === b.r && a.c === b.c;
    for (let i = 0; i <= C; i++) {
      if (!it.outer && (i === 0 || i === C)) continue;
      let start = null;
      for (let r = 0; r <= R; r++) {
        const on = r < R && !(i > 0 && i < C && same(owner[r][i - 1], owner[r][i]));
        if (on && start === null) start = r;
        if (!on && start !== null) { segs.push([X[i], Y[start], X[i], Y[r]]); start = null; }
      }
    }
    for (let j = 0; j <= R; j++) {
      if (!it.outer && (j === 0 || j === R)) continue;
      let start = null;
      for (let c = 0; c <= C; c++) {
        const on = c < C && !(j > 0 && j < R && same(owner[j - 1][c], owner[j][c]));
        if (on && start === null) start = c;
        if (!on && start !== null) { segs.push([X[start], Y[j], X[c], Y[j]]); start = null; }
      }
    }
    return segs;
  };
  NP.cellStyle = (it, key) => ({ font: 'pretendard', pt: 9, bold: false, align: 'left', valign: 'top', color: 'k100', text: '', fill: null, ...((it.cells || {})[key] || {}) });

  /* ---------- 쪽 번호 (한 번에 자동 + 쪽마다 예외) ---------- */
  // 안전 여백: 기본값(doc.safe)을 네 면에 똑같이 쓰고, 면마다 따로 정한 값(doc.safeSides)이 있으면 그 값을 써요
  NP.safeOf = doc => { const s = doc.safe || 0, o = doc.safeSides || {}, v = k => (o[k] >= 0 ? o[k] : s); return { t: v('t'), r: v('r'), b: v('b'), l: v('l') }; };
  // 제본 구멍과 추가 여유를 뺀 실제 배치 영역. master는 홀짝 양쪽 페이지에
  // 반복되므로 자동 반전이면 좌우 구멍 영역을 모두 확보합니다.
  // 섹션: “새 섹션 시작” 표시(page.sec)가 있는 쪽은 항상 앞면(홀수 번째 면)에서 시작해요.
  // 뒷면에 걸리면 인쇄·PDF에서 바로 앞에 빈 쪽을 자동으로 넣어요(노트 파일은 그대로).
  // slots: 실제로 찍히는 순서 (숫자 = 쪽 번호(0부터), { blank, prev } = 자동 빈 쪽)
  NP.printSlots = (doc, list) => {
    const ix = list || doc.pages.map((_, i) => i), slots = [];
    for (const i of ix) { const pg = doc.pages[i]; if (!list && pg && pg.sec && slots.length % 2 === 1) slots.push({ blank: true, prev: slots.length ? slots[slots.length - 1] : i }); slots.push(i); }
    return slots;
  };
  NP.physIdx = (doc, idx) => { let pos = 0; for (let i = 0; i < doc.pages.length; i++) { if (i > 0 && doc.pages[i].sec && pos % 2 === 1) pos++; if (i === idx) return pos; pos++; } return idx; };
  NP.holeSide = (doc, pageIndex = 0) => {
    const side = doc && doc.holes && doc.holes.side;
    return side === 'left' || side === 'right' ? side : (NP.physIdx(doc, pageIndex) % 2 === 0 ? 'left' : 'right');
  };
  NP.designArea = (doc, pageIndex = 0, master = false) => {
    const W = doc.page.w, H = doc.page.h, s = NP.safeOf(doc);
    let l = s.l, r = s.r, t = s.t, b = s.b;
    const hl = doc.holes || {};
    const active = !!hl.on && doc.kind !== 'bound';
    const strip = active ? Math.max(0, (+hl.edge || 0) + (+hl.dia || 0) / 2 + (+hl.clearance || 0)) : 0;
    const sides = master && active && (!hl.side || hl.side === 'auto') ? ['left', 'right'] : [NP.holeSide(doc, pageIndex)];
    if (active && strip > 0) {
      if (sides.includes('left')) l = Math.max(l, strip);
      if (sides.includes('right')) r = Math.max(r, strip);
    }
    const span = (Array.isArray(hl.gaps) ? hl.gaps : []).reduce((a, v) => a + (+v || 0), 0);
    const radius = (+hl.dia || 0) / 2 + (+hl.clearance || 0);
    const firstY = (H - span) / 2, lastY = firstY + span;
    const holesFitVertically = !active || (firstY - radius >= t && lastY + radius <= H - b);
    const holesFitHorizontally = !active || (+hl.edge || 0) >= (+hl.dia || 0) / 2;
    const area = { x: l, y: t, w: W - l - r, h: H - t - b, l, r, t, b, holeStrip: strip,
      holeSide: master && sides.length > 1 ? 'both' : sides[0],
      valid: W - l - r > 0.5 && H - t - b > 0.5 && holesFitVertically && holesFitHorizontally,
      reason: W - l - r <= 0.5 || H - t - b <= 0.5 ? '안전 여백과 구멍 여유를 뺀 영역이 없습니다.' : active && !holesFitHorizontally ? '구멍 중심까지 가장자리 거리가 구멍 반지름보다 작습니다.' : active && !holesFitVertically ? '구멍 간격과 위·아래 여유가 설정한 영역에 들어가지 않습니다.' : '' };
    return area;
  };
  // 개체의 회전을 반영한 바깥 경계. textH를 넘기면 실제 줄바꿈 높이를 사용합니다.
  NP.itemBounds = (it, textH) => {
    let x, y, w, h;
    if (it.type === 'line') { x = Math.min(it.x1, it.x2); y = Math.min(it.y1, it.y2); w = Math.abs(it.x2 - it.x1); h = Math.abs(it.y2 - it.y1); }
    else { x = +it.x || 0; y = +it.y || 0; w = +it.w || 0; h = it.type === 'text' ? (+textH || +it.pt * NP.MM_PT * 1.35) : (+it.h || 0); }
    if (!it.rot || it.type === 'line') return { x, y, w, h };
    const a = (it.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), cx = x + w / 2, cy = y + h / 2;
    const pts = [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([px,py]) => [cx+(px-cx)*c-(py-cy)*s, cy+(px-cx)*s+(py-cy)*c]);
    const xs = pts.map(p=>p[0]), ys = pts.map(p=>p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs)-Math.min(...xs), h: Math.max(...ys)-Math.min(...ys) };
  };
  NP.pageNumItem = (doc, idx, pg) => {
    const pn = doc.pageNum; pg = pg || doc.pages[idx];
    if (!pn || !pn.on || !pg) return null;
    const ov = pg.num || {}; if (ov.off) return null;
    const hh = ov.h || pn.h, vv = ov.v || pn.v, W = doc.page.w, H = doc.page.h, area = NP.designArea(doc, idx), mL = Math.max(area.x, 4), mR = Math.max(W - area.x - area.w, 4), mT = Math.max(area.y, 4), mB = Math.max(H - area.y - area.h, 4), bw = 24, lineH = pn.pt * NP.MM_PT * 1.35;
    const ph = NP.physIdx(doc, idx), rightPage = ph % 2 === 0; // 1쪽·3쪽… 은 펼친 책의 오른쪽 페이지 (자동 빈 쪽까지 센 실제 위치)
    let x, align;
    if (hh === 'center') { x = (W - bw) / 2; align = 'center'; } else if (rightPage) { x = W - mR - bw; align = 'right'; } else { x = mL; align = 'left'; }
    return { type: 'text', id: -1, x, y: vv === 'top' ? mT : H - mB - lineH, w: bw, text: String((pn.start || 1) + idx), pt: pn.pt, bold: false, align, font: pn.font || 'pretendard', color: pn.color || 'k100', lh: 0, rot: 0, lock: true, hide: false, gid: null };
  };

  /* ---------- 모눈 그리는 범위·시작 위치 ---------- */
  NP.gridPlan = (w, h, g, bleed) => {
    const s = g.size, I = g.inset || { l: 0, t: 0, r: 0, b: 0 }, r3 = v => Math.round(v * 1000) / 1000;
    const tx0 = I.l, tx1 = w - I.r, ty0 = I.t, ty1 = h - I.b;
    const ax0 = I.l > 0 ? tx0 : -bleed, ax1 = I.r > 0 ? tx1 : w + bleed, ay0 = I.t > 0 ? ty0 : -bleed, ay1 = I.b > 0 ? ty1 : h + bleed;
    let ox, oy;
    if (g.start === 'corner') { ox = tx0; oy = ty0; } else if (g.start === 'cornerR') { ox = tx1; oy = ty0; } else { ox = tx0 + ((tx1 - tx0) % s) / 2; oy = ty0 + ((ty1 - ty0) % s) / 2; }
    ox += g.dx || 0; oy += g.dy || 0;
    const xs = [], ys = [];
    for (let i = Math.ceil((ax0 - ox) / s - 1e-9); i <= Math.floor((ax1 - ox) / s + 1e-9); i++) xs.push(r3(ox + i * s));
    for (let i = Math.ceil((ay0 - oy) / s - 1e-9); i <= Math.floor((ay1 - oy) / s + 1e-9); i++) ys.push(r3(oy + i * s));
    return { xs, ys, ox, oy, ax0, ax1, ay0, ay1 };
  };
  /* ---------- 양식(밖에서 만든 노트 양식 그림) 배치 — 화면·집 인쇄·PDF가 같이 씀 ----------
     bg = { src, nw, nh, name, fit: contain(전체 맞춤)|cover(꽉 채우기)|stretch(가로·세로 각각), mg:{t,r,b,l}(여백 mm), dx, dy(이동 mm) }
     기본은 재단 크기(빼기 여백)에 맞추고, toBleed면 여백 0인 쪽을 도련 끝 기준으로 맞춰요. 넘친 부분은 여백 0인 쪽이면 도련까지 보여요. 결과는 잘라낸 값(cl…)이 붙은 사진 개체예요. */
  // 양식의 바인더 구멍 쪽 여백: 구멍 가이드가 켜진 노트(노출제본 제외)면, 쪽마다 구멍이 있는 쪽(앞면=왼쪽, 뒷면=오른쪽)에
  // 구멍 폭(가장자리 거리 + 구멍 반지름 + 추가 여유)만큼 양식 여백을 더해요. 양식에서 끌 수 있어요(holeOff).
  NP.formHoleExtra = (doc, bg, side) => {
    const hl = doc && doc.holes; if (!bg || bg.holeOff || !hl || !hl.on || doc.kind === 'bound') return null;
    const strip = Math.max(0, (+hl.edge || 0) + (+hl.dia || 0) / 2 + (+hl.clearance || 0)); if (!strip) return null;
    return side === 'right' ? { l: 0, r: strip } : { l: strip, r: 0 };
  };
  NP.bgFit = (bg, W, H, bleed, ex) => {
    const M = bg.mg || {}, t = +M.t || 0, r = (+M.r || 0) + (ex ? ex.r : 0), b = +M.b || 0, l = (+M.l || 0) + (ex ? ex.l : 0), ext = !!bg.toBleed; // 도련까지 채우기: 여백 0인 쪽은 도련 끝을 기준으로 맞춤
    const fx0 = l > 0 || !ext ? l : -bleed, fy0 = t > 0 || !ext ? t : -bleed, fx1 = r > 0 || !ext ? W - r : W + bleed, fy1 = b > 0 || !ext ? H - b : H + bleed;
    const fw = fx1 - fx0, fh = fy1 - fy0;
    if (fw <= 0 || fh <= 0) return null;
    let w, h;
    if (bg.fit === 'stretch') { w = fw; h = fh; } else { const k = (bg.fit === 'cover' ? Math.max : Math.min)(fw / bg.nw, fh / bg.nh); w = bg.nw * k; h = bg.nh * k; }
    const x = fx0 + (fw - w) / 2 + (+bg.dx || 0), y = fy0 + (fh - h) / 2 + (+bg.dy || 0);
    const clipBox = { x0: l > 0 ? l : -bleed, y0: t > 0 ? t : -bleed, x1: r > 0 ? W - r : W + bleed, y1: b > 0 ? H - b : H + bleed };
    return { x, y, w, h, clip: clipBox };
  };
  NP.bgItem = (bg, W, H, bleed, ex) => {
    if (!bg || !bg.src || !(bg.nw > 0 && bg.nh > 0)) return null;
    const f = NP.bgFit(bg, W, H, bleed, ex); if (!f) return null;
    const c = f.clip, vx0 = Math.max(f.x, c.x0), vy0 = Math.max(f.y, c.y0), vx1 = Math.min(f.x + f.w, c.x1), vy1 = Math.min(f.y + f.h, c.y1);
    if (vx1 - vx0 < 0.01 || vy1 - vy0 < 0.01) return null;
    return { type: 'image', id: -2, x: vx0, y: vy0, w: vx1 - vx0, h: vy1 - vy0, src: bg.src, nw: bg.nw, nh: bg.nh, name: bg.name || '양식',
      cl: (vx0 - f.x) / f.w, ct: (vy0 - f.y) / f.h, cr: (f.x + f.w - vx1) / f.w, cb: (f.y + f.h - vy1) / f.h,
      rot: 0, gray: !!bg.gray, hide: false, lock: true, gid: null, color: 'k100', ar: false };
  };
  /* ---------- 용지 크기를 바꿀 때 개체 옮기기·크기 바꾸기 ----------
     X' = X·ax + ox, Y' = Y·ay + oy. 가로·세로 배율이 다를 때 돌린 개체·비율 고정 개체·사진은 찌그러지지 않게
     가운데 자리만 옮기고 크기는 작은 쪽 배율로 바꿔요. 선 굵기는 그대로(인쇄 선명도), 글자 크기는 작은 쪽 배율. */
  NP.mapItem = (it, ax, ay, ox, oy) => {
    const r = v => Math.round(v * 100) / 100, k = Math.min(ax, ay), X = v => r(v * ax + ox), Y = v => r(v * ay + oy);
    const scalePt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v * k * 10) / 10));
    if (it.type === 'line') { it.x1 = X(it.x1); it.x2 = X(it.x2); it.y1 = Y(it.y1); it.y2 = Y(it.y2); return it; }
    const uni = Math.abs(ax - ay) > 1e-6 && (it.rot || it.ar || it.type === 'image');
    const fx = uni ? k : ax, fy = uni ? k : ay;
    const h0 = it.type === 'text' ? (it._h || 0) : it.h;
    if (uni) { const cx = it.x + it.w / 2, cy = it.y + h0 / 2; it.w = r(it.w * k); if (it.type !== 'text') it.h = r(it.h * k); it.x = r(X(cx) - it.w / 2); it.y = r(Y(cy) - (it.type === 'text' ? h0 * k : it.h) / 2); }
    else { it.x = X(it.x); it.y = Y(it.y); it.w = r(it.w * fx); if (it.type !== 'text' && it.type !== 'table') it.h = r(it.h * fy); }
    delete it._h;
    if (it.type === 'text') { it.pt = scalePt(it.pt, 2, 200); for (const sp of it.spans || []) if (sp.pt) sp.pt = scalePt(sp.pt, 2, 200); }
    if (it.type === 'shape' && it.r) it.r = r(it.r * Math.min(fx, fy));
    if (it.type === 'table') {
      it.cw = it.cw.map(v => Math.max(2, r(v * fx))); it.rh = it.rh.map(v => Math.max(2, r(v * fy)));
      it.w = r(it.cw.reduce((a, b) => a + b, 0)); it.h = r(it.rh.reduce((a, b) => a + b, 0));
      for (const c of Object.values(it.cells || {})) if (c.pt) c.pt = scalePt(c.pt, 2, 80);
    }
    return it;
  };
  NP.GUIDE_COLORS = [['#14b8d4', '하늘'], ['#2563eb', '파랑'], ['#16a34a', '초록'], ['#f59e0b', '주황'], ['#9333ea', '보라'], ['#e11d48', '분홍']];
})();
