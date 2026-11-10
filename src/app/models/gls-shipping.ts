/** Shared shape used by the live GLS checkout integration and API payload. */
export type GlsShippingMethod = 'gls-home-delivery' | 'gls-parcel-shop' | 'gls-parcel-locker';
export type GlsPointType = 'parcel-shop' | 'parcel-locker';

export interface GlsDeliveryPoint {
  provider: 'gls';
  id: string;
  name: string;
  type: GlsPointType;
  countryCode: 'HU';
  zipCode: string;
  city: string;
  address: string;
}

/** Snapshot to persist in Order.checkoutPayload.shipping after server validation. */
export interface GlsShippingSnapshot {
  schemaVersion: 1;
  provider: 'gls';
  method: GlsShippingMethod;
  deliveryPoint?: GlsDeliveryPoint;
  productWeightGrams: number;
  parcels: Array<{ grossWeightGrams: number; variantQuantities: Record<string, number> }>;
  shippingCostHuf: number;
  paymentFeeHuf: number;
  tariffVersion: string;
}

export const GLS_PREPARATION_STATUS = Object.freeze({
  enabled: true,
  reason: 'A GLS szállítás a szerveroldali díj- és pontellenőrzéssel aktív.',
} as const);

const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;

const requiredText = (value: unknown, maxLength: number): string | null => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text.length > 0 && text.length <= maxLength && !/[\u0000-\u001f\u007f]/.test(text)
    ? text : null;
};

/** Normalize a point received from the official public GLS directory. */
export function normalizeGlsDeliveryPoint(value: unknown): GlsDeliveryPoint | null {
  const point = record(value);
  const contact = record(point?.['contact']);
  if (!point || !contact) return null;
  const id = requiredText(point['id'], 150);
  const name = requiredText(point['name'], 250);
  const zipCode = requiredText(contact['postalCode'], 4);
  const city = requiredText(contact['city'], 150);
  const address = requiredText(contact['address'], 300);
  const type = point['type'];
  if (!id || !name || !zipCode || !/^\d{4}$/.test(zipCode) || !city || !address ||
      contact['countryCode'] !== 'HU' || (type !== 'parcel-shop' && type !== 'parcel-locker')) {
    return null;
  }
  return { provider: 'gls', id, name, type, countryCode: 'HU', zipCode, city, address };
}

export function isGlsPointCompatible(method: GlsShippingMethod, point: GlsDeliveryPoint): boolean {
  return (method === 'gls-parcel-shop' && point.type === 'parcel-shop') ||
    (method === 'gls-parcel-locker' && point.type === 'parcel-locker');
}
