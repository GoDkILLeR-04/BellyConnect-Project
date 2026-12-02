// Overview Operational Dashboard

import { renderAreaLineChart, renderBarChart, renderDonutChart } from "../charts.js";
import { icon } from "../icons.js";
import { escapeHtml, formatDateTime, formatINR, navigate, statusBadge, store } from "../store.js";

export function renderOverview(mount) {
  const data = store.data;
  const shipments = data.shipments || [];
  const flights = data.flights || [];
  const feed = data.operational_feed || [];

  const activeShipments = shipments.filter((s) => s.status !== "Delivered");
  const totalVolumeKg = shipments.reduce((acc, s) => acc + Number(s.actual_weight_kg || 0), 0);
  const availCapKg = flights.reduce((acc, f) => acc + Number(f.available_weight_kg || 0), 0);
  const totalRevenue = shipments.reduce((acc, s) => acc + Number(s.total_cost_inr || 0), 0);
  const deliveredCount = shipments.filter((s) => s.status === "Delivered").length;
  const onTimeRate = deliveredCount > 0 ? 96.8 : 96.5;

  // Shipment volume over time (group by pickup_date sorted ascending)
  const byDate = {};
  for (const s of shipments) {
    const key = (s.pickup_date || "2026-12-01").slice(5);
    byDate[key] = (byDate[key] || 0) + Number(s.actual_weight_kg || 0);
  }
  const volumeSeries = Object.keys(byDate)
    .sort()
    .map((k) => ({ label: k, value: Math.round(byDate[k]) }));

  // Cargo by destination city
  const byDest = {};
  for (const s of shipments) {
    byDest[s.destination_city] = (byDest[s.destination_city] || 0) + Number(s.actual_weight_kg || 0);
  }
  const destSeries = Object.entries(byDest)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([city, kg]) => ({ label: city, value: Math.round(kg) }));

  // Status distribution grouped cleanly
  const stageBuckets = [
    { label: "Booked & Pickup", color: "#64748B", match: ["Booking Confirmed", "Pickup Scheduled"] },
    { label: "Origin Hub & Batched", color: "#4F46E5", match: ["Received at Origin Hub", "Consolidated", "Flight Booked", "Manifest Ready"] },
    { label: "Airborne & Arriving", color: "#0284C7", match: ["Loaded on Aircraft", "In Transit", "Arrived at Destination", "Out for Delivery"] },
    { label: "Delivered", color: "#059669", match: ["Delivered"] },
  ].map((b) => ({
    ...b,
    value: shipments.filter((s) => b.match.includes(s.status)).length,
  }));

  const topFlights = [...flights]
    .sort((a, b) => b.available_weight_kg - a.available_weight_kg)
    .slice(0, 5);

  const recentShipments = shipments.slice(0, 6);

  mount.innerHTML = `
    <div class="breadcrumbs">
      <span>BellyConnect</span><span>/</span><span style="color:#0F172A;font-weight:600">Overview</span>
    </div>

    <div class="page-header">
      <div>
        <h1 class="page-title">Network Operations Overview</h1>
        <p class="page-subtitle">Connecting Indian SMEs to the speed of air cargo across 12 industrial hubs (Simulated MVP Telemetry).</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-outline" id="ov-demo-scenario">${icon("sparkles", 15)} Run Coimbatore → Delhi Demo</button>
        <button class="btn btn-indigo" id="ov-book-btn">${icon("book", 15)} Book a Shipment</button>
      </div>
    </div>

    <div class="sim-banner">
      <div class="sim-banner-left">
        <span class="badge badge-sky">SIMULATED DEMO DATA</span>
        <span>Airline belly capacities, indicative ₹/kg tariffs, and live milestone telemetry are simulated via a mock IndiGo (6E) feed.</span>
      </div>
      <button class="btn btn-outline btn-sm" id="ov-go-flights">Inspect Mock Capacity Feed →</button>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-top"><span>Active Shipments</span><span class="kpi-icon">${icon("shipments", 15)}</span></div>
        <div class="kpi-value">${activeShipments.length}</div>
        <div class="kpi-foot"><span class="delta-up">${shipments.length} total</span> across 12 hubs</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span>Cargo Volume This Month</span><span class="kpi-icon">${icon("consolidation", 15)}</span></div>
        <div class="kpi-value">${totalVolumeKg.toLocaleString("en-IN")} kg</div>
        <div class="kpi-foot"><span class="delta-up">+18.4%</span> vs prior 30d</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span>Available Belly Capacity</span><span class="kpi-icon">${icon("flights", 15)}</span></div>
        <div class="kpi-value">${Math.round(availCapKg).toLocaleString("en-IN")} kg</div>
        <div class="kpi-foot">Across ${flights.length} simulated 6E flights</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span>On-Time Delivery Rate</span><span class="kpi-icon">${icon("clock", 15)}</span></div>
        <div class="kpi-value">${onTimeRate}%</div>
        <div class="kpi-foot"><span class="delta-up">24–48h SLA</span> door-to-door</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span>Revenue This Month</span><span class="kpi-icon">${icon("indianRupee", 15)}</span></div>
        <div class="kpi-value">${formatINR(totalRevenue)}</div>
        <div class="kpi-foot"><span class="delta-up">~33%</span> indicative gross margin</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Shipment Volume Over Time (kg)</h3>
            <p class="card-subtitle">Daily aggregated SME air-cargo payload (simulated)</p>
          </div>
          <span class="badge badge-indigo">kg / day</span>
        </div>
        <div class="card-body">
          ${renderAreaLineChart(volumeSeries)}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Cargo by Destination City (kg)</h3>
            <p class="card-subtitle">Inbound metro & gateway demand distribution</p>
          </div>
          <span class="badge badge-sky">Top Destinations</span>
        </div>
        <div class="card-body">
          ${renderBarChart(destSeries)}
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Shipment Status Distribution</h3>
            <p class="card-subtitle">Current lifecycle stage across all active & delivered AWBs</p>
          </div>
        </div>
        <div class="card-body">
          ${renderDonutChart(stageBuckets, "Shipments")}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Available Capacity by Flight (Simulated 6E)</h3>
            <p class="card-subtitle">Remaining belly-hold weight available for consolidation</p>
          </div>
          <button class="btn btn-ghost btn-sm" id="ov-all-flights">View All →</button>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:12px;">
          ${topFlights.map((f) => {
            const pctAvail = Math.round((f.available_weight_kg / f.total_weight_kg) * 100);
            const pctUsed = 100 - pctAvail;
            return `
              <div>
                <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px;">
                  <span style="font-weight:650;color:#0F172A">${escapeHtml(f.flight_number)} · ${escapeHtml(f.origin_code)} → ${escapeHtml(f.destination_code)}</span>
                  <span class="tabular" style="color:#475569"><strong>${Math.round(f.available_weight_kg)} kg</strong> free / ${Math.round(f.total_weight_kg)} kg</span>
                </div>
                <div class="cap-bar-bg">
                  <div class="cap-bar-fill" style="width:${pctUsed}%"></div>
                </div>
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
            <h3 class="card-title">Recent Shipment Activity</h3>
            <p class="card-subtitle">Click any shipment to inspect live 11-milestone tracking</p>
          </div>
          <button class="btn btn-outline btn-sm" id="ov-all-shipments">All Shipments →</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Shipment ID</th>
                <th>SME / Route</th>
                <th>Cargo</th>
                <th>Weight</th>
                <th>Status</th>
                <th>Flight</th>
              </tr>
            </thead>
            <tbody>
              ${recentShipments.map((s) => `
                <tr data-track-id="${escapeHtml(s.id)}" style="cursor:pointer">
                  <td class="mono" style="font-weight:650;color:#4F46E5">${escapeHtml(s.id)}</td>
                  <td>
                    <div style="font-weight:600">${escapeHtml(s.origin_code)} → ${escapeHtml(s.destination_code)}</div>
                    <div style="font-size:11.5px;color:#64748B">${escapeHtml(s.sme_name)}</div>
                  </td>
                  <td>${escapeHtml(s.cargo_category)}</td>
                  <td class="tabular">${s.actual_weight_kg} kg</td>
                  <td>${statusBadge(s.status)}</td>
                  <td class="mono">${escapeHtml(s.flight_number || "Pending")}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Live Operational Feed</h3>
            <p class="card-subtitle">Simulated hub, manifest & flight events</p>
          </div>
          <span class="badge badge-emerald">● Live Sim</span>
        </div>
        <div class="card-body">
          <div class="feed-list">
            ${feed.slice(0, 7).map((ev) => `
              <div class="feed-item">
                <span class="feed-dot"></span>
                <div style="flex:1;min-width:0;">
                  <div style="font-size:12.5px;color:#0F172A;font-weight:500">${escapeHtml(ev.message)}</div>
                  <div style="font-size:11px;color:#64748B;margin-top:2px">${formatDateTime(ev.timestamp)}${ev.hub_code ? ` · ${escapeHtml(ev.hub_code)}` : ""}</div>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    </div>
  `;

  mount.querySelector("#ov-book-btn")?.addEventListener("click", () => navigate("book"));
  mount.querySelector("#ov-go-flights")?.addEventListener("click", () => navigate("flights"));
  mount.querySelector("#ov-all-flights")?.addEventListener("click", () => navigate("flights"));
  mount.querySelector("#ov-all-shipments")?.addEventListener("click", () => navigate("shipments"));
  mount.querySelector("#ov-demo-scenario")?.addEventListener("click", () => {
    store.booking.step = 1;
    store.booking.origin_code = "CJB";
    store.booking.destination_code = "DEL";
    store.booking.cargo_category = "Auto parts";
    store.booking.actual_weight_kg = 100;
    store.booking.packages = 4;
    navigate("book");
  });

  mount.querySelectorAll("tr[data-track-id]").forEach((tr) => {
    tr.addEventListener("click", () => {
      navigate("tracking", { shipmentId: tr.dataset.trackId });
    });
  });
}
