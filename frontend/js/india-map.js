// Stylized Interactive India Cargo Network Map (12 Industrial Hubs & Route Arcs)

import { escapeHtml } from "./store.js";

// Clean stylized India mainland outline in 0..100 x 0..100 viewBox space (scaled to 520x560)
const INDIA_OUTLINE_PATH = `
  M 34 6 L 41 4 L 46 8 L 49 12 L 45 16 L 50 20 L 54 24 L 62 27 L 70 28 L 77 26
  L 84 24 L 89 28 L 85 35 L 79 37 L 74 36 L 73 43 L 68 48 L 62 54 L 56 62 L 52 70
  L 48 79 L 44 88 L 41 93 L 37 89 L 34 80 L 30 71 L 26 60 L 24 51 L 18 47 L 15 41
  L 20 36 L 23 30 L 28 24 L 31 16 L 34 6 Z
`;

function toPx(xPct, yPct) {
  return { x: xPct * 5.2, y: yPct * 5.6 };
}

export function renderIndiaNetworkMap({ hubs, flights, selectedHubCode }) {
  const hubMap = Object.fromEntries(hubs.map((h) => [h.code, h]));

  // Draw flight corridor arcs
  const seenPairs = new Set();
  const routeLines = [];
  for (const f of flights) {
    const a = hubMap[f.origin_code];
    const b = hubMap[f.destination_code];
    if (!a || !b) continue;
    const key = [f.origin_code, f.destination_code].sort().join("-");
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);

    const p1 = toPx(a.map_x, a.map_y);
    const p2 = toPx(b.map_x, b.map_y);
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2 - 24;
    const isHighlighted = f.origin_code === selectedHubCode || f.destination_code === selectedHubCode;
    routeLines.push(`
      <path
        d="M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}"
        fill="none"
        stroke="${isHighlighted ? "#4F46E5" : "#94A3B8"}"
        stroke-width="${isHighlighted ? "2.2" : "1.15"}"
        stroke-opacity="${isHighlighted ? "0.9" : "0.42"}"
        stroke-dasharray="${isHighlighted ? "none" : "4 4"}"
      />
    `);
  }

  const markers = hubs.map((h) => {
    const { x, y } = toPx(h.map_x, h.map_y);
    const isSelected = h.code === selectedHubCode;
    const isTier2 = h.tier.includes("Tier-2");
    const fill = isSelected ? "#4F46E5" : (isTier2 ? "#0284C7" : "#0B1F3B");
    const leftSide = ["STV", "AMD", "BOM", "BLR", "CJB", "JAI"].includes(h.code);
    const labelOffsetX = leftSide ? -12 : 12;
    const anchor = leftSide ? "end" : "start";
    const labelOffsetY = h.code === "CJB" ? 10 : (h.code === "DEL" ? -4 : 4);

    return `
      <g class="hub-node" data-hub-code="${escapeHtml(h.code)}" role="button" tabindex="0" aria-label="${escapeHtml(h.city)} Cargo Hub">
        ${isSelected ? `<circle cx="${x}" cy="${y}" r="15" fill="rgba(79,70,229,0.16)" />` : ""}
        <circle class="hub-dot" cx="${x}" cy="${y}" r="${isSelected ? 7.5 : 6}" fill="${fill}" stroke="#FFFFFF" stroke-width="2" />
        <text x="${x + labelOffsetX}" y="${y + labelOffsetY}" text-anchor="${anchor}" font-size="11.5" font-weight="${isSelected ? "700" : "600"}" fill="${isSelected ? "#4F46E5" : "#0F172A"}">
          ${escapeHtml(h.city)} (${escapeHtml(h.code)})
        </text>
      </g>
    `;
  }).join("");

  return `
    <div class="india-map-wrap">
      <svg viewBox="0 0 520 560" width="100%" style="max-height:510px;display:block;margin:0 auto">
        <defs>
          <linearGradient id="indiaFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="100%" stop-color="#E2E8F0" stop-opacity="0.55"/>
          </linearGradient>
        </defs>
        <!-- Subtle coordinate grid -->
        <g stroke="#E2E8F0" stroke-width="0.7" opacity="0.65">
          <line x1="0" y1="140" x2="520" y2="140"/>
          <line x1="0" y1="280" x2="520" y2="280"/>
          <line x1="0" y1="420" x2="520" y2="420"/>
          <line x1="130" y1="0" x2="130" y2="560"/>
          <line x1="260" y1="0" x2="260" y2="560"/>
          <line x1="390" y1="0" x2="390" y2="560"/>
        </g>
        <g transform="scale(5.2, 5.6)">
          <path d="${INDIA_OUTLINE_PATH}" fill="url(#indiaFill)" stroke="#CBD5E1" stroke-width="0.4" stroke-linejoin="round" />
        </g>
        ${routeLines.join("")}
        ${markers}
      </svg>
      <div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:8px;font-size:11.5px;color:#475569;">
        <span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:9px;height:9px;border-radius:50%;background:#0284C7;display:inline-block"></span> Tier-2 SME Origin Hub</span>
        <span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:9px;height:9px;border-radius:50%;background:#0B1F3B;display:inline-block"></span> Metro / Relay Gateway</span>
        <span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:9px;height:9px;border-radius:50%;background:#4F46E5;display:inline-block"></span> Selected Hub</span>
      </div>
    </div>
  `;
}

