import { useEffect, useState, type FormEvent } from 'react';
import { X, Truck, MapPin, CheckCircle2 } from 'lucide-react';
import { createOrderRecord } from '../lib/marketData';
import {
  calculateDiscountedPrice,
  DELIVERY_RATE_PER_KM,
  formatINR,
  type CropWithFarmer,
  type DeliveryType,
  type Profile,
} from '../types/database';
import { CropImage } from './CropImage';

interface OrderModalProps {
  crop: CropWithFarmer;
  buyer: Profile;
  onClose: () => void;
  onOrderPlaced: () => void;
  onViewMyOrders: () => void;
}

export function OrderModal({
  crop,
  buyer,
  onClose,
  onOrderPlaced,
  onViewMyOrders,
}: OrderModalProps) {
  const [quantityKg, setQuantityKg] = useState<string>('1');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('pickup');
  const [distanceKm, setDistanceKm] = useState<string>('5');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderConfirmedId, setOrderConfirmedId] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const unitPrice = calculateDiscountedPrice(
    crop.price_per_kg,
    crop.discount_percent
  );
  const parsedQty = Math.max(0, Number(quantityKg) || 0);
  const parsedDistance =
    deliveryType === 'farmer_delivery' ? Math.max(0, Number(distanceKm) || 0) : 0;

  const cropSubtotal = Math.round(unitPrice * parsedQty * 100) / 100;
  const deliveryFee =
    deliveryType === 'farmer_delivery'
      ? Math.round(parsedDistance * DELIVERY_RATE_PER_KM * 100) / 100
      : 0;
  const grandTotal = Math.round((cropSubtotal + deliveryFee) * 100) / 100;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setError('Please enter a valid quantity in kg.');
      return;
    }

    if (parsedQty > crop.quantity_kg) {
      setError(`Only ${crop.quantity_kg} kg is currently available from this farmer.`);
      return;
    }

    if (deliveryType === 'farmer_delivery') {
      if (!Number.isFinite(parsedDistance) || parsedDistance <= 0) {
        setError('Please enter the delivery distance in km.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const orderId = await createOrderRecord({
        crop_id: crop.id,
        buyer_id: buyer.id,
        farmer_id: crop.farmer_id,
        quantity_kg: parsedQty,
        delivery_type: deliveryType,
        distance_km: deliveryType === 'farmer_delivery' ? parsedDistance : 0,
        delivery_charge: deliveryFee,
        total_price: grandTotal,
      });

      setOrderConfirmedId(orderId);
      onOrderPlaced();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to place order.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1B13]/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#DCE3D8] rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-4 border-b border-[#EAEFEA] flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <h2
            id="order-modal-title"
            className="font-display text-xl font-bold text-[#18221B]"
          >
            {orderConfirmedId ? 'Order Placed' : 'Place Crop Order'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order modal"
            className="p-2 rounded-lg text-[#526056] hover:text-[#18221B] hover:bg-[#F1F4EF]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {orderConfirmedId ? (
          <div className="p-6 sm:p-8 space-y-6 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#E8F5EC] text-[#155733] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-2xl font-bold text-[#18221B]">
                Request sent to {crop.farmer?.full_name || 'the farmer'}
              </h3>
              <p className="text-sm text-[#526056]">
                Your order for <strong>{parsedQty} kg</strong> of{' '}
                <strong>{crop.crop_name}</strong> ({formatINR(grandTotal)}) is now{' '}
                <strong>Pending</strong>. You can track or cancel it anytime in My Orders.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 px-4 border border-[#CFD8CB] text-sm font-semibold text-[#18221B] rounded-lg hover:bg-[#F6F7F4]"
              >
                Continue Browsing
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewMyOrders();
                }}
                className="flex-1 py-2.5 px-4 bg-[#1B5E3A] hover:bg-[#14472C] text-white text-sm font-semibold rounded-lg"
              >
                Go to My Orders
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <div className="flex items-center gap-4 pb-4 border-b border-[#EAEFEA]">
              <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#EFF3EC] shrink-0">
                <CropImage
                  src={crop.photo_url}
                  alt={crop.crop_name}
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-[#18221B] truncate">
                  {crop.crop_name}
                </h3>
                <p className="text-xs text-[#526056] truncate">
                  Farmer: {crop.farmer?.full_name || 'Local Farmer'} ·{' '}
                  {crop.farmer?.village}, {crop.farmer?.district}
                </p>
                <div className="mt-1 flex items-baseline gap-2 text-sm tabular-nums">
                  <span className="font-bold text-[#1B5E3A]">
                    {formatINR(unitPrice)}/kg
                  </span>
                  {crop.discount_percent > 0 && (
                    <span className="text-xs text-[#7A877D] line-through">
                      {formatINR(crop.price_per_kg)}
                    </span>
                  )}
                  <span className="text-xs text-[#526056]">
                    · {crop.quantity_kg} kg available
                  </span>
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-[#FCEAEA] border border-[#F2C2C2] text-sm text-[#9B2226]"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="order-qty"
                className="block text-sm font-medium text-[#2A382E] mb-1.5"
              >
                Required Quantity (kg)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="order-qty"
                  type="number"
                  min="0.5"
                  max={crop.quantity_kg}
                  step="0.5"
                  required
                  value={quantityKg}
                  onChange={(e) => setQuantityKg(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm tabular-nums bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                />
                <span className="text-xs text-[#526056] whitespace-nowrap">
                  Max {crop.quantity_kg} kg
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="block text-sm font-medium text-[#2A382E]">
                Delivery Option
              </span>

              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  deliveryType === 'pickup'
                    ? 'border-[#1B5E3A] bg-[#F2F8F4]'
                    : 'border-[#DCE3D8] bg-white hover:border-[#B6C4B1]'
                }`}
              >
                <input
                  type="radio"
                  name="delivery_type"
                  value="pickup"
                  checked={deliveryType === 'pickup'}
                  onChange={() => setDeliveryType('pickup')}
                  className="mt-1 accent-[#1B5E3A]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#18221B] inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#1B5E3A]" aria-hidden="true" />
                      Self Pickup by User
                    </span>
                    <span className="text-sm font-bold text-[#1B5E3A] tabular-nums">
                      ₹0
                    </span>
                  </div>
                  <p className="text-xs text-[#526056] mt-0.5">
                    Collect directly from {crop.farmer?.village || 'the farm'} (PIN {crop.farmer?.pincode}).
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  deliveryType === 'farmer_delivery'
                    ? 'border-[#1B5E3A] bg-[#F2F8F4]'
                    : 'border-[#DCE3D8] bg-white hover:border-[#B6C4B1]'
                }`}
              >
                <input
                  type="radio"
                  name="delivery_type"
                  value="farmer_delivery"
                  checked={deliveryType === 'farmer_delivery'}
                  onChange={() => setDeliveryType('farmer_delivery')}
                  className="mt-1 accent-[#1B5E3A]"
                />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#18221B] inline-flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-[#8C5A2B]" aria-hidden="true" />
                      Delivery by Farmer
                    </span>
                    <span className="text-xs font-semibold text-[#8C5A2B] tabular-nums">
                      ₹{DELIVERY_RATE_PER_KM} / km
                    </span>
                  </div>
                  <p className="text-xs text-[#526056]">
                    Farmer delivers to your address at ₹10 per km distance.
                  </p>

                  {deliveryType === 'farmer_delivery' && (
                    <div className="pt-2">
                      <label
                        htmlFor="delivery-distance"
                        className="block text-xs font-semibold text-[#2A382E] mb-1"
                      >
                        Distance from Farm (km)
                      </label>
                      <input
                        id="delivery-distance"
                        type="number"
                        min="1"
                        step="0.5"
                        required
                        value={distanceKm}
                        onChange={(e) => setDistanceKm(e.target.value)}
                        placeholder="Enter km distance"
                        className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                      />
                    </div>
                  )}
                </div>
              </label>
            </div>

            <div className="bg-[#F4F6F1] border border-[#DFE5DC] rounded-xl p-4 space-y-2.5 text-sm tabular-nums">
              <div className="flex items-center justify-between text-[#425046]">
                <span>
                  Crop Subtotal ({parsedQty} kg × {formatINR(unitPrice)})
                </span>
                <span className="font-medium text-[#18221B]">
                  {formatINR(cropSubtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#425046]">
                <span>
                  Delivery Fee{' '}
                  {deliveryType === 'farmer_delivery'
                    ? `(${parsedDistance} km × ₹${DELIVERY_RATE_PER_KM})`
                    : '(Self Pickup)'}
                </span>
                <span className="font-medium text-[#18221B]">
                  {formatINR(deliveryFee)}
                </span>
              </div>
              <div className="pt-2.5 border-t border-[#D7E0D3] flex items-center justify-between text-base font-bold text-[#18221B]">
                <span>Grand Total</span>
                <span className="text-[#1B5E3A]">{formatINR(grandTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 bg-[#1B5E3A] hover:bg-[#14472C] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {submitting ? 'Placing Order...' : `Confirm Order · ${formatINR(grandTotal)}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
