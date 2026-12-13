export type UserRole = 'farmer' | 'buyer';

export type DeliveryType = 'pickup' | 'farmer_delivery';

export type OrderStatus = 'pending' | 'confirmed' | 'cancelled';

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  phone: string;
  village: string;
  district: string;
  state: string;
  pincode: string;
  created_at?: string;
}

export interface Crop {
  id: string;
  farmer_id: string;
  crop_name: string;
  photo_url: string | null;
  quantity_kg: number;
  price_per_kg: number;
  discount_percent: number;
  created_at?: string;
}

export interface Order {
  id: string;
  crop_id: string;
  buyer_id: string;
  farmer_id: string;
  quantity_kg: number;
  delivery_type: DeliveryType;
  distance_km: number;
  delivery_charge: number;
  total_price: number;
  status: OrderStatus;
  created_at?: string;
}

export interface CropWithFarmer extends Crop {
  farmer: Profile | null;
}

export interface OrderWithDetails extends Order {
  crop: Crop | null;
  buyer: Profile | null;
  farmer: Profile | null;
}

export interface LocationMatch {
  score: number;
  label: string | null;
}

export interface CropQualityAnalysis {
  detectedCropName: string;
  qualityGrade: string;
  freshnessScore: number;
  visualObservations: string[];
  recommendedPriceMin: number;
  recommendedPriceMax: number;
  suggestedPricePerKg: number;
  pricingRationale: string;
}

export const DELIVERY_RATE_PER_KM = 10;

export function calculateDiscountedPrice(
  pricePerKg: number,
  discountPercent: number | null | undefined
): number {
  const safePrice = Number(pricePerKg) || 0;
  const safeDiscount = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  const finalPrice = safePrice * (1 - safeDiscount / 100);
  return Math.round(finalPrice * 100) / 100;
}

export function formatINR(amount: number): string {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const normalized = normalizePhoneForWhatsApp(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function computeLocationMatch(
  farmer: Profile | null | undefined,
  buyer: Profile | null | undefined
): LocationMatch {
  if (!farmer || !buyer) {
    return { score: 0, label: null };
  }

  const fPin = (farmer.pincode || '').trim();
  const bPin = (buyer.pincode || '').trim();
  const fVillage = (farmer.village || '').trim().toLowerCase();
  const bVillage = (buyer.village || '').trim().toLowerCase();
  const fDistrict = (farmer.district || '').trim().toLowerCase();
  const bDistrict = (buyer.district || '').trim().toLowerCase();
  const fState = (farmer.state || '').trim().toLowerCase();
  const bState = (buyer.state || '').trim().toLowerCase();

  if (fPin && bPin && fPin === bPin) {
    if (fVillage && bVillage && fVillage === bVillage) {
      return { score: 100, label: 'Same Village & PIN' };
    }
    return { score: 90, label: 'Same PIN Code' };
  }

  if (fVillage && bVillage && fVillage === bVillage && fDistrict === bDistrict) {
    return { score: 85, label: 'Same Village' };
  }

  if (fPin.length >= 3 && bPin.length >= 3 && fPin.slice(0, 3) === bPin.slice(0, 3)) {
    return { score: 70, label: 'Nearby PIN Area' };
  }

  if (fDistrict && bDistrict && fDistrict === bDistrict) {
    return { score: 50, label: 'Same District' };
  }

  if (fState && bState && fState === bState) {
    return { score: 25, label: 'Same State' };
  }

  return { score: 0, label: null };
}
