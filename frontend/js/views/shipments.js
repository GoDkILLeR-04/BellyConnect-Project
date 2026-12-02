// My Shipments — Filterable, Sortable Data Table + AWB Drawer Modal

import { icon } from "../icons.js";
import { apiFetch, escapeHtml, formatINR, navigate, openModal, showToast, statusBadge, store } from "../store.js";

export function renderShipments(mount) {
  const data = store.data;
  const f = store.shipmentFilters;
  const statuses = data.statuses || [];
  const categories = data.categories || [];
  const hubs = data.hubs || [];

  let rows = [...(data.shipments || [])];
  const q = (f.search || store.searchQuery || "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((s) =>
      [s.id, s.sme_name, s.pickup_city, s.destination_city, s.origin_code, s.destination_code, s.cargo_category, s.flight_number]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (f.status !== "ALL") rows = rows.filter((s) => s.status === f.status);
  if (f.origin !== "ALL") rows = rows.filter((s) => s.origin_code === f.origin);
  if (f.destination !== "ALL") rows = rows.filter((s) => s.destination_code === f.destination);
  if (f.category !== "ALL") rows = rows.filter((s) => s.cargo_category === f.category);

  rows.sort((a, b) => {
    const av = a[f.sortKey] ?? "";
    const bv = b[f.sortKey] ?? "";
    const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
    return f.sortDir === "asc" ? cmp : -cmp;
  });

  mount.innerHTML = `
    <div class="breadcrumbs">
      <span>Operations</span><span>/</span><span style="color:#0F172A;font-weight:600">My Shipments</span>
    </div>

    <div class="page-header">
      <div>
        <h1 class="page-title">Shipments Directory</h1>
        <p class="page-subtitle">Manage, inspect, and track all SME air-cargo shipments (${rows.length} shown).</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-outline" id="sh-clear-filters">Reset Filters</button>
        <button class="btn btn-indigo" id="sh-new-btn">${icon("book", 15)} New Shipment</button>
      </div>
    </div>

    <div class="card" style="margin-bottom:16px;">
      <div class="card-body" style="display:grid;grid-template-columns:1.5fr repeat(4, 1fr);gap:10px;">
        <input id="sh-search" class="input" placeholder="Filter by ID, SME, city, flight..." value="${escapeHtml(f.search)}" />
        <select id="sh-status" class="select">
          <option value="ALL">All Statuses</option>
          ${statuses.map((st) => `<option value="${escapeHtml(st)}" ${f.status === st ? "selected" : ""}>${escapeHtml(st)}</option>`).join("")}
        </select>
        <select id="sh-origin" class="select">
          <option value="ALL">All Origins</option>
          ${hubs.map((h) => `<option value="${h.code}" ${f.origin === h.code ? "selected" : ""}>From: ${escapeHtml(h.city)} (${h.code})</option>`).join("")}
        </select>
        <select id="sh-dest" class="select">
          <option value="ALL">All Destinations</option>
          ${hubs.map((h) => `<option value="${h.code}" ${f.destination === h.code ? "selected" : ""}>To: ${escapeHtml(h.city)} (${h.code})</option>`).join("")}
        </select>
        <select id="sh-cat" class="select">
          <option value="ALL">All Categories</option>
          ${categories.map((c) => `<option value="${escapeHtml(c)}" ${f.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
        </select>
      </div>
    </div>

    <div class="card">
      ${rows.length === 0 ? `
        <div class="empty-state">
          <p style="font-weight:600;color:#0F172A">No shipments match these filters.</p>
          <p>Try clearing filters or booking a new SME shipment.</p>
        </div>
      ` : `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th data-sort="id">Shipment ID</th>
                <th data-sort="sme_name">SME Customer</th>
                <th data-sort="origin_code">Route</th>
                <th data-sort="cargo_category">Category</th>
                <th data-sort="actual_weight_kg">Weight</th>
                <th data-sort="total_cost_inr">Est. Cost</th>
                <th data-sort="status">Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((s) => `
                <tr>
                  <td class="mono" style="font-weight:700;color:#4F46E5">${escapeHtml(s.id)}</td>
                  <td>
                    <div style="font-weight:600">${escapeHtml(s.sme_name)}</div>
                    <div style="font-size:11.5px;color:#64748B">${s.packages} pkgs · Pickup ${escapeHtml(s.pickup_date)}</div>
                  </td>
                  <td>
                    <div style="font-weight:650">${escapeHtml(s.origin_code)} → ${escapeHtml(s.destination_code)}</div>
                    <div style="font-size:11.5px;color:#64748B">${escapeHtml(s.flight_number || "Awaiting Flight Match")}</div>
                  </td>
                  <td>${escapeHtml(s.cargo_category)}</td>
                  <td class="tabular">${s.actual_weight_kg} kg</td>
                  <td class="tabular">${formatINR(s.total_cost_inr)}</td>
                  <td>${statusBadge(s.status)}</td>
                  <td>
                    <div style="display:flex;gap:6px;">
                      <button class="btn btn-outline btn-sm" data-view-id="${escapeHtml(s.id)}">Details</button>
                      <button class="btn btn-indigo btn-sm" data-track-id="${escapeHtml(s.id)}">Track</button>
                    </div>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;

  mount.querySelector("#sh-new-btn")?.addEventListener("click", () => navigate("book"));
  mount.querySelector("#sh-clear-filters")?.addEventListener("click", () => {
    Object.assign(store.shipmentFilters, { search: "", status: "ALL", origin: "ALL", destination: "ALL", category: "ALL" });
    store.searchQuery = "";
    renderShipments(mount);
  });

  mount.querySelector("#sh-search")?.addEventListener("input", (e) => {
    f.search = e.target.value;
    renderShipments(mount);
  });
  ["#sh-status", "#sh-origin", "#sh-dest", "#sh-cat"].forEach((sel, idx) => {
    const key = ["status", "origin", "destination", "category"][idx];
    mount.querySelector(sel)?.addEventListener("change", (e) => {
      f[key] = e.target.value;
      renderShipments(mount);
    });
  });

  mount.querySelectorAll("th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const k = th.dataset.sort;
      if (f.sortKey === k) f.sortDir = f.sortDir === "asc" ? "desc" : "asc";
      else { f.sortKey = k; f.sortDir = "asc"; }
      renderShipments(mount);
    });
  });

  mount.querySelectorAll("button[data-track-id]").forEach((btn) => {
    btn.addEventListener("click", () => navigate("tracking", { shipmentId: btn.dataset.trackId }));
  });

  mount.querySelectorAll("button[data-view-id]").forEach((btn) => {
    btn.addEventListener("click", () => openShipmentDetailModal(btn.dataset.viewId));
  });
}

