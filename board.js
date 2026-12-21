/* 오늘의 지하철 · the boarding screen
   Line 2's loop drawn as a stadium, the way Seoul's own line maps draw it. Each station sits where the
   real inner-circle running time puts it, starting at 영등포구청 on the west and running clockwise;
   the Han crosses under the two bridges, 당산철교 and 잠실철교. */
/* Transfer chips, shared by the drawn maps: one small round sign per other line at a station, stacked
   away from the station on the side its name is not on. */
const routeChips = (() => {
  const LINE_COLOURS = {
    1: '#0052A4', 2: '#00A84D', 3: '#EF7C1C', 4: '#00A5DE', 5: '#996CAC', 6: '#CD7C2F', 7: '#747F00', 8: '#E6186C', 9: '#BDB092',
    경의: '#77C4A3', 우이: '#B0CE18', 의정: '#FDA600', 인천2: '#ED8B00', 인천1: '#7CA8D5', 경춘: '#0C8E72', 공항: '#0090D2', 수인: '#FABE00', 신분: '#D4003B', 경강: '#003DA5', 서해: '#81A914',
    에버: '#56AD2D', 신림: '#6789CA', GTX: '#9A6292',
  };
  const DARK_TEXT = ['수인', '경의', '9', '우이', '의정'];
  const NS = 'http://www.w3.org/2000/svg';
  return function draw(svg, x, y, ux, uy, lines) {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'rm__chips');
    lines.forEach((name, k) => {
      const cx = x + ux * k * 17, cy = y + uy * k * 17;
      const w = name.length > 1 ? 8 + name.length * 8.5 : 16;
      const r = document.createElementNS(NS, 'rect');
      Object.entries({ x: cx - w / 2, y: cy - 8, width: w, height: 16, rx: 8, fill: LINE_COLOURS[name] || '#888' }).forEach(([a, v]) => r.setAttribute(a, v));
      const t = document.createElementNS(NS, 'text');
      Object.entries({ x: cx, y: cy + 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: DARK_TEXT.includes(name) ? 'rm__chip rm__chip--dark' : 'rm__chip' }).forEach(([a, v]) => t.setAttribute(a, v));
      t.textContent = name;
      g.append(r, t);
    });
    svg.append(g);
  };
})();

