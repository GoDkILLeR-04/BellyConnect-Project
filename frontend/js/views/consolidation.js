// Hub Operator Workbench — Receive, Barcode Scan, Consolidate, Manifest & Dispatch

import { icon } from "../icons.js";
import { apiFetch, escapeHtml, formatDateTime, openModal, showToast, statusBadge, store } from "../store.js";

let selectedIds = new Set();
let selectedDest = "DEL";
let selectedFlightId = "";
let scanQuery = "";

export function renderConsolidation(mount) {
  const data = store.data;
  const hubs = data.hubs || [];
  const hubCode = store.activeHubOpsCode || "CJB";
  const hub = hubs.find((h) => h.code === hubCode) || hubs[0];

  const allAtHub = (data.shipments || []).filter((s) => s.origin_code === hubCode);
  const incomingQueue = allAtHub.filter((s) => ["Booking Confirmed", "Pickup Scheduled"].includes(s.status));
  const receivedPool = allAtHub.filter((s) => s.status === "Received at Origin Hub");

  // Search filter
  const q = scanQuery.trim().toLowerCase();
  const visibleIncoming = q
    ? allAtHub.filter((s) => s.id.toLowerCase().includes(q) || s.barcode.toLowerCase().includes(q))
    : incomingQueue;

  // Group received shipments by destination
  const destCodes = [...new Set(receivedPool.map((s) => s.destination_code))];
  if (destCodes.length && !destCodes.includes(selectedDest)) {
    selectedDest = destCodes[0];
  }
  const poolForDest = receivedPool.filter((s) => s.destination_code === selectedDest);

  // Clean stale selections
  selectedIds = new Set([...selectedIds].filter((id) => poolForDest.some((s) => s.id === id)));
  if (selectedIds.size === 0 && poolForDest.length > 0) {
    poolForDest.forEach((s) => selectedIds.add(s.id));
  }

  const chosenShipments = poolForDest.filter((s) => selectedIds.has(s.id));
  const totalWeight = chosenShipments.reduce((acc, s) => acc + Number(s.verified_weight_kg || s.actual_weight_kg || 0), 0);
  const totalPkgs = chosenShipments.reduce((acc, s) => acc + Number(s.packages || 0), 0);
  const totalVol = chosenShipments.reduce((acc, s) => acc + Number(s.volume_cbm || 0), 0);

  const compatibleFlights = (data.flights || []).filter(
    (f) => f.origin_code === hubCode && f.destination_code === selectedDest
  );
  if (compatibleFlights.length && !compatibleFlights.some((f) => f.id === selectedFlightId)) {
    selectedFlightId = compatibleFlights[0].id;
  }
  const activeFlight = compatibleFlights.find((f) => f.id === selectedFlightId);
  const fitsFlight = activeFlight ? totalWeight <= activeFlight.available_weight_kg && totalVol <= activeFlight.available_volume_cbm : false;

  const hubBatches = (data.batches || []).filter((b) => b.origin_code === hubCode);

  mount.innerHTML = `
    <div class="breadcrumbs">
      <span>Network & Capacity</span><span>/</span><span style="color:#0F172A;font-weight:600">Hub Operations & Consolidation</span>
    </div>

    <div class="page-header">
      <div>
        <h1 class="page-title">${escapeHtml(hub.city)} Hub Operations (${hub.code})</h1>
        <p class="page-subtitle">Receive incoming SME cargo, simulate barcode scans, consolidate destination batches, generate manifests & dispatch.</p>
      </div>
      <div class="header-actions">
        <select id="ops-hub-select" class="select">
          ${hubs.map((h) => `<option value="${h.code}" ${h.code === hubCode ? "selected" : ""}>${escapeHtml(h.city)} Hub (${h.code})</option>`).join("")}
        </select>
      </div>
    </div>

    <div class="grid-2">
      <!-- Left: Incoming Cargo & Barcode Scan Verification -->
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">1. Incoming Cargo & Barcode Scan</h3>
            <p class="card-subtitle">Receive & verify weights for shipments arriving at ${escapeHtml(hub.city)} Hub</p>
          </div>
          <span class="badge badge-sky">${incomingQueue.length} Awaiting Receipt</span>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;gap:8px;">
            <input id="ops-scan-input" class="input" placeholder="Search ID or scan barcode (e.g. BC-2026-1036)..." value="${escapeHtml(scanQuery)}" />
            <button class="btn btn-outline" id="ops-sim-scan">${icon("scan", 15)} Simulate Scan</button>
          </div>

          ${visibleIncoming.length === 0 ? `
            <div class="empty-state" style="padding:24px 12px;">
              <p style="font-weight:600;color:#0F172A">All incoming shipments at ${hub.code} have been received.</p>
              <p style="font-size:12px">Book a new shipment from ${escapeHtml(hub.city)} or switch hubs to see pending pickups.</p>
            </div>
          ` : visibleIncoming.map((s) => `
            <div style="border:1px solid #E2E8F0;border-radius:10px;padding:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <strong class="mono" style="color:#4F46E5">${escapeHtml(s.id)}</strong>
                  ${statusBadge(s.status)}
                </div>
                <div style="font-size:12.5px;margin-top:3px;font-weight:600">${escapeHtml(s.sme_name)} → ${escapeHtml(s.destination_city)} (${s.destination_code})</div>
                <div style="font-size:12px;color:#64748B">${s.packages} pkgs · ${s.actual_weight_kg} kg · Barcode <span class="mono">${escapeHtml(s.barcode)}</span></div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <input type="number" step="0.5" value="${s.verified_weight_kg || s.actual_weight_kg}" class="input" style="width:84px;padding:6px 8px;font-size:12.5px" id="vw-${s.id}" title="Verified weight (kg)" />
                ${s.status === "Received at Origin Hub" ? `<span class="badge badge-emerald">✓ Verified</span>` : `
                  <button class="btn btn-success btn-sm" data-receive-id="${escapeHtml(s.id)}">Mark Received</button>
                `}
              </div>
            </div>
          `).join("")}
        </div>
      </div>

      <!-- Right: Consolidation & Flight Capacity Check -->
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">2. Consolidate & Match Flight</h3>
            <p class="card-subtitle">Group verified cargo by destination & check belly capacity</p>
          </div>
          <span class="badge badge-indigo">${receivedPool.length} Ready to Batch</span>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:12px;">
          ${receivedPool.length === 0 ? `
            <div class="empty-state" style="padding:24px 12px;">
              <p style="font-weight:600;color:#0F172A">No verified shipments waiting for consolidation at ${hub.code}.</p>
              <p style="font-size:12px">Mark an incoming shipment as received on the left to begin batching.</p>
            </div>
          ` : `
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <span class="form-label">Destination Corridor:</span>
              ${destCodes.map((dc) => `
                <button class="btn btn-sm ${dc === selectedDest ? "btn-indigo" : "btn-outline"}" data-dest-tab="${dc}">
                  ${hub.code} → ${dc} (${receivedPool.filter((s) => s.destination_code === dc).length})
                </button>
              `).join("")}
            </div>

            <div style="display:flex;flex-direction:column;gap:7px;max-height:220px;overflow-y:auto;">
              ${poolForDest.map((s) => `
                <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border:1px solid #E2E8F0;border-radius:8px;cursor:pointer;background:${selectedIds.has(s.id) ? "#EEF2FF" : "#FFFFFF"}">
                  <span style="display:flex;align-items:center;gap:9px;">
                    <input type="checkbox" data-batch-chk="${escapeHtml(s.id)}" ${selectedIds.has(s.id) ? "checked" : ""} />
                    <span>
                      <strong class="mono">${escapeHtml(s.id)}</strong>
                      <span style="font-size:12px;color:#475569"> · ${escapeHtml(s.sme_name)}</span>
                    </span>
                  </span>
                  <span class="tabular" style="font-weight:650;font-size:12.5px">${s.verified_weight_kg || s.actual_weight_kg} kg (${s.packages} pkgs)</span>
                </label>
              `).join("")}
            </div>

            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
              <div><div class="helper-text">Shipments</div><strong class="tabular">${chosenShipments.length}</strong></div>
              <div><div class="helper-text">Total Weight</div><strong class="tabular" style="color:#4F46E5">${totalWeight.toFixed(1)} kg</strong></div>
              <div><div class="helper-text">Packages / Vol</div><strong class="tabular">${totalPkgs} pcs · ${totalVol.toFixed(2)} m³</strong></div>
            </div>

            <div class="form-field">
              <label class="form-label">Assign Simulated Passenger Flight (${hub.code} → ${selectedDest})</label>
              <select id="ops-flight-select" class="select">
                ${compatibleFlights.map((f) => `
                  <option value="${f.id}" ${f.id === selectedFlightId ? "selected" : ""}>
                    ${f.flight_number} (${f.aircraft_type}) — ${Math.round(f.available_weight_kg)} kg / ${f.available_volume_cbm} m³ free
                  </option>
                `).join("") || `<option value="">No direct simulated flight available</option>`}
              </select>
              ${activeFlight ? `
                <div style="margin-top:4px;font-size:12px;font-weight:600;color:${fitsFlight ? "#059669" : "#E11D48"}">
                  ${fitsFlight ? `✓ Capacity Verified: ${totalWeight.toFixed(0)} kg fits inside ${activeFlight.flight_number} (${Math.round(activeFlight.available_weight_kg)} kg available)` : `✕ Exceeds remaining capacity on ${activeFlight.flight_number}`}
                </div>
              ` : ""}
            </div>

            <button class="btn btn-primary" id="ops-create-batch" ${(!chosenShipments.length || !activeFlight || !fitsFlight) ? "disabled" : ""}>
              ${icon("consolidation", 15)} Generate Consolidation Batch (${chosenShipments.length} Shipments · ${totalWeight.toFixed(0)} kg)
            </button>
          `}
        </div>
      </div>
    </div>

    <!-- Bottom: Consolidation Batches & Manifest Workflow -->
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">3. Consolidation Batches, Manifests & Airline Handover</h3>
          <p class="card-subtitle">Generate air-cargo manifests and dispatch consolidated batches onto simulated flights</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Batch ID</th>
              <th>Corridor</th>
              <th>Flight</th>
              <th>Payload</th>
              <th>Manifest</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${hubBatches.length === 0 ? `
              <tr><td colspan="7" class="empty-state">No consolidation batches created yet for ${hub.code}.</td></tr>
            ` : hubBatches.map((b) => `
              <tr>
                <td class="mono" style="font-weight:700;color:#0B1F3B">${escapeHtml(b.id)}</td>
                <td style="font-weight:600">${b.origin_code} → ${b.destination_code}</td>
                <td class="mono">${escapeHtml(b.flight_number || "—")}</td>
                <td class="tabular">${b.shipment_count} shipments · <strong>${b.total_weight_kg} kg</strong> (${b.total_packages} pkgs)</td>
                <td class="mono">${b.manifest_id ? `<span class="badge badge-indigo">${escapeHtml(b.manifest_id)}</span>` : `<span class="helper-text">Not generated</span>`}</td>
                <td><span class="badge ${b.status === "Dispatched" ? "badge-emerald" : (b.status === "Manifest Ready" ? "badge-amber" : "badge-sky")}">${escapeHtml(b.status)}</span></td>
                <td>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${!b.manifest_id ? `<button class="btn btn-outline btn-sm" data-manifest-batch="${escapeHtml(b.id)}">Create Manifest</button>` : `<button class="btn btn-ghost btn-sm" data-view-manifest="${escapeHtml(b.manifest_id)}">View Manifest</button>`}
                    ${b.manifest_id && b.status !== "Dispatched" ? `<button class="btn btn-success btn-sm" data-dispatch-batch="${escapeHtml(b.id)}">Dispatch & Load</button>` : ""}
                  </div>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  mount.querySelector("#ops-hub-select")?.addEventListener("change", (e) => {
    store.activeHubOpsCode = e.target.value;
    selectedIds.clear();
    renderConsolidation(mount);
  });

  mount.querySelector("#ops-scan-input")?.addEventListener("input", (e) => {
    scanQuery = e.target.value;
    renderConsolidation(mount);
  });

  mount.querySelector("#ops-sim-scan")?.addEventListener("click", () => {
    if (incomingQueue.length > 0) {
      const target = incomingQueue[0];
      scanQuery = target.id;
      showToast(`Simulated barcode scan matched ${target.barcode} (${target.id})`, "info");
      renderConsolidation(mount);
    } else {
      showToast("No pending incoming packages to scan at this hub", "info");
    }
  });

  mount.querySelectorAll("button[data-receive-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const sid = btn.dataset.receiveId;
      const vwInput = mount.querySelector(`#vw-${sid}`);
      const verified_weight_kg = vwInput ? Number(vwInput.value) : null;
      btn.disabled = true;
      try {
        await apiFetch(`/api/shipments/${encodeURIComponent(sid)}/receive`, {
          method: "POST",
          body: JSON.stringify({ verified_weight_kg }),
        });
        selectedIds.add(sid);
        scanQuery = "";
        showToast(`Shipment ${sid} verified & added to consolidation pool`, "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  mount.querySelectorAll("button[data-dest-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedDest = btn.dataset.destTab;
      selectedIds.clear();
      renderConsolidation(mount);
    });
  });

  mount.querySelectorAll("input[data-batch-chk]").forEach((chk) => {
    chk.addEventListener("change", () => {
      const sid = chk.dataset.batchChk;
      if (chk.checked) selectedIds.add(sid);
      else selectedIds.delete(sid);
      renderConsolidation(mount);
    });
  });

  mount.querySelector("#ops-flight-select")?.addEventListener("change", (e) => {
    selectedFlightId = e.target.value;
    renderConsolidation(mount);
  });

  mount.querySelector("#ops-create-batch")?.addEventListener("click", async () => {
    try {
      const res = await apiFetch("/api/batches", {
        method: "POST",
        body: JSON.stringify({
          origin_code: hubCode,
          destination_code: selectedDest,
          shipment_ids: [...selectedIds],
          flight_id: selectedFlightId,
        }),
      });
      selectedIds.clear();
      showToast(`Batch ${res.batch.id} created & matched to ${res.batch.flight_number}`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  mount.querySelectorAll("button[data-manifest-batch]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const bid = btn.dataset.manifestBatch;
      try {
        const res = await apiFetch(`/api/batches/${encodeURIComponent(bid)}/manifest`, {
          method: "POST",
          body: JSON.stringify({}),
        });
        showToast(`Manifest ${res.manifest.id} generated and ready for airline handover`, "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  mount.querySelectorAll("button[data-dispatch-batch]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const bid = btn.dataset.dispatchBatch;
      try {
        const res = await apiFetch(`/api/batches/${encodeURIComponent(bid)}/dispatch`, {
          method: "POST",
          body: JSON.stringify({}),
        });
        showToast(`Batch ${res.batch.id} loaded onto ${res.batch.flight_number} & dispatched!`, "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  mount.querySelectorAll("button[data-view-manifest]").forEach((btn) => {
    btn.addEventListener("click", () => openManifestModal(btn.dataset.viewManifest));
  });
}

function openManifestModal(manifestId) {
  const m = (store.data.manifests || []).find((x) => x.id === manifestId);
  if (!m) return;
  const shipments = (store.data.shipments || []).filter((s) => m.shipment_ids.includes(s.id));

  openModal({
    title: `Air Cargo Manifest — ${m.id}`,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;background:#F8FAFC;padding:12px;border-radius:8px;border:1px solid #E2E8F0;font-size:13px;">
          <div>
            <div class="helper-text">Corridor & Flight</div>
            <strong>${m.origin_code} → ${m.destination_code} · <span class="mono">${escapeHtml(m.flight_number)}</span></strong>
          </div>
          <div style="text-align:right">
            <div class="helper-text">Total Manifested</div>
            <strong>${m.total_weight_kg} kg (${m.total_packages} pkgs)</strong>
          </div>
        </div>
        <table class="data-table">
          <thead><tr><th>AWB / Shipment</th><th>SME</th><th>Category</th><th>Weight</th></tr></thead>
          <tbody>
            ${shipments.map((s) => `
              <tr>
                <td class="mono" style="font-weight:700">${escapeHtml(s.id)}</td>
                <td>${escapeHtml(s.sme_name)}</td>
                <td>${escapeHtml(s.cargo_category)}</td>
                <td class="tabular">${s.verified_weight_kg || s.actual_weight_kg} kg</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
        <div class="helper-text">Security Screening: X-Ray & Known Shipper Verified (Simulated) · Generated ${formatDateTime(m.created_at)}</div>
      </div>
    `,
  });
}
