// Flight Capacity & Simulated Matching Engine

import { icon } from "../icons.js";
import { apiFetch, escapeHtml, formatTimeShort, openModal, showToast, store } from "../store.js";

let matchTestResults = null;

export function renderFlights(mount) {
  const data = store.data;
  const flights = data.flights || [];
  const hubs = data.hubs || [];

  mount.innerHTML = `
    <div class="breadcrumbs">
      <span>Network & Capacity</span><span>/</span><span style="color:#0F172A;font-weight:600">Flight Capacity</span>
    </div>

    <div class="page-header">
      <div>
        <h1 class="page-title">Passenger Belly Capacity & Matching Engine</h1>
        <p class="page-subtitle">Simulated airline belly-hold inventory (IndiGo 6E Mock Partner Feed) & algorithmic cargo matching.</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-outline" id="fl-add-btn">+ Add Simulated Flight</button>
      </div>
    </div>

    <div class="sim-banner">
      <div class="sim-banner-left">
        <span class="badge badge-amber">MOCK AIRLINE CAPACITY INTEGRATION</span>
        <span>IndiGo does not expose a public real-time belly API. Availability shown here is a configurable simulated feed designed for seamless replacement with an authorized airline / NDC partner feed.</span>
      </div>
    </div>

    <div class="card" style="margin-bottom:18px;">
      <div class="card-header">
        <div>
          <h3 class="card-title">Interactive Cargo-to-Flight Matching Engine</h3>
          <p class="card-subtitle">Tests origin/destination, actual vs volumetric weight, belly volume (m³), and delivery SLA</p>
        </div>
        <span class="badge badge-indigo">Matching Simulator</span>
      </div>
      <div class="card-body">
        <form id="fl-match-form" style="display:grid;grid-template-columns:repeat(6, minmax(0,1fr));gap:10px;align-items:end;">
          <div class="form-field">
            <label class="form-label">Origin Hub</label>
            <select id="fm-origin" class="select">
              ${hubs.map((h) => `<option value="${h.code}" ${h.code === "CJB" ? "selected" : ""}>${h.city} (${h.code})</option>`).join("")}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Destination</label>
            <select id="fm-dest" class="select">
              ${hubs.map((h) => `<option value="${h.code}" ${h.code === "DEL" ? "selected" : ""}>${h.city} (${h.code})</option>`).join("")}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Total Weight (kg)</label>
            <input id="fm-weight" type="number" min="10" max="1500" value="420" class="input" />
          </div>
          <div class="form-field">
            <label class="form-label">Volume (m³)</label>
            <input id="fm-vol" type="number" step="0.1" min="0.1" max="10" value="1.6" class="input" />
          </div>
          <div class="form-field">
            <label class="form-label">SLA Target</label>
            <select id="fm-pref" class="select">
              <option value="Standard">Standard (36h)</option>
              <option value="Express">Express (24h)</option>
              <option value="Economy">Economy (48h)</option>
            </select>
          </div>
          <button type="submit" class="btn btn-indigo">${icon("sparkles", 15)} Run Match</button>
        </form>

        ${matchTestResults ? `
          <div style="margin-top:16px;display:flex;flex-direction:column;gap:10px;">
            <div style="font-size:12.5px;font-weight:650;color:#0B1F3B">Recommended Simulated Matches (${matchTestResults.length})</div>
            ${matchTestResults.map((m) => `
              <div style="border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;background:#F8FAFC;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <strong class="mono" style="color:#4F46E5">${escapeHtml(m.flight_number)}</strong>
                    <span class="badge ${m.fits_capacity ? "badge-emerald" : "badge-rose"}">${m.fits_capacity ? "Fits Weight & Volume" : "Capacity Exceeded"}</span>
                    <span class="badge badge-indigo">Score ${m.match_score}/100</span>
                  </div>
                  <div style="font-size:12px;color:#475569;margin-top:3px;">${(m.reasons || []).join(" · ")}</div>
                </div>
                <div style="text-align:right">
                  <div class="tabular" style="font-weight:700">₹${m.indicative_rate_per_kg}/kg</div>
                  <div style="font-size:11.5px;color:#64748B">${escapeHtml(m.estimated_transit_label)}</div>
                </div>
              </div>
            `).join("") || `<div class="helper-text">No flights matched that corridor.</div>`}
          </div>
        ` : ""}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Simulated Passenger Belly Inventory</h3>
          <p class="card-subtitle">${flights.length} flights active in configurable demo capacity feed</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Flight</th>
              <th>Airline & Aircraft</th>
              <th>Route</th>
              <th>Dep / Arr</th>
              <th>Avail. Weight</th>
              <th>Avail. Volume</th>
              <th>Indicative Cost/kg</th>
              <th>Capacity Status</th>
            </tr>
          </thead>
          <tbody>
            ${flights.map((f) => {
              const pctUsed = Math.round(((f.total_weight_kg - f.available_weight_kg) / f.total_weight_kg) * 100);
              const badgeCls = f.capacity_status === "Optimal" ? "badge-emerald" : (f.capacity_status === "Filling Fast" ? "badge-amber" : "badge-rose");
              return `
                <tr>
                  <td class="mono" style="font-weight:700;color:#0B1F3B">${escapeHtml(f.flight_number)}</td>
                  <td>
                    <div style="font-weight:600">${escapeHtml(f.airline)}</div>
                    <div style="font-size:11.5px;color:#64748B">${escapeHtml(f.aircraft_type)}</div>
                  </td>
                  <td style="font-weight:650">${escapeHtml(f.origin_code)} → ${escapeHtml(f.destination_code)}</td>
                  <td style="font-size:12px" class="tabular">${formatTimeShort(f.departure_time)} → ${formatTimeShort(f.arrival_time)}</td>
                  <td style="min-width:155px">
                    <div class="tabular" style="font-size:12px;margin-bottom:3px"><strong>${Math.round(f.available_weight_kg)} kg</strong> / ${Math.round(f.total_weight_kg)} kg</div>
                    <div class="cap-bar-bg"><div class="cap-bar-fill" style="width:${pctUsed}%"></div></div>
                  </td>
                  <td class="tabular">${f.available_volume_cbm.toFixed(2)} / ${f.total_volume_cbm.toFixed(1)} m³</td>
                  <td class="tabular">₹${f.airline_cost_per_kg}/kg <span class="helper-text">(sell ₹${f.indicative_sell_rate_kg})</span></td>
                  <td><span class="badge ${badgeCls}">${escapeHtml(f.capacity_status)}</span></td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  mount.querySelector("#fl-match-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch("/api/matching/recommend", {
        method: "POST",
        body: JSON.stringify({
          origin_code: mount.querySelector("#fm-origin").value,
          destination_code: mount.querySelector("#fm-dest").value,
          total_weight_kg: Number(mount.querySelector("#fm-weight").value),
          total_volume_cbm: Number(mount.querySelector("#fm-vol").value),
          delivery_preference: mount.querySelector("#fm-pref").value,
        }),
      });
      matchTestResults = res.routes;
      renderFlights(mount);
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  mount.querySelector("#fl-add-btn")?.addEventListener("click", () => openAddFlightModal(hubs));
}

