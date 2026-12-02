"""Cargo-to-flight matching & volumetric weight engine for BellyConnect.

NOTE: Operates exclusively on simulated airline belly-hold capacity feeds.
Designed with a clean adapter boundary so an authorized airline / cargo partner
API (e.g. NDC / Cargo-IMP / REST feed) can replace the simulated capacity source.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional


DEFAULT_VOLUMETRIC_DIVISOR = 5000.0  # Standard air cargo cm^3 / 5000 = kg


def compute_volumetric_weight(
    length_cm: float,
    width_cm: float,
    height_cm: float,
    packages: int = 1,
    divisor: float = DEFAULT_VOLUMETRIC_DIVISOR,
) -> float:
    """Compute volumetric weight in kg for N identical packages."""
    if divisor <= 0:
        divisor = DEFAULT_VOLUMETRIC_DIVISOR
    volume_cm3 = max(0.0, float(length_cm)) * max(0.0, float(width_cm)) * max(0.0, float(height_cm))
    return round((volume_cm3 / divisor) * max(1, int(packages)), 2)


def compute_volume_cbm(
    length_cm: float,
    width_cm: float,
    height_cm: float,
    packages: int = 1,
) -> float:
    """Compute total volume in cubic meters (CBM)."""
    volume_cm3 = max(0.0, float(length_cm)) * max(0.0, float(width_cm)) * max(0.0, float(height_cm))
    return round((volume_cm3 / 1_000_000.0) * max(1, int(packages)), 3)


def compute_chargeable_weight(actual_kg: float, volumetric_kg: float) -> float:
    """Air cargo chargeable weight is max(actual, volumetric)."""
    return round(max(float(actual_kg), float(volumetric_kg)), 2)


def calculate_indicative_quote(
    chargeable_kg: float,
    base_rate_per_kg: float,
    hub_handling_per_kg: float,
    delivery_preference: str = "Standard",
    distance_factor: float = 1.0,
) -> Dict[str, Any]:
    """Calculate indicative SME shipping quote (marked as simulated demo pricing)."""
    pref = (delivery_preference or "Standard").strip().lower()
    multiplier = 1.0
    transit_window = "24–36 hours"
    if "express" in pref or "priority" in pref:
        multiplier = 1.18
        transit_window = "18–24 hours"
    elif "economy" in pref:
        multiplier = 0.90
        transit_window = "36–48 hours"

    effective_rate = round(base_rate_per_kg * multiplier * distance_factor, 2)
    freight_cost = round(chargeable_kg * effective_rate, 2)
    handling_fee = round(chargeable_kg * hub_handling_per_kg, 2)
    subtotal = round(freight_cost + handling_fee, 2)
    gst_amount = round(subtotal * 0.18, 2)
    total_with_gst = round(subtotal + gst_amount, 2)

    return {
        "chargeable_weight_kg": chargeable_kg,
        "indicative_rate_per_kg": effective_rate,
        "freight_cost": freight_cost,
        "hub_handling_fee": handling_fee,
        "subtotal_before_gst": subtotal,
        "gst_18_percent": gst_amount,
        "total_estimated_cost": total_with_gst,
        "transit_window": transit_window,
        "pricing_disclaimer": "Indicative demo values — simulated air-cargo tariff",
    }


def _parse_iso(ts: str) -> Optional[datetime]:
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00"))
    except Exception:
        return None


def match_flights_for_cargo(
    flights: List[Dict[str, Any]],
    origin_code: str,
    destination_code: str,
    total_weight_kg: float,
    total_volume_cbm: float,
    delivery_preference: str = "Standard",
    deadline_hours: int = 36,
    base_rate_per_kg: float = 45.0,
) -> List[Dict[str, Any]]:
    """
    Match cargo (single shipment or aggregated consolidation batch) against
    simulated passenger flight belly-hold capacity.
    """
    origin_code = origin_code.upper().strip()
    destination_code = destination_code.upper().strip()

    direct_matches: List[Dict[str, Any]] = []
    connecting_matches: List[Dict[str, Any]] = []

    for f in flights:
        avail_w = float(f.get("available_weight_kg", 0))
        avail_v = float(f.get("available_volume_cbm", 0))
        fits_weight = avail_w >= total_weight_kg
        fits_volume = avail_v >= total_volume_cbm

        if f.get("origin_code") == origin_code and f.get("destination_code") == destination_code:
            score = 0
            reasons: List[str] = []
            if fits_weight and fits_volume:
                score += 65
                reasons.append(
                    f"Fits weight ({total_weight_kg:.0f}/{avail_w:.0f} kg) & volume ({total_volume_cbm:.2f}/{avail_v:.2f} m³)"
                )
            elif fits_weight:
                score += 20
                reasons.append("Weight fits, volume exceeds remaining belly space")
            else:
                reasons.append("Insufficient remaining belly weight capacity")

            util_after = ((float(f.get("total_weight_kg", 1000)) - avail_w + total_weight_kg) / max(1.0, float(f.get("total_weight_kg", 1000)))) * 100
            if 40 <= util_after <= 92:
                score += 18
                reasons.append("Optimal load-factor utilization")
            elif util_after < 40:
                score += 12
                reasons.append("Ample spare belly capacity")

            dep_dt = _parse_iso(f.get("departure_time", ""))
            arr_dt = _parse_iso(f.get("arrival_time", ""))
            flight_hours = 2.5
            if dep_dt and arr_dt:
                flight_hours = max(1.0, (arr_dt - dep_dt).total_seconds() / 3600.0)

            service_type = "Direct Belly Express" if "express" in (delivery_preference or "").lower() else "Direct Belly Standard"
            est_total_hours = round(flight_hours + (14 if "Express" in service_type else 20), 0)
            if est_total_hours <= deadline_hours:
                score += 17
                reasons.append(f"Meets {deadline_hours}h delivery SLA (~{int(est_total_hours)}–{int(est_total_hours + 8)}h door-to-door)")
            else:
                reasons.append(f"Exceeds {deadline_hours}h SLA target")

            flight_rate = float(f.get("indicative_sell_rate_kg", base_rate_per_kg))
            if "express" in (delivery_preference or "").lower():
                flight_rate = round(flight_rate * 1.15, 2)
            elif "economy" in (delivery_preference or "").lower():
                flight_rate = round(flight_rate * 0.92, 2)

            direct_matches.append({
                "match_id": f"MATCH-{f['flight_number']}",
                "route_type": "Direct Passenger Belly",
                "service_type": service_type,
                "flight_id": f["id"],
                "flight_number": f["flight_number"],
                "airline": f["airline"],
                "aircraft_type": f.get("aircraft_type", "A320neo"),
                "origin_code": origin_code,
                "destination_code": destination_code,
                "via_code": None,
                "departure_time": f["departure_time"],
                "arrival_time": f["arrival_time"],
                "available_weight_kg": avail_w,
                "available_volume_cbm": avail_v,
                "fits_capacity": fits_weight and fits_volume,
                "match_score": min(99, score),
                "indicative_rate_per_kg": flight_rate,
                "estimated_freight_cost": round(flight_rate * total_weight_kg, 2),
                "estimated_transit_label": f"{int(est_total_hours)}–{int(est_total_hours + 8)} hours",
                "reasons": reasons,
                "is_simulated": True,
            })

    # If needed or to offer an Economy 1-stop option via a gateway hub (BLR / HYD / NAG / BOM)
    gateways = ["BLR", "HYD", "NAG", "BOM"]
    for gw in gateways:
        if gw in (origin_code, destination_code):
            continue
        leg1 = next(
            (
                f for f in flights
                if f.get("origin_code") == origin_code
                and f.get("destination_code") == gw
                and float(f.get("available_weight_kg", 0)) >= total_weight_kg
                and float(f.get("available_volume_cbm", 0)) >= total_volume_cbm
            ),
            None,
        )
        leg2 = next(
            (
                f for f in flights
                if f.get("origin_code") == gw
                and f.get("destination_code") == destination_code
                and float(f.get("available_weight_kg", 0)) >= total_weight_kg
                and float(f.get("available_volume_cbm", 0)) >= total_volume_cbm
            ),
            None,
        )
        if leg1 and leg2:
            rate = round(base_rate_per_kg * 0.91, 2)
            connecting_matches.append({
                "match_id": f"MATCH-{leg1['flight_number']}-{leg2['flight_number']}",
                "route_type": f"1-Stop Hub Transfer via {gw}",
                "service_type": "Consolidated Economy",
                "flight_id": leg1["id"],
                "flight_number": f"{leg1['flight_number']} → {leg2['flight_number']}",
                "airline": leg1["airline"],
                "aircraft_type": leg1.get("aircraft_type", "A320neo"),
                "origin_code": origin_code,
                "destination_code": destination_code,
                "via_code": gw,
                "departure_time": leg1["departure_time"],
                "arrival_time": leg2["arrival_time"],
                "available_weight_kg": min(float(leg1["available_weight_kg"]), float(leg2["available_weight_kg"])),
                "available_volume_cbm": min(float(leg1["available_volume_cbm"]), float(leg2["available_volume_cbm"])),
                "fits_capacity": True,
                "match_score": 76,
                "indicative_rate_per_kg": rate,
                "estimated_freight_cost": round(rate * total_weight_kg, 2),
                "estimated_transit_label": "34–46 hours",
                "reasons": [
                    f"Connects via {gw} gateway hub with available belly space",
                    "Cost-optimized consolidated economy routing",
                ],
                "is_simulated": True,
            })

    combined = sorted(direct_matches, key=lambda x: (x["fits_capacity"], x["match_score"]), reverse=True)
    if len(combined) < 3 and connecting_matches:
        combined.extend(connecting_matches[:2])
    return combined
