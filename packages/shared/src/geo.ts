import {
  DEFAULT_DELIVERY_HANDLING_MINUTES,
  DEFAULT_DELIVERY_SPEED_KMH,
} from "@twiggy/contracts";

const EARTH_RADIUS_KM = 6371.0;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

export function calculateTravelMinutes(
  distanceKm: number,
  speedKmh: number = DEFAULT_DELIVERY_SPEED_KMH,
): number {
  if (distanceKm <= 0) return 0;
  return Math.ceil((distanceKm / speedKmh) * 60);
}

export function formatDeliveryEtaFormula(
  speedKmh: number = DEFAULT_DELIVERY_SPEED_KMH,
  handlingMinutes: number = DEFAULT_DELIVERY_HANDLING_MINUTES,
): string {
  const base = `prep_minutes + ceil((haversineKm / ${speedKmh}) * 60)`;
  return handlingMinutes > 0 ? `${base} + ${handlingMinutes}m_handling` : base;
}

/**
 * Deterministic delivery ETA formula shared by REST discovery filters, menu display,
 * delivery estimator, MCP search_restaurants, cart preview, and order placement:
 *   ETA = PreparationTime + TravelTime (+ optional fixed handling allowance)
 */
export function calculateDeliveryEtaMinutes(
  prepMinutes: number,
  userLat: number,
  userLng: number,
  restLat: number,
  restLng: number,
  speedKmh: number = DEFAULT_DELIVERY_SPEED_KMH,
  handlingMinutes: number = DEFAULT_DELIVERY_HANDLING_MINUTES,
): {
  distanceKm: number;
  travelMinutes: number;
  handlingMinutes: number;
  etaMinutes: number;
} {
  const safePrep = Math.max(0, Math.round(prepMinutes));
  const safeHandling = Math.max(0, Math.round(handlingMinutes));
  const distanceKm = Number(haversineKm(userLat, userLng, restLat, restLng).toFixed(2));
  const travelMinutes = calculateTravelMinutes(distanceKm, speedKmh);
  return {
    distanceKm,
    travelMinutes,
    handlingMinutes: safeHandling,
    etaMinutes: safePrep + travelMinutes + safeHandling,
  };
}