function openAddFlightModal(hubs) {
  const close = openModal({
    title: "Add Simulated Flight to Mock Capacity Feed",
    bodyHtml: `
      <form id="add-flt-form" class="form-grid">
        <div class="form-field">
          <label class="form-label">Flight Number</label>
          <input id="nf-num" class="input" value="6E-945" required />
        </div>
        <div class="form-field">
          <label class="form-label">Aircraft Type</label>
          <select id="nf-ac" class="select">
            <option value="A320neo">A320neo</option>
            <option value="A321neo">A321neo</option>
            <option value="ATR 72-600">ATR 72-600</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Origin Hub</label>
          <select id="nf-orig" class="select">
            ${hubs.map((h) => `<option value="${h.code}" ${h.code === "CJB" ? "selected" : ""}>${h.city} (${h.code})</option>`).join("")}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Destination Hub</label>
          <select id="nf-dest" class="select">
            ${hubs.map((h) => `<option value="${h.code}" ${h.code === "DEL" ? "selected" : ""}>${h.city} (${h.code})</option>`).join("")}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">Available Belly Weight (kg)</label>
          <input id="nf-w" type="number" min="100" max="3000" value="850" class="input" required />
        </div>
        <div class="form-field">
          <label class="form-label">Available Volume (m³)</label>
          <input id="nf-v" type="number" step="0.1" min="0.5" max="12" value="3.8" class="input" required />
        </div>
      </form>
    `,
    footerHtml: `
      <button class="btn btn-outline" id="nf-cancel">Cancel</button>
      <button class="btn btn-indigo" id="nf-save">Add Simulated Flight</button>
    `,
  });

  document.getElementById("nf-cancel")?.addEventListener("click", close);
  document.getElementById("nf-save")?.addEventListener("click", async () => {
    try {
      await apiFetch("/api/flights", {
        method: "POST",
        body: JSON.stringify({
          flight_number: document.getElementById("nf-num").value,
          aircraft_type: document.getElementById("nf-ac").value,
          origin_code: document.getElementById("nf-orig").value,
          destination_code: document.getElementById("nf-dest").value,
          total_weight_kg: Number(document.getElementById("nf-w").value),
          total_volume_cbm: Number(document.getElementById("nf-v").value),
        }),
      });
      showToast("Simulated flight added to capacity feed", "success");
      close();
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}