(() => {
  const LINE = window.MADANG_LINES && window.MADANG_LINES.line2;
  const svg = document.querySelector('#route-map');
  if (!svg || !LINE) return;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs, parent = svg) => {
    const n = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    parent.append(n);
    return n;
  };

  // the stadium: two straights joined by half circles
  const L = 230, R = 770, CY = 220, RAD = 150;
  const STRAIGHT = R - L, ARC = Math.PI * RAD, PERIM = 2 * STRAIGHT + 2 * ARC;
  const arcPt = (cx, a) => ({ x: cx + RAD * Math.cos(a), y: CY + RAD * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) });
  // a walk round the loop from the west point, clockwise (screen y points down):
  // the west arc's upper half, the top straight, the east arc, the bottom straight, the west arc's lower half
  const parts = [
    { len: ARC / 2, pt: (u) => arcPt(L, Math.PI + u * (Math.PI / 2)) },
    { len: STRAIGHT, pt: (u) => ({ x: L + u * STRAIGHT, y: CY - RAD, nx: 0, ny: -1 }) },
    { len: ARC, pt: (u) => arcPt(R, -Math.PI / 2 + u * Math.PI) },
    { len: STRAIGHT, pt: (u) => ({ x: R - u * STRAIGHT, y: CY + RAD, nx: 0, ny: 1 }) },
    { len: ARC / 2, pt: (u) => arcPt(L, Math.PI / 2 + u * (Math.PI / 2)) },
  ];
  function point(s) {
    s = ((s % PERIM) + PERIM) % PERIM;
    for (const p of parts) { if (s <= p.len) return p.pt(s / p.len); s -= p.len; }
    return parts[0].pt(0);
  }

  // where each station falls: cumulative running time, scaled to the loop
  const N = LINE.stations.length;
  const gaps = LINE.stations.map((_, i) => LINE.run[LINE.stations[(i + 1) % N]]);
  const total = gaps.reduce((a, b) => a + b, 0);
  let acc = 0;
  const pos = LINE.stations.map((_, i) => { const s = (acc / total) * PERIM; acc += gaps[i]; return s; });
  const posOf = (name) => pos[LINE.stations.indexOf(name)];
  const between = (a, b) => { const sa = posOf(a); let sb = posOf(b); if (sb < sa) sb += PERIM; return point((sa + sb) / 2); };

  // the Han: in from the west between 당산 and 합정, out to the east between 강변 and 잠실나루
  const w = between('당산', '합정'), e = between('강변', '잠실나루');
  el('path', { class: 'rm__river', d: `M -20 ${w.y + 36} C 120 ${w.y + 30}, ${w.x - 40} ${w.y}, ${w.x} ${w.y} S 420 ${CY + 14}, 520 ${CY + 20} S ${e.x - 40} ${e.y}, ${e.x} ${e.y} S 980 ${e.y + 30}, 1020 ${e.y + 36}` });
  el('text', { class: 'rm__river-name', x: 500, y: CY + 54, 'text-anchor': 'middle' }).textContent = '한강';

  // the line itself
  el('path', { class: 'rm__line', d: `M ${L} ${CY - RAD} H ${R} A ${RAD} ${RAD} 0 0 1 ${R} ${CY + RAD} H ${L} A ${RAD} ${RAD} 0 0 1 ${L} ${CY - RAD} Z` });

  // the two bridges, named inside the loop where the line meets the river
  [[w, '당산철교', 1], [e, '잠실철교', -1]].forEach(([p, name, side]) => {
    el('text', { class: 'rm__bridge', x: p.x + side * 20, y: p.y + 4, 'text-anchor': side > 0 ? 'start' : 'end' }).textContent = name;
  });

  // stations: a dot each; names for the ones people steer by, set outside the loop
  // the ones people steer by, and every transfer, are set bold; the rest are named too, quieter
  const NAMED = ['당산', '합정', '홍대입구', '신촌', '시청', '동대문역사문화공원', '왕십리', '건대입구', '잠실', '삼성', '강남', '사당', '서울대입구', '신림', '구로디지털단지', '신도림', ...Object.keys(LINE.transfers || {})];
  // on a phone the map is a third its size: only these keep their names, set larger
  const KEY = ['당산', '홍대입구', '시청', '왕십리', '잠실', '강남', '사당', '신도림'];
  LINE.stations.forEach((name, i) => {
    const p = point(pos[i]);
    const named = NAMED.includes(name);
    el('circle', { class: named ? 'rm__stop rm__stop--named' : 'rm__stop', cx: p.x, cy: p.y, r: named ? 6 : 4 });
    const tr = LINE.transfers && LINE.transfers[name];
    if (tr) routeChips(svg, p.x - p.nx * 20, p.y - p.ny * 20, -p.nx, -p.ny, tr);
    const cls = ['rm__name', named ? '' : 'rm__name--minor', KEY.includes(name) ? 'rm__name--key' : ''].join(' ').trim();
    // the straights are dense, so their names lean at 55 degrees, as on 수인분당선; the bends keep them level
    if (p.ny < -0.95) {
      el('text', { class: cls, x: p.x - 2, y: p.y - 14, transform: `rotate(-55 ${p.x - 2} ${p.y - 14})` }).textContent = name;
      return;
    }
    if (p.ny > 0.95) {
      el('text', { class: cls, x: p.x + 2, y: p.y + 14, 'text-anchor': 'end', 'dominant-baseline': 'hanging', transform: `rotate(-55 ${p.x + 2} ${p.y + 14})` }).textContent = name;
      return;
    }
    const lx = p.x + p.nx * 18, ly = p.y + p.ny * 18;
    const anchor = Math.abs(p.nx) < 0.35 ? 'middle' : p.nx > 0 ? 'start' : 'end';
    // baselines by side, so the names clear the line at any font size: below hangs, sides centre
    const base = p.ny < -0.35 ? 'alphabetic' : p.ny > 0.35 ? 'hanging' : 'central';
    el('text', { class: cls, x: lx, y: ly, 'text-anchor': anchor, 'dominant-baseline': base }).textContent = name;
  });
})();

/* 1호선 drawn as a folded line: the trunk runs along the top from 연천 to 청량리, turns back under itself
   through the city to 구로, and there forks round two left-hand bends, the near one to 인천 and the
   far one to 신창. The spurs to 광명 and 서동탄 stand up from their rows. Each row is spaced evenly. */
