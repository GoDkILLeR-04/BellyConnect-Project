// Detailed Shipment Tracking Page (5-stage journey + 11 milestones + route map)

import { icon } from "../icons.js";
import { renderRouteMiniMap } from "../india-map.js";
import { apiFetch, escapeHtml, formatDateTime, formatINR, showToast, statusBadge, store } from "../store.js";

const MACRO_STAGES = [
  { label: "SME Origin", sub: "Booked & Pickup", minIdx: 0 },
  { label: "Origin Hub", sub: "Verified & Batched", minIdx: 2 },
  { label: "Airline Belly", sub: "Loaded & In Transit", minIdx: 6 },
  { label: "Destination Hub", sub: "Arrived & Cleared", minIdx: 8 },
  { label: "Consignee", sub: "Out & Delivered", minIdx: 10 },
];

export function renderTracking(mount) {
  const data = store.data;
  const shipments = data.shipments || [];
  const statuses = data.statuses || [];
  const hubs = data.hubs || [];

  const shipment = shipments.find((s) => s.id === store.selectedShipmentId) || shipments[0];
  if (!shipment) {
    mount.innerHTML = `<div class="empty-state">No shipments available to track.</div>`;
    return;
  }

  const events = (data.tracking_events || []).filter((e) => e.shipment_id === shipment.id);
  const eventMap = Object.fromEntries(events.map((e) => [e.status, e]));
  const currentIdx = statuses.indexOf(shipment.status);
  const progressPct = Math.round((currentIdx / Math.max(1, statuses.length - 1)) * 100);

  const originHub = hubs.find((h) => h.code === shipment.origin_code);
  const destHub = hubs.find((h) => h.code === shipment.destination_code);

  mount.innerHTML = `
    <div class="breadcrumbs">
      <span>Visibility</span><span>/</span><span style="color:#0F172A;font-weight:600">Shipment Tracking</span>
    </div>

    <div class="page-header">
      <div>
        <h1 class="page-title">End-to-End Shipment Tracking</h1>
        <p class="page-subtitle">SME → Origin Hub → Airline → Destination Hub → Consignee (Simulated Tracking Events).</p>
      </div>
      <div class="header-actions">
        <select id="tr-select-shipment" class="select" style="min-width:280px;">
          ${shipments.map((s) => `
            <option value="${escapeHtml(s.id)}" ${s.id === shipment.id ? "selected" : ""}>
              ${escapeHtml(s.id)} · ${s.origin_code}→${s.destination_code} (${escapeHtml(s.status)})
            </option>
          `).join("")}
        </select>
        ${currentIdx < statuses.length - 1 ? `
          <button class="btn btn-indigo" id="tr-advance-btn">${icon("arrowRight", 15)} Advance to Next Milestone</button>
        ` : `<span class="badge badge-emerald">✓ Completed</span>`}
      </div>
    </div>

    <div class="sim-banner">
      <div class="sim-banner-left">
        <span class="badge badge-sky">SIMULATED TRACKING EVENTS</span>
        <span>Milestones are simulated for demo purposes. BellyConnect coordinates partner scans without claiming live airline API telemetry.</span>
      </div>
      <span class="tabular" style="font-weight:650">Journey Progress: ${progressPct}%</span>
    </div>

    <div class="card" style="margin-bottom:18px;">
      <div class="card-header">
        <div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span class="mono" style="font-size:18px;font-weight:750;color:#0B1F3B">${escapeHtml(shipment.id)}</span>
            ${statusBadge(shipment.status)}
            <span class="badge badge-slate">${escapeHtml(shipment.cargo_category)} · ${shipment.actual_weight_kg} kg</span>
          </div>
          <p class="card-subtitle" style="margin-top:4px;">
            ${escapeHtml(shipment.sme_name)} · ${escapeHtml(shipment.pickup_city)} (${shipment.origin_code}) → ${escapeHtml(shipment.destination_city)} (${shipment.destination_code})
          </p>
        </div>
        <div style="text-align:right">
          <div class="helper-text">Assigned Flight / Manifest</div>
          <div class="mono" style="font-weight:700;color:#4F46E5">${escapeHtml(shipment.flight_number || "Pending Match")} · ${escapeHtml(shipment.manifest_id || "No Manifest")}</div>
        </div>
      </div>

      <div class="card-body">
        <div class="macro-journey">
          ${MACRO_STAGES.map((m, idx) => {
            const nextMin = MACRO_STAGES[idx + 1]?.minIdx ?? 99;
            const isDone = currentIdx >= nextMin || (idx === MACRO_STAGES.length - 1 && currentIdx === 10);
            const isActive = !isDone && currentIdx >= m.minIdx;
            return `
              <div class="macro-node ${isDone ? "done" : (isActive ? "active" : "")}">
                <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#64748B">Stage ${idx + 1}</div>
                <div style="font-weight:700;font-size:13.5px;color:#0B1F3B;margin-top:2px">${escapeHtml(m.label)}</div>
                <div style="font-size:11.5px;color:#475569">${escapeHtml(m.sub)}</div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    </div>

    <div class="grid-asym">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">11-Milestone Operational Timeline</h3>
            <p class="card-subtitle">Timestamps, locations & simulated partner notes</p>
          </div>
        </div>
        <div class="card-body">
          <div class="timeline">
            ${statuses.map((st, idx) => {
              const ev = eventMap[st];
              const isCompleted = idx < currentIdx || (idx === currentIdx && currentIdx === statuses.length - 1);
              const isCurrent = idx === currentIdx && currentIdx < statuses.length - 1;
              return `
                <div class="timeline-item ${isCompleted ? "completed" : ""} ${isCurrent ? "current" : ""}">
                  <div class="timeline-marker">${isCompleted ? "✓" : idx + 1}</div>
                  <div>
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                      <strong style="font-size:13.5px;color:${idx <= currentIdx ? "#0F172A" : "#94A3B8"}">${escapeHtml(st)}</strong>
                      <span style="font-size:11.5px;color:#64748B">${ev ? formatDateTime(ev.timestamp) : "Pending"}</span>
                    </div>
                    ${ev ? `
                      <div style="font-size:12.5px;color:#334155;margin-top:2px">${escapeHtml(ev.location)}</div>
                      <div style="font-size:12px;color:#64748B;margin-top:2px">${escapeHtml(ev.note)}</div>
                    ` : `
                      <div style="font-size:12px;color:#94A3B8;margin-top:2px">Awaiting prior operational milestone</div>
                    `}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:18px;">
        ${renderRouteMiniMap({
          originHub,
          destHub,
          progressPct,
          flightNumber: shipment.flight_number || "Pending Match",
        })}

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Consignment Details</h3>
          </div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:9px;font-size:13px;">
            <div style="display:flex;justify-content:space-between;"><span style="color:#64748B">Pickup</span><span style="text-align:right;max-width:65%">${escapeHtml(shipment.pickup_address)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span style="color:#64748B">Delivery</span><span style="text-align:right;max-width:65%">${escapeHtml(shipment.delivery_address)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span style="color:#64748B">Packages / Dims</span><span>${shipment.packages} pcs (${shipment.length_cm}×${shipment.width_cm}×${shipment.height_cm} cm)</span></div>
            <div style="display:flex;justify-content:space-between;"><span style="color:#64748B">Actual / Chargeable</span><span>${shipment.actual_weight_kg} kg / ${shipment.chargeable_weight_kg} kg</span></div>
            <div style="display:flex;justify-content:space-between;"><span style="color:#64748B">Declared Value</span><span>${formatINR(shipment.declared_value_inr)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span style="color:#64748B">Indicative Freight</span><strong>${formatINR(shipment.total_cost_inr)}</strong></div>
          </div>
        </div>
      </div>
    </div>
  `;

  mount.querySelector("#tr-select-shipment")?.addEventListener("change", (e) => {
    store.selectedShipmentId = e.target.value;
    renderTracking(mount);
  });

  mount.querySelector("#tr-advance-btn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const res = await apiFetch(`/api/shipments/${encodeURIComponent(shipment.id)}/advance`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      showToast(`${shipment.id} moved to "${res.shipment.status}"`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}
