// Cargo Hubs — Interactive India Air-Cargo Network Map & Hub Inspector

import { icon } from "../icons.js";
import { renderIndiaNetworkMap } from "../india-map.js";
import { escapeHtml, navigate, statusBadge, store } from "../store.js";

export function renderHubs(mount) {
  const data = store.data;
  const hubs = data.hubs || [];
  const shipments = data.shipments || [];
  const flights = data.flights || [];

  const selectedHub = hubs.find((h) => h.code === store.selectedHubCode) || hubs[0];
  const outgoing = shipments.filter((s) => s.origin_code === selectedHub.code);
  const incoming = shipments.filter((s) => s.destination_code === selectedHub.code);
  const totalVolume = [...outgoing, ...incoming].reduce((acc, s) => acc + Number(s.actual_weight_kg || 0), 0);

  mount.innerHTML = `
    <div class="breadcrumbs">
      <span>Network & Capacity</span><span>/</span><span style="color:#0F172A;font-weight:600">Cargo Hubs</span>
    </div>

    <div class="page-header">
      <div>
        <h1 class="page-title">India Cargo Hub Network</h1>
        <p class="page-subtitle">12 industrial Tier-2/3 consolidation hubs & metro airport gateways connected via passenger belly capacity.</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-indigo" id="hb-open-ops">${icon("consolidation", 15)} Open ${escapeHtml(selectedHub.code)} Hub Workbench</button>
      </div>
    </div>

    <div class="grid-asym">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Interactive India Network Map</h3>
            <p class="card-subtitle">Click any city marker to inspect hub throughput & connected corridors</p>
          </div>
          <span class="badge badge-indigo">12 Active Hubs</span>
        </div>
        <div class="card-body">
          ${renderIndiaNetworkMap({ hubs, flights, selectedHubCode: selectedHub.code })}
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px;">
        <div class="card">
          <div class="card-header">
            <div>
              <span class="badge ${selectedHub.tier.includes("Tier-2") ? "badge-sky" : "badge-navy"}">${escapeHtml(selectedHub.tier)}</span>
              <h3 class="card-title" style="margin-top:6px">${escapeHtml(selectedHub.hub_name)}</h3>
              <p class="card-subtitle">${escapeHtml(selectedHub.city)}, ${escapeHtml(selectedHub.state)} (${escapeHtml(selectedHub.code)})</p>
            </div>
            <span class="badge ${selectedHub.operational_status === "Operational" ? "badge-emerald" : "badge-amber"}">${escapeHtml(selectedHub.operational_status)}</span>
          </div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:14px;">
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
              <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:10px;">
                <div class="helper-text">Incoming</div>
                <div style="font-size:19px;font-weight:750;color:#0B1F3B" class="tabular">${incoming.length}</div>
              </div>
              <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:10px;">
                <div class="helper-text">Outgoing</div>
                <div style="font-size:19px;font-weight:750;color:#4F46E5" class="tabular">${outgoing.length}</div>
              </div>
              <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:10px;">
                <div class="helper-text">Volume</div>
                <div style="font-size:19px;font-weight:750;color:#0284C7" class="tabular">${Math.round(totalVolume)} kg</div>
              </div>
            </div>

            <div>
              <div class="helper-text">Facility Address</div>
              <div style="font-size:13px;font-weight:500">${escapeHtml(selectedHub.address)}</div>
            </div>

            <div>
              <div class="helper-text" style="margin-bottom:6px">Connected Air-Cargo Destinations</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${(selectedHub.connected_destinations || []).map((code) => {
                  const dest = hubs.find((h) => h.code === code);
                  return `<span class="badge badge-indigo">${escapeHtml(code)} · ${escapeHtml(dest?.city || code)}</span>`;
                }).join("")}
              </div>
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" id="hb-filter-shipments">View ${escapeHtml(selectedHub.code)} Shipments</button>
              <button class="btn btn-outline btn-sm" id="hb-book-from">Book from ${escapeHtml(selectedHub.city)}</button>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Recent Outbound / Inbound at ${escapeHtml(selectedHub.code)}</h3>
          </div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:8px;">
            ${[...outgoing, ...incoming].slice(0, 4).map((s) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid #E2E8F0;border-radius:8px;">
                <div>
                  <span class="mono" style="font-weight:700;color:#4F46E5">${escapeHtml(s.id)}</span>
                  <div style="font-size:12px;color:#475569">${escapeHtml(s.origin_code)} → ${escapeHtml(s.destination_code)} · ${s.actual_weight_kg} kg</div>
                </div>
                ${statusBadge(s.status)}
              </div>
            `).join("") || `<div class="helper-text">No active shipments at this hub.</div>`}
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">All 12 Network Hubs Directory</h3>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>City</th>
              <th>Hub Name</th>
              <th>Role Tier</th>
              <th>Daily Cap.</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${hubs.map((h) => `
              <tr data-hub-row="${h.code}" style="cursor:pointer;${h.code === selectedHub.code ? "background:#EEF2FF" : ""}">
                <td class="mono" style="font-weight:700">${h.code}</td>
                <td style="font-weight:600">${escapeHtml(h.city)}</td>
                <td>${escapeHtml(h.hub_name)}</td>
                <td><span class="badge ${h.tier.includes("Tier-2") ? "badge-sky" : "badge-navy"}">${escapeHtml(h.tier)}</span></td>
                <td class="tabular">${h.daily_capacity_kg.toLocaleString("en-IN")} kg</td>
                <td><span class="badge ${h.operational_status === "Operational" ? "badge-emerald" : "badge-amber"}">${escapeHtml(h.operational_status)}</span></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  mount.querySelectorAll(".hub-node").forEach((node) => {
    node.addEventListener("click", () => {
      store.selectedHubCode = node.dataset.hubCode;
      renderHubs(mount);
    });
  });

  mount.querySelectorAll("tr[data-hub-row]").forEach((row) => {
    row.addEventListener("click", () => {
      store.selectedHubCode = row.dataset.hubRow;
      renderHubs(mount);
    });
  });

  mount.querySelector("#hb-open-ops")?.addEventListener("click", () => {
    store.activeHubOpsCode = selectedHub.code;
    navigate("consolidation");
  });

  mount.querySelector("#hb-filter-shipments")?.addEventListener("click", () => {
    store.shipmentFilters.origin = selectedHub.code;
    navigate("shipments");
  });

  mount.querySelector("#hb-book-from")?.addEventListener("click", () => {
    store.booking.step = 1;
    store.booking.origin_code = selectedHub.code;
    if (selectedHub.code === store.booking.destination_code) {
      store.booking.destination_code = selectedHub.code === "DEL" ? "BOM" : "DEL";
    }
    navigate("book");
  });
}