(() => {
  const LINE = window.MADANG_LINES && window.MADANG_LINES.line1;
  const svg = document.querySelector('#route-map-1');
  if (!svg || !LINE || !LINE.trunk) return;
  svg.classList.add('rm--1');
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs) => {
    const n = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    svg.append(n);
    return n;
  };
  const L = 200, R = 940, A = 60, B = 230, C = 360, D = 520;
  const T = LINE.trunk, split = T.indexOf('청량리');
  const row = (names, y, x0, x1, side) => names.map((name, i) => ({ name, x: x0 + (names.length > 1 ? (i / (names.length - 1)) * (x1 - x0) : 0), y, side }));
  const stops = [
    ...row(T.slice(0, split + 1), A, 40, R, 'top'),
    ...row(T.slice(split + 1), B, R, L, 'top'),
    ...row(LINE.gyeongin, C, L, R, 'bottom'),
    ...row(LINE.gyeongbu, D, L, R, 'bottom'),
  ];
  const at = (name) => stops.find((s) => s.name === name);
  const guro = at('구로');
  const rB = (B - A) / 2, rC = (C - B) / 2, rD = (D - B) / 2;
  el('path', { class: 'rm__line', d: `M 40 ${A} H ${R} A ${rB} ${rB} 0 0 1 ${R} ${B} H ${L}` });
  el('path', { class: 'rm__line', d: `M ${guro.x} ${B} A ${rC} ${rC} 0 0 0 ${L} ${C} H ${R}` });
  el('path', { class: 'rm__line', d: `M ${guro.x} ${B} A ${rD} ${rD} 0 0 0 ${L} ${D} H ${R}` });
  (LINE.spurs || []).forEach(({ from, to }) => {
    const f = at(from);
    el('path', { class: 'rm__line', d: `M ${f.x} ${f.y} V ${f.y - 48}` });
    stops.push({ name: to, x: f.x, y: f.y - 48, side: 'spur' });
  });

  const NAMED = ['연천', '소요산', '동두천', '의정부', '도봉산', '창동', '광운대', '청량리', '동대문', '종로3가', '시청', '서울역', '용산', '노량진', '영등포', '신도림', '구로', '온수', '부천', '부평', '주안', '동인천', '인천', '가산디지털단지', '금정', '안양', '수원', '병점', '오산', '평택', '천안', '온양온천', '신창', '광명', '서동탄', ...Object.keys(LINE.transfers || {})];
  // on a phone only these keep their names, set larger
  const KEY = ['의정부', '청량리', '서울역', '구로', '부평', '인천', '수원', '천안', '신창'];
  const ENDS = ['연천', '인천', '신창', '광명', '서동탄'];
  stops.forEach(({ name, x, y, side }) => {
    const named = NAMED.includes(name);
    el('circle', { class: named ? 'rm__stop rm__stop--named' : 'rm__stop', cx: x, cy: y, r: ENDS.includes(name) ? 8 : named ? 6 : 4 });
    const tr = LINE.transfers && LINE.transfers[name];
    // chips go on the side away from the name: below the top rows, above the bottom rows
    if (tr) { const u = side === 'top' ? 1 : -1; routeChips(svg, x, y + u * 22, 0, u, tr); }
    const cls = ['rm__name', named ? '' : 'rm__name--minor', KEY.includes(name) ? 'rm__name--key' : ''].join(' ').trim();
    if (side === 'top') {
      el('text', { class: cls, x: x - 2, y: y - 14, transform: `rotate(-55 ${x - 2} ${y - 14})` }).textContent = name;
    } else if (side === 'bottom') {
      el('text', { class: cls, x: x + 2, y: y + 14, 'text-anchor': 'end', 'dominant-baseline': 'hanging', transform: `rotate(-55 ${x + 2} ${y + 14})` }).textContent = name;
    } else {
      el('text', { class: cls, x: x + 14, y, 'dominant-baseline': 'central' }).textContent = name;
    }
  });
})();

/* 수인분당선 drawn as a U on its side: the top row runs south out of Seoul from 청량리 to 수원, the bend
   turns west through the fields to 한대앞, and the bottom row runs on by the sea to 인천.
   There is no published running-time table to space it by, so each stretch is spaced evenly. */