export function renderRouteMiniMap({ originHub, destHub, progressPct = 50, flightNumber = "6E-214" }) {
  if (!originHub || !destHub) return "";
  const p1 = { x: originHub.map_x * 3.6, y: originHub.map_y * 2.4 };
  const p2 = { x: destHub.map_x * 3.6, y: destHub.map_y * 2.4 };
  const mx = (p1.x + p2.x) / 2 - 18;
  const my = Math.min(p1.y, p2.y) - 34;

  // Approximate point on quadratic bezier at t = progressPct/100
  const t = Math.max(0, Math.min(1, progressPct / 100));
  const px = (1 - t) * (1 - t) * p1.x + 2 * (1 - t) * t * mx + t * t * p2.x;
  const py = (1 - t) * (1 - t) * p1.y + 2 * (1 - t) * t * my + t * t * p2.y;

  return `
    <div style="background:linear-gradient(135deg,#061326 0%,#122B4E 100%);border-radius:12px;padding:16px;color:#FFFFFF;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
        <span style="color:#94A3B8;font-weight:600;">SIMULATED FLIGHT CORRIDOR</span>
        <span class="badge badge-sky" style="background:rgba(56,189,248,0.18);color:#7DD3FC;">${escapeHtml(flightNumber || "6E Belly Match Pending")}</span>
      </div>
      <svg viewBox="0 0 360 240" width="100%" style="display:block;max-height:210px">
        <g transform="scale(3.6, 2.4)">
          <path d="${INDIA_OUTLINE_PATH}" fill="rgba(255,255,255,0.06)" stroke="rgba(148,163,184,0.3)" stroke-width="0.45" />
        </g>
        <path d="M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}" fill="none" stroke="rgba(125,211,252,0.45)" stroke-width="2" stroke-dasharray="5 4"/>
        <circle cx="${p1.x}" cy="${p1.y}" r="6" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2"/>
        <text x="${p1.x + 10}" y="${p1.y + 4}" font-size="11" font-weight="700" fill="#FFFFFF">${escapeHtml(originHub.code)} · ${escapeHtml(originHub.city)}</text>
        <circle cx="${p2.x}" cy="${p2.y}" r="6" fill="#10B981" stroke="#FFFFFF" stroke-width="2"/>
        <text x="${p2.x + 10}" y="${p2.y + 4}" font-size="11" font-weight="700" fill="#FFFFFF">${escapeHtml(destHub.code)} · ${escapeHtml(destHub.city)}</text>
        <g transform="translate(${px}, ${py})">
          <circle r="9" fill="#4F46E5" stroke="#FFFFFF" stroke-width="2"/>
          <path d="M-4 1 L4 -2 L1 3 L-1 1 Z" fill="#FFFFFF"/>
        </g>
      </svg>
    </div>
  `;
}
