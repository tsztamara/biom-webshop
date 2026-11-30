/** MPL CS/PP limits differ from GLS pickup limits. PM keeps its separate limit. */
export const MPL_PICKUP_MAX_KG = 20;

export function shippingWeightLimit(method: string, carrier: string): number | null {
  if (method === 'pickup') return null;
  if (method === 'home-delivery') return carrier === 'gls' ? 27 : 30;
  if (method === 'parcel-locker' && carrier === 'mpl') return MPL_PICKUP_MAX_KG;
  return 30;
}
