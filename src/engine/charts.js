import { esc, num } from './finance.js';

const activeAnimations = new Map();

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return hex;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function cancelAllChartAnimations() {
  for (const rafId of activeAnimations.values()) {
    cancelAnimationFrame(rafId);
  }
  activeAnimations.clear();
}

export function drawAllCharts(registry, animate = true) {
  cancelAllChartAnimations();
  for (const cfg of registry) {
    drawChart(cfg, animate && !prefersReducedMotion());
  }
}

export function drawChart(o, animate = true) {
  const canvas = document.getElementById(o.id);
  if (!canvas) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');

  const data = o.series.flatMap((s) => s.values.filter(Number.isFinite));
  if (!data.length) return;

  const lineColor = cssVar('--line') || 'rgba(148,163,184,0.18)';
  const mutedColor = cssVar('--muted') || '#64748b';
  const surfaceColor = cssVar('--surface-solid') || '#ffffff';
  const isDark = document.documentElement.dataset.theme === 'dark';

  const duration = animate ? (o.type === 'spark' ? 450 : 620) : 0;
  const startTime = performance.now();
  let hoverIdx = -1;

  function renderFrame(progress) {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (o.type === 'spark') {
      const vs = o.series[0].values;
      const min = Math.min(...vs);
      const max = Math.max(...vs);
      const span = max - min || 1;
      const color = o.series[0].color || '#14b8a6';
      const count = Math.max(2, Math.ceil(vs.length * progress));
      const pts = vs.slice(0, count).map((v, i) => ({
        x: 2 + ((w - 4) * i) / Math.max(1, vs.length - 1),
        y: h - 3 - ((h - 6) * (v - min)) / span,
      }));

      // Soft gradient area fill
      if (pts.length > 1) {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, hexToRgba(color, isDark ? 0.32 : 0.22));
        grad.addColorStop(1, hexToRgba(color, 0));
        ctx.beginPath();
        ctx.moveTo(pts[0].x, h);
        pts.forEach((p) => ctx.lineTo(p.x, p.y));
        ctx.lineTo(pts.at(-1).x, h);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = color;
        ctx.lineWidth = 1.9;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    const pad = { l: 46, r: 14, t: 14, b: 34 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    let min = Math.min(0, ...data);
    let max = Math.max(0, ...data);
    if (o.type === 'line' && data.every((v) => v > 0)) {
      min = Math.max(0, Math.min(...data) * 0.88);
      max = Math.max(...data) * 1.08;
    }
    if (max === min) max = min + 1;
    if (o.type === 'bar') {
      max = max > 0 ? max * 1.12 : 0;
      min = min < 0 ? min * 1.12 : 0;
    }

    const yOf = (v) => pad.t + ph - ((v - min) / (max - min)) * ph;
    const zero = yOf(0);

    // Gridlines & Y labels
    ctx.font = '10.5px Inter, system-ui, sans-serif';
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= 4; i++) {
      const v = min + ((max - min) * i) / 4;
      const yp = yOf(v);
      ctx.strokeStyle = lineColor;
      ctx.setLineDash(i === 0 ? [] : [3, 3]);
      ctx.beginPath();
      ctx.moveTo(pad.l, yp);
      ctx.lineTo(w - pad.r, yp);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = mutedColor;
      const formatted = Math.abs(v) >= 100 ? Math.round(v) : v.toFixed(max - min < 10 ? 1 : 0);
      ctx.fillText(formatted + (o.suffix || ''), pad.l - 8, yp);
    }

    const n = o.labels.length;
    const step = pw / Math.max(1, n);
    const labelEvery = Math.max(1, Math.ceil(n / (w < 420 ? 6 : 12)));

    // Hover highlight band
    if (hoverIdx >= 0 && hoverIdx < n) {
      const hx = pad.l + step * (hoverIdx + 0.5);
      ctx.fillStyle = isDark ? 'rgba(45, 212, 191, 0.08)' : 'rgba(13, 148, 136, 0.06)';
      ctx.fillRect(pad.l + step * hoverIdx, pad.t, step, ph);

      ctx.strokeStyle = isDark ? 'rgba(45, 212, 191, 0.4)' : 'rgba(13, 148, 136, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, pad.t);
      ctx.lineTo(hx, pad.t + ph);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // X-axis labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i < n; i++) {
      const cx = pad.l + step * (i + 0.5);
      if (i % labelEvery === 0 || i === n - 1) {
        ctx.fillStyle = i === hoverIdx ? (cssVar('--ink') || '#0f172a') : mutedColor;
        ctx.fillText(o.labels[i], cx, h - pad.b + 10, Math.max(18, step * labelEvery - 2));
      }
    }

    // Bars or Lines
    if (o.type === 'bar') {
      const barW = Math.min(18, (step * 0.72) / o.series.length);
      o.series.forEach((s, j) => {
        s.values.forEach((v, i) => {
          if (!Number.isFinite(v)) return;
          const animVal = v * progress;
          const x = pad.l + step * (i + 0.5) + (j - (o.series.length - 1) / 2) * barW - barW / 2;
          const yp = yOf(animVal);
          const topY = Math.min(yp, zero);
          const barH = Math.max(1.5, Math.abs(zero - yp));

          const grad = ctx.createLinearGradient(0, topY, 0, topY + barH);
          grad.addColorStop(0, s.color);
          grad.addColorStop(1, hexToRgba(s.color, isDark ? 0.65 : 0.78));

          ctx.fillStyle = i === hoverIdx ? s.color : grad;
          ctx.beginPath();
          const r = Math.min(4, barW / 2, barH / 2);
          if (ctx.roundRect) {
            ctx.roundRect(x, topY, Math.max(2, barW - 2), barH, [r, r, 1, 1]);
          } else {
            ctx.rect(x, topY, Math.max(2, barW - 2), barH);
          }
          ctx.fill();
        });
      });
    } else {
      o.series.forEach((s) => {
        const pts = [];
        s.values.forEach((v, i) => {
          if (!Number.isFinite(v)) return;
          pts.push({ i, x: pad.l + step * (i + 0.5), y: yOf(v) });
        });
        if (!pts.length) return;

        // Clip horizontally for smooth left-to-right reveal
        ctx.save();
        ctx.beginPath();
        ctx.rect(pad.l, 0, pw * progress + 6, h);
        ctx.clip();

        // Area gradient for single-series line charts
        if (o.series.length === 1 && pts.length > 1) {
          const areaGrad = ctx.createLinearGradient(0, pad.t, 0, pad.t + ph);
          areaGrad.addColorStop(0, hexToRgba(s.color, isDark ? 0.28 : 0.2));
          areaGrad.addColorStop(1, hexToRgba(s.color, 0));
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pad.t + ph);
          pts.forEach((p) => ctx.lineTo(p.x, p.y));
          ctx.lineTo(pts.at(-1).x, pad.t + ph);
          ctx.closePath();
          ctx.fillStyle = areaGrad;
          ctx.fill();
        }

        // Line stroke
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2.6;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        pts.forEach((p, idx) => (idx ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();

        // Data points
        pts.forEach((p) => {
          const isHovered = p.i === hoverIdx;
          if (isHovered || n <= 16) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, isHovered ? 5.2 : 3, 0, Math.PI * 2);
            ctx.fillStyle = isHovered ? surfaceColor : s.color;
            ctx.fill();
            if (isHovered) {
              ctx.lineWidth = 2.6;
              ctx.strokeStyle = s.color;
              ctx.stroke();
            }
          }
        });
        ctx.restore();
      });
    }

    ctx.restore();
  }

  if (duration === 0) {
    renderFrame(1);
  } else {
    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      renderFrame(easeOutCubic(t));
      if (t < 1) {
        activeAnimations.set(o.id, requestAnimationFrame(tick));
      } else {
        activeAnimations.delete(o.id);
      }
    };
    activeAnimations.set(o.id, requestAnimationFrame(tick));
  }

  if (o.type === 'spark') return;

  const tooltip = document.getElementById('tooltip');
  const padL = 46;
  const padR = 14;
  const pw = w - padL - padR;
  const n = o.labels.length;
  const step = pw / Math.max(1, n);

  canvas.onpointermove = (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < padL || x > w - padR) {
      if (hoverIdx !== -1) {
        hoverIdx = -1;
        renderFrame(1);
      }
      if (tooltip) tooltip.hidden = true;
      return;
    }

    const idx = Math.min(n - 1, Math.max(0, Math.floor((x - padL) / step)));
    if (idx !== hoverIdx) {
      hoverIdx = idx;
      renderFrame(1);
    }

    if (tooltip) {
      const rowsHtml = o.series
        .map((s) => {
          const val = s.values[idx];
          const formatted = Number.isFinite(val) ? num.format(val) + (o.suffix || '') : '—';
          return `<div class="tooltip-row"><span><i class="tooltip-swatch" style="background:${s.color}"></i>${esc(s.name)}</span><b>${esc(formatted)}</b></div>`;
        })
        .join('');
      tooltip.innerHTML = `<div style="font-weight:700;margin-bottom:4px;border-bottom:1px solid rgba(255,255,255,0.12);padding-bottom:4px">${esc(o.labels[idx])}</div>${rowsHtml}`;
      tooltip.hidden = false;
      const left = Math.min(e.clientX + 14, window.innerWidth - 260);
      const top = Math.max(10, e.clientY - 72);
      tooltip.style.left = left + 'px';
      tooltip.style.top = top + 'px';
    }
  };

  canvas.onpointerleave = () => {
    if (hoverIdx !== -1) {
      hoverIdx = -1;
      renderFrame(1);
    }
    if (tooltip) tooltip.hidden = true;
  };
}
