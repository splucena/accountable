// Small SVG chart helpers for the static mockups. The real app uses Recharts.
(function () {
  function niceMax(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return step * p;
  }

  // opts: values, labels, w, h, stroke, fill, fillOpacity, grid, axis, font, fmt, ticks, dots, smooth, lastLabel
  window.lineChart = function (o) {
    const w = o.w || 640, h = o.h || 240;
    const pad = { l: 52, r: 16, t: 16, b: 30, ...(o.pad || {}) };
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    const max = niceMax(Math.max(...o.values) * 1.08);
    const ticks = o.ticks || 4;
    const x = (i) => pad.l + (iw * i) / (o.values.length - 1);
    const y = (v) => pad.t + ih - (ih * v) / max;
    const pts = o.values.map((v, i) => [x(i), y(v)]);
    let d = "M" + pts[0].join(",");
    for (let i = 1; i < pts.length; i++) {
      if (o.smooth) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        const cx = (x0 + x1) / 2;
        d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
      } else d += " L" + pts[i].join(",");
    }
    const area = d + ` L${x(o.values.length - 1)},${pad.t + ih} L${pad.l},${pad.t + ih} Z`;
    const id = "g" + Math.random().toString(36).slice(2, 8);
    let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" font-family="${o.font || "JetBrains Mono"}" font-size="11">`;
    s += `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${o.fill || o.stroke}" stop-opacity="${o.fillOpacity ?? 0.18}"/><stop offset="1" stop-color="${o.fill || o.stroke}" stop-opacity="0"/></linearGradient></defs>`;
    for (let t = 0; t <= ticks; t++) {
      const v = (max * t) / ticks, yy = y(v);
      s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${yy}" y2="${yy}" stroke="${o.grid || "#E3EAEC"}" ${t === 0 ? "" : 'stroke-dasharray="2 4"'}/>`;
      s += `<text x="${pad.l - 10}" y="${yy + 4}" text-anchor="end" fill="${o.axis || "#6B8089"}">${(o.fmt || moneyShort)(v)}</text>`;
    }
    o.labels.forEach((l, i) => {
      s += `<text x="${x(i)}" y="${h - 8}" text-anchor="middle" fill="${o.axis || "#6B8089"}" font-family="Instrument Sans" font-size="12">${l}</text>`;
    });
    if (o.area !== false) s += `<path d="${area}" fill="url(#${id})"/>`;
    s += `<path d="${d}" fill="none" stroke="${o.stroke}" stroke-width="${o.width || 3}" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (o.dots) pts.forEach(([px, py], i) => {
      const last = i === pts.length - 1;
      s += `<circle cx="${px}" cy="${py}" r="${last ? 6 : 3.5}" fill="${last ? o.stroke : o.dotFill || "#fff"}" stroke="${o.stroke}" stroke-width="2"/>`;
    });
    if (o.lastLabel) {
      const [px, py] = pts[pts.length - 1];
      s += `<text x="${px - 10}" y="${py - 14}" text-anchor="end" fill="${o.lastLabelColor || o.stroke}" font-weight="600" font-size="12">${o.lastLabel}</text>`;
    }
    return s + "</svg>";
  };

  // opts: values, labels, w, h, color, last (color of the last bar), axis, grid, radius, showValues
  window.barChart = function (o) {
    const w = o.w || 640, h = o.h || 220;
    const pad = { l: 28, r: 8, t: 20, b: 30, ...(o.pad || {}) };
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    const max = Math.ceil((Math.max(...o.values) * 1.15) / 2) * 2;
    const n = o.values.length, slot = iw / n, bw = slot * (o.barRatio || 0.56);
    let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" font-family="JetBrains Mono" font-size="11">`;
    for (let t = 0; t <= 2; t++) {
      const v = (max * t) / 2, yy = pad.t + ih - (ih * v) / max;
      s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${yy}" y2="${yy}" stroke="${o.grid || "#E3EAEC"}" ${t === 0 ? "" : 'stroke-dasharray="2 4"'}/>`;
      s += `<text x="${pad.l - 8}" y="${yy + 4}" text-anchor="end" fill="${o.axis || "#6B8089"}">${v}</text>`;
    }
    o.values.forEach((v, i) => {
      const bh = (ih * v) / max, bx = pad.l + slot * i + (slot - bw) / 2, by = pad.t + ih - bh;
      const last = i === n - 1;
      const r = Math.min(o.radius ?? 6, bw / 2);
      s += `<path d="M${bx},${by + bh} V${by + r} Q${bx},${by} ${bx + r},${by} H${bx + bw - r} Q${bx + bw},${by} ${bx + bw},${by + r} V${by + bh} Z" fill="${last && o.last ? o.last : o.color}"/>`;
      if (o.showValues) s += `<text x="${bx + bw / 2}" y="${by - 6}" text-anchor="middle" fill="${o.valueColor || "#073B4C"}" font-weight="600">${v}</text>`;
      s += `<text x="${bx + bw / 2}" y="${h - 8}" text-anchor="middle" fill="${o.axis || "#6B8089"}" font-family="Instrument Sans" font-size="12">${o.labels[i]}</text>`;
    });
    return s + "</svg>";
  };

  window.initials = (name) => name.split(" ").map((p) => p[0]).slice(0, 2).join("");

  window.icon = function (name, size = 18, stroke = "currentColor") {
    const paths = {
      dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
      pipeline: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
      deals: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
      contacts: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1"/><path d="M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6"/>',
      orgs: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
      email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
      note: '<path d="M15 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8 13h8M8 17h5"/>',
      system: '<path d="M5 12h14M13 6l6 6-6 6"/>',
      check: '<path d="M20 6 9 17l-5-5"/>',
      calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
      alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
      more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
      up: '<path d="m18 15-6-6-6 6"/>',
      down: '<path d="m6 9 6 6 6-6"/>',
      filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
      grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    };
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
  };
})();
