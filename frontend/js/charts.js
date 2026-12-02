// Crisp SVG Data Visualizations (Recharts-inspired, zero external dependency)

import { escapeHtml } from "./store.js";

export function renderAreaLineChart(points, { height = 210, unit = "kg" } = {}) {
  if (!points.length) return `<div class="empty-state">No chart data available</div>`;
  const width = 560;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(...points.map((p) => p.value), 100);
  const yMax = Math.ceil(maxVal / 100) * 100;

  const coords = points.map((p, idx) => {
    const x = padL + (points.length === 1 ? innerW / 2 : (idx / (points.length - 1)) * innerW);
    const y = padT + innerH - (p.value / yMax) * innerH;
    return { ...p, x, y };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const y = padT + innerH * (1 - t);
    const val = Math.round(yMax * t);
    return `
      <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#E2E8F0" stroke-dasharray="3 3" />
      <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#64748B">${val}</text>
    `;
  }).join("");

  const xLabels = coords.map((c) => `
    <text x="${c.x}" y="${height - 8}" text-anchor="middle" font-size="10.5" fill="#64748B">${escapeHtml(c.label)}</text>
  `).join("");

  const dots = coords.map((c) => `
    <g>
      <circle cx="${c.x}" cy="${c.y}" r="4.2" fill="#4F46E5" stroke="#FFFFFF" stroke-width="2">
        <title>${escapeHtml(c.label)}: ${c.value.toLocaleString("en-IN")} ${unit}</title>
      </circle>
    </g>
  `).join("");

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" style="display:block;overflow:visible">
      <defs>
        <linearGradient id="areaIndigo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4F46E5" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="#0EA5E9" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      ${gridLines}
      <path d="${areaPath}" fill="url(#areaIndigo)" />
      <path d="${linePath}" fill="none" stroke="#4F46E5" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
      ${xLabels}
    </svg>
  `;
}

export function renderBarChart(items, { height = 210, barColor = "#0284C7", unit = "kg" } = {}) {
  if (!items.length) return `<div class="empty-state">No data matching current filter</div>`;
  const width = 520;
  const padL = 42;
  const padR = 12;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(...items.map((i) => i.value), 50);
  const yMax = Math.ceil(maxVal / 50) * 50;
  const slotW = innerW / items.length;
  const barW = Math.min(38, slotW * 0.56);

  const gridLines = [0, 0.5, 1].map((t) => {
    const y = padT + innerH * (1 - t);
    const val = Math.round(yMax * t);
    return `
      <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#E2E8F0" stroke-dasharray="3 3" />
      <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#64748B">${val}</text>
    `;
  }).join("");

  const bars = items.map((item, idx) => {
    const barH = Math.max(3, (item.value / yMax) * innerH);
    const x = padL + idx * slotW + (slotW - barW) / 2;
    const y = padT + innerH - barH;
    return `
      <g>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="5" fill="${item.color || barColor}">
          <title>${escapeHtml(item.label)}: ${item.value.toLocaleString("en-IN")} ${unit}</title>
        </rect>
        <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="600" fill="#334155">${Math.round(item.value)}</text>
        <text x="${(x + barW / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="10.5" fill="#475569">${escapeHtml(item.label)}</text>
      </g>
    `;
  }).join("");

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" style="display:block">
      ${gridLines}
      ${bars}
    </svg>
  `;
}