(() => {
  const LINE = window.MADANG_LINES && window.MADANG_LINES.suinbundang;
  const svg = document.querySelector('#route-map-sb');
  if (!svg || !LINE || !LINE.stations) return;
  svg.classList.add('rm--sb');
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs) => {
    const n = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    svg.append(n);
    return n;
  };
  const W = 40, E = 860, TOP = 120, BOT = 360, CY = (TOP + BOT) / 2, RAD = (BOT - TOP) / 2;
  const S = LINE.stations, at = (n) => S.indexOf(n);
  const bend0 = at('수원'), bend1 = at('한대앞'), last = S.length - 1;
  function point(i) {
    if (i <= bend0) return { x: W + (i / bend0) * (E - W), y: TOP, side: 'top' };
    if (i <= bend1) {
      const a = -Math.PI / 2 + ((i - bend0) / (bend1 - bend0)) * Math.PI;
      return { x: E + RAD * Math.cos(a), y: CY + RAD * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a), side: 'bend' };
    }
    return { x: E - ((i - bend1) / (last - bend1)) * (E - W), y: BOT, side: 'bottom' };
  }

  el('path', { class: 'rm__line', d: `M ${W} ${TOP} H ${E} A ${RAD} ${RAD} 0 0 1 ${E} ${BOT} H ${W}` });

  const EXPRESS = new Set(LINE.express || []);
  const NAMED = ['청량리', '왕십리', '선릉', '수서', '모란', '서현', '정자', '죽전', '기흥', '수원', '한대앞', '안산', '오이도', '인천논현', '송도', '인천'];
  // on a phone only these keep their names, set larger
  const KEY = ['왕십리', '선릉', '수서', '정자', '수원', '오이도', '인천'];
  S.forEach((name, i) => {
    const p = point(i);
    const named = NAMED.includes(name), end = i === 0 || i === last;
    const r = end ? 8 : named ? 6 : 4;
    // an express stop wears a red ring
    if (EXPRESS.has(name)) el('circle', { class: 'rm__express', cx: p.x, cy: p.y, r: r + 3.5 });
    el('circle', { class: named ? 'rm__stop rm__stop--named' : 'rm__stop', cx: p.x, cy: p.y, r });
    // transfers sit inside the U, across the line from the name
    const tr = LINE.transfers && LINE.transfers[name];
    if (tr) {
      const [ux, uy] = p.side === 'top' ? [0, 1] : p.side === 'bottom' ? [0, -1] : [-p.nx, -p.ny];
      routeChips(svg, p.x + ux * 22, p.y + uy * 22, ux, uy, tr);
    }
    const cls = ['rm__name', named ? '' : 'rm__name--minor', KEY.includes(name) ? 'rm__name--key' : ''].join(' ').trim();
    // the rows are dense, so their names lean at 55 degrees: up and away above, down and away below
    if (p.side === 'top') {
      el('text', { class: cls, x: p.x - 2, y: p.y - 14, transform: `rotate(-55 ${p.x - 2} ${p.y - 14})` }).textContent = name;
    } else if (p.side === 'bottom') {
      el('text', { class: cls, x: p.x + 2, y: p.y + 14, 'text-anchor': 'end', 'dominant-baseline': 'hanging', transform: `rotate(-55 ${p.x + 2} ${p.y + 14})` }).textContent = name;
    } else {
      el('text', { class: cls, x: p.x + p.nx * 16, y: p.y + p.ny * 16, 'dominant-baseline': 'central' }).textContent = name;
    }
  });
})();

/* The first screen follows the line picked: the round sign (its number and colour), the title, and the
   photograph and the map when that line has them. Every line can be picked to look at; only lines with
   open: true in lines.js can be boarded, so the button waits on the others. */
(() => {
  const LINES = window.MADANG_LINES;
  const form = document.querySelector('#ticket');
  if (!LINES || !form) return;
  const $ = (s) => document.querySelector(s);
  const hero = $('.hero'), badge = $('#line-badge'), title = $('#line-title');
  const photo = $('#line-photo'), credit = $('#line-credit'), go = $('.ticket__go');
  const mapTitle = $('#map-title'), photoSoon = $('#photo-soon');
  const mapTitle2 = mapTitle.textContent;
  function show(key) {
    const line = LINES[key];
    if (!line) return;
    hero.dataset.tone = line.tone;
    badge.textContent = line.badge;
    badge.toggleAttribute('data-long', line.badge.length > 2);
    title.textContent = line.name;
    document.title = `오늘의 지하철: ${line.name}`;
    go.disabled = !line.open;
    go.textContent = line.open ? '지하철 타기' : `${line.name}은 준비 중이에요`;
    // each line has its own drawing; only the picked one shows
    const svgs = document.querySelectorAll('.map__figure svg[data-line]');
    svgs.forEach((s) => s.toggleAttribute('hidden', s.dataset.line !== key));
    const mine = [...svgs].find((s) => s.dataset.line === key);
    $('#legend-express').hidden = !line.express;
    mapTitle.textContent = key === 'line2' ? mapTitle2 : mine ? mine.dataset.title : line.name;
    const p = line.photo;
    photo.hidden = !p; photoSoon.hidden = !!p; credit.hidden = !p;
    $('#photo-soon-line').textContent = line.name;
    if (!p) return;
    photo.src = `${p.base}-1280.jpg`;
    photo.srcset = [960, 1280, 1920, 2560].map((w) => `${p.base}-${w}.jpg ${w}w`).join(', ');
    photo.alt = p.alt;
    photo.style.objectPosition = p.position || '';
    credit.replaceChildren('사진: ', Object.assign(document.createElement('a'), { href: p.credit.href, textContent: p.credit.by }), `, ${p.credit.license}, 위키미디어 공용`);
  }
  form.addEventListener('change', (e) => { if (e.target.name === 'line') show(e.target.value); });
  show(form.line.value);
})();
