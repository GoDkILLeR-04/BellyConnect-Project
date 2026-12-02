// Centralized state store, REST API client, and formatting helpers

export const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: "overview", section: "Operations" },
  { id: "book", label: "Book a Shipment", icon: "book", section: "Operations" },
  { id: "shipments", label: "My Shipments", icon: "shipments", section: "Operations" },
  { id: "hubs", label: "Cargo Hubs", icon: "hubs", section: "Network & Capacity" },
  { id: "flights", label: "Flight Capacity", icon: "flights", section: "Network & Capacity" },
  { id: "consolidation", label: "Consolidation", icon: "consolidation", section: "Network & Capacity" },
  { id: "tracking", label: "Tracking", icon: "tracking", section: "Visibility & Strategy" },
  { id: "analytics", label: "Analytics", icon: "analytics", section: "Visibility & Strategy" },
  { id: "settings", label: "Settings", icon: "settings", section: "Visibility & Strategy" },
];

export const ROLES = [
  { id: "sme", label: "SME", fullName: "SME Customer", defaultView: "overview" },
  { id: "hub", label: "Hub Ops", fullName: "Hub Operator", defaultView: "consolidation" },
  { id: "admin", label: "Admin", fullName: "Admin / Ops Manager", defaultView: "analytics" },
];

const listeners = new Set();

export const store = {
  data: null,
  role: localStorage.getItem("bc_role") || "sme",
  route: localStorage.getItem("bc_route") || "overview",
  searchQuery: "",
  selectedShipmentId: "BC-2026-1024",
  selectedHubCode: "CJB",
  activeHubOpsCode: "CJB",
  loading: false,
  sidebarOpen: false,
  // Transient UI state for booking wizard & filters
  booking: {
    step: 1,
    origin_code: "CJB",
    destination_code: "DEL",
    pickup_address: "Plot 42, SIDCO Industrial Estate, Kurichi, Coimbatore 641021",
    delivery_address: "Okhla Industrial Estate Phase III, Plot 112, New Delhi 110020",
    cargo_category: "Auto parts",
    packages: 4,
    actual_weight_kg: 100,
    length_cm: 55,
    width_cm: 45,
    height_cm: 35,
    declared_value_inr: 165000,
    pickup_date: "2026-12-03",
    delivery_preference: "Standard",
    notes: "Precision machined auto components — handle upright",
    quoteResult: null,
    selectedRoute: null,
    paymentMethod: "Corporate B2B Credit",
    confirmedShipment: null,
  },
  shipmentFilters: {
    search: "",
    status: "ALL",
    origin: "ALL",
    destination: "ALL",
    category: "ALL",
    sortKey: "created_at",
    sortDir: "desc",
  },
  analyticsFilters: {
    range: "30d",
    origin: "ALL",
    destination: "ALL",
    category: "ALL",
  },
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify() {
  for (const fn of listeners) fn(store);
}

export function setRole(roleId) {
  store.role = roleId;
  localStorage.setItem("bc_role", roleId);
  notify();
}

export function navigate(routeId, extra = {}) {
  store.route = routeId;
  localStorage.setItem("bc_route", routeId);
  store.sidebarOpen = false;
  if (extra.shipmentId) store.selectedShipmentId = extra.shipmentId;
  if (extra.hubCode) store.selectedHubCode = extra.hubCode;
  notify();
}

export function showToast(message, type = "info") {
  const root = document.getElementById("toast-root");
  if (!root) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, 3800);
}

export function openModal({ title, bodyHtml, footerHtml = "", maxWidth = "680px" }) {
  const root = document.getElementById("modal-root");
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" id="bc-modal-backdrop">
      <div class="modal-panel" style="max-width:${maxWidth}">
        <div class="modal-header">
          <h3 class="card-title">${escapeHtml(title)}</h3>
          <button class="btn btn-ghost btn-sm" id="bc-modal-close" aria-label="Close modal">✕</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ""}
      </div>
    </div>
  `;
  const close = () => { root.innerHTML = ""; };
  document.getElementById("bc-modal-close")?.addEventListener("click", close);
  document.getElementById("bc-modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "bc-modal-backdrop") close();
  });
  return close;
}

export function closeModal() {
  const root = document.getElementById("modal-root");
  if (root) root.innerHTML = "";
}

export async function apiFetch(url, options = {}, { autoNotify = true } = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  if (json.state) {
    store.data = json.state;
    if (autoNotify) notify();
  }
  return json;
}

export async function loadInitialState() {
  store.loading = true;
  notify();
  try {
    const res = await fetch("/api/state");
    const data = await res.json();
    store.data = data;
    if (!data.shipments.some((s) => s.id === store.selectedShipmentId) && data.shipments.length) {
      store.selectedShipmentId = data.shipments[0].id;
    }
  } catch (err) {
    showToast(`Failed to connect to BellyConnect backend: ${err.message}`, "error");
  } finally {
    store.loading = false;
    notify();
  }
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function formatINR(num) {
  const val = Number(num || 0);
  return "₹" + val.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

export function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatTimeShort(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
}

export function statusBadge(status) {
  const map = {
    "Booking Confirmed": "badge-slate",
    "Pickup Scheduled": "badge-slate",
    "Received at Origin Hub": "badge-sky",
    "Consolidated": "badge-indigo",
    "Flight Booked": "badge-indigo",
    "Manifest Ready": "badge-amber",
    "Loaded on Aircraft": "badge-amber",
    "In Transit": "badge-sky",
    "Arrived at Destination": "badge-indigo",
    "Out for Delivery": "badge-sky",
    "Delivered": "badge-emerald",
  };
  const cls = map[status] || "badge-slate";
  return `<span class="badge ${cls}">${escapeHtml(status)}</span>`;
}

export function getActiveUser() {
  const users = store.data?.users || [];
  return users.find((u) => u.role === store.role) || users[0] || {
    name: "Demo User",
    role: store.role,
    title: "Operations",
    hub_code: "CJB",
  };
}