export function renderDonutChart(segments, totalLabel = "Total") {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  if (total === 0) return `<div class="empty-state">No shipments in range</div>`;

  const size = 176;
  const cx = size / 2;
  const cy = size / 2;
  const r = 62;
  const circ = 2 * Math.PI * r;

  let offset = 0;
  const rings = segments.map((seg) => {
    const len = (seg.value / total) * circ;
    const dashArray = `${len.toFixed(2)} ${(circ - len).toFixed(2)}`;
    const strokeOffset = (-offset).toFixed(2);
    offset += len;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${seg.color}" stroke-width="20" stroke-dasharray="${dashArray}" stroke-dashoffset="${strokeOffset}"><title>${escapeHtml(seg.label)}: ${seg.value}</title></circle>`;
  }).join("");

  const legend = segments.map((seg) => `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;padding:4px 0;">
      <span style="display:flex;align-items:center;gap:8px;color:#334155">
        <span style="width:10px;height:10px;border-radius:3px;background:${seg.color};display:inline-block"></span>
        ${escapeHtml(seg.label)}
      </span>
      <span class="tabular" style="font-weight:650;color:#0F172A">${seg.value} <span style="color:#64748B;font-weight:500">(${Math.round((seg.value / total) * 100)}%)</span></span>
    </div>
  `).join("");

  return `
    <div style="display:flex;align-items:center;gap:22px;flex-wrap:wrap;">
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex-shrink:0;transform:rotate(-90deg)">
        ${rings}
        <g style="transform:rotate(90deg);transform-origin:${cx}px ${cy}px">
          <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="22" font-weight="750" fill="#0B1F3B">${total}</text>
          <text x="${cx}" y="${cy + 15}" text-anchor="middle" font-size="11" fill="#64748B">${escapeHtml(totalLabel)}</text>
        </g>
      </svg>
      <div style="flex:1;min-width:170px">${legend}</div>
    </div>
  `;
}

export function renderUnitEconomicsWaterfall({ revenuePerKg, airlineCostPerKg, hubHandlingPerKg = 0, lastMilePerKg = 0 }) {
  const rev = Number(revenuePerKg || 45);
  const air = Number(airlineCostPerKg || 30);
  const gross = Math.max(0, rev - air);
  const grossPct = rev > 0 ? ((gross / rev) * 100).toFixed(1) : "0.0";
  const ops = Number(hubHandlingPerKg || 0) + Number(lastMilePerKg || 0);
  const netContrib = rev - air - ops;

  const width = 560;
  const height = 220;
  const padL = 46;
  const padB = 34;
  const padT = 22;
  const innerH = height - padT - padB;
  const yMax = Math.max(50, Math.ceil((rev * 1.15) / 10) * 10);

  const scaleY = (v) => padT + innerH - (v / yMax) * innerH;
  const barW = 74;

  const bars = [
    { label: "Revenue / kg", val: rev, top: rev, bottom: 0, color: "#0B1F3B", text: `₹${rev.toFixed(0)}` },
    { label: "Airline Belly Cost", val: -air, top: rev, bottom: rev - air, color: "#E11D48", text: `-₹${air.toFixed(0)}` },
    { label: "Gross Margin", val: gross, top: gross, bottom: 0, color: "#059669", text: `₹${gross.toFixed(0)} (${grossPct}%)` },
    { label: "Hub + Last-Mile", val: -ops, top: gross, bottom: Math.max(0, netContrib), color: "#D97706", text: `-₹${ops.toFixed(0)}` },
    { label: "Net Contribution", val: netContrib, top: Math.max(0, netContrib), bottom: 0, color: "#4F46E5", text: `₹${netContrib.toFixed(0)}` },
  ];

  const colW = (width - padL - 20) / bars.length;

  const svgBars = bars.map((b, i) => {
    const x = padL + i * colW + (colW - barW) / 2;
    const yTop = scaleY(b.top);
    const yBot = scaleY(b.bottom);
    const h = Math.max(4, yBot - yTop);
    return `
      <g>
        <rect x="${x.toFixed(1)}" y="${yTop.toFixed(1)}" width="${barW}" height="${h.toFixed(1)}" rx="6" fill="${b.color}" />
        <text x="${(x + barW / 2).toFixed(1)}" y="${(yTop - 6).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#0F172A">${b.text}</text>
        <text x="${(x + barW / 2).toFixed(1)}" y="${height - 10}" text-anchor="middle" font-size="10.5" fill="#475569">${escapeHtml(b.label)}</text>
      </g>
    `;
  }).join("");

  const grid = [0, 0.5, 1].map((t) => {
    const y = padT + innerH * (1 - t);
    return `
      <line x1="${padL}" y1="${y}" x2="${width - 12}" y2="${y}" stroke="#E2E8F0" stroke-dasharray="3 3" />
      <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#64748B">₹${Math.round(yMax * t)}</text>
    `;
  }).join("");

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" style="display:block">
      ${grid}
      ${svgBars}
    </svg>
  `;
}