function openShipmentDetailModal(shipmentId) {
  const s = store.data.shipments.find((x) => x.id === shipmentId);
  if (!s) return;
  const pkgs = store.data.packages.filter((p) => p.shipment_id === shipmentId);

  const close = openModal({
    title: `Digital Airway Bill — ${s.id}`,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <div style="font-size:17px;font-weight:750;color:#0B1F3B">${escapeHtml(s.pickup_city)} (${s.origin_code}) → ${escapeHtml(s.destination_city)} (${s.destination_code})</div>
            <div class="helper-text">${escapeHtml(s.sme_name)} · Barcode: <span class="mono">${escapeHtml(s.barcode)}</span></div>
          </div>
          ${statusBadge(s.status)}
        </div>

        <div class="grid-2" style="margin-bottom:0">
          <div style="background:#F8FAFC;padding:12px;border-radius:8px;border:1px solid #E2E8F0;">
            <div class="helper-text">Pickup Address</div>
            <div style="font-size:13px;font-weight:500">${escapeHtml(s.pickup_address)}</div>
          </div>
          <div style="background:#F8FAFC;padding:12px;border-radius:8px;border:1px solid #E2E8F0;">
            <div class="helper-text">Delivery Address</div>
            <div style="font-size:13px;font-weight:500">${escapeHtml(s.delivery_address)}</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;background:#F8FAFC;padding:12px;border-radius:8px;border:1px solid #E2E8F0;font-size:12.5px;">
          <div><div class="helper-text">Actual / Chg Wt</div><strong>${s.actual_weight_kg} / ${s.chargeable_weight_kg} kg</strong></div>
          <div><div class="helper-text">Packages</div><strong>${s.packages} pcs</strong></div>
          <div><div class="helper-text">Flight / Batch</div><strong class="mono">${escapeHtml(s.flight_number || "Pending")}</strong></div>
          <div><div class="helper-text">Est. Freight</div><strong>${formatINR(s.total_cost_inr)}</strong></div>
        </div>

        <div>
          <div style="font-weight:650;font-size:13px;margin-bottom:6px;">Package Barcodes (${pkgs.length})</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${pkgs.map((p) => `<span class="badge ${p.scan_status === "Verified" ? "badge-emerald" : "badge-slate"} mono">${escapeHtml(p.barcode)} · ${p.weight_kg} kg</span>`).join("")}
          </div>
        </div>
      </div>
    `,
    footerHtml: `
      ${s.status !== "Delivered" ? `<button class="btn btn-outline" id="mdl-advance">Simulate Next Milestone</button>` : ""}
      <button class="btn btn-indigo" id="mdl-track">Open Full Tracking Page</button>
    `,
  });

  document.getElementById("mdl-track")?.addEventListener("click", () => {
    close();
    navigate("tracking", { shipmentId: s.id });
  });
  document.getElementById("mdl-advance")?.addEventListener("click", async () => {
    try {
      await apiFetch(`/api/shipments/${encodeURIComponent(s.id)}/advance`, { method: "POST", body: JSON.stringify({}) });
      showToast(`Shipment ${s.id} advanced to next milestone`, "success");
      close();
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}
