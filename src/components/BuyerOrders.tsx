import { useCallback, useEffect, useState } from 'react';
import { Phone, Truck, MapPin, RefreshCw, ArrowLeft } from 'lucide-react';
import { fetchBuyerOrders, updateOrderStatus } from '../lib/marketData';
import {
  formatINR,
  type OrderWithDetails,
  type Profile,
} from '../types/database';
import { CropImage } from './CropImage';
import { StatusBadge } from './StatusBadge';

interface BuyerOrdersProps {
  buyerProfile: Profile;
  onBrowseMarketplace: () => void;
}

export function BuyerOrders({
  buyerProfile,
  onBrowseMarketplace,
}: BuyerOrdersProps) {
  const [orders, setOrders] = useState<OrderWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBuyerOrders(buyerProfile);
      setOrders(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load your orders.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [buyerProfile]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleCancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    setError(null);
    try {
      await updateOrderStatus({
        orderId,
        actorId: buyerProfile.id,
        actorRole: 'buyer',
        status: 'cancelled',
      });

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'cancelled' } : o))
      );
      setConfirmCancelId(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to cancel order.';
      setError(msg);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DFE5DC] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#1B5E3A]">Order History</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#18221B]">
            My Orders
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBrowseMarketplace}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#18221B] bg-white border border-[#CFD8CB] hover:bg-[#F1F4EF] rounded-lg whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Marketplace</span>
          </button>
          <button
            type="button"
            onClick={fetchOrders}
            aria-label="Refresh orders"
            className="p-2 rounded-lg bg-white border border-[#CFD8CB] text-[#4C5B50] hover:text-[#18221B]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#FCEAEA] border border-[#F2C2C2] text-sm text-[#9B2226]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white border border-[#DCE3D8] rounded-xl h-32 animate-pulse"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-[#DCE3D8] rounded-xl p-10 text-center space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[#18221B]">
              You have not placed any orders yet
            </h2>
            <p className="text-sm text-[#526056]">
              Explore crops from farmers near PIN {buyerProfile.pincode} and place your first direct order.
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseMarketplace}
            className="px-5 py-2.5 bg-[#1B5E3A] hover:bg-[#14472C] text-white text-sm font-semibold rounded-lg"
          >
            Browse Crops
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const cropSubtotal = Math.max(0, order.total_price - order.delivery_charge);

            return (
              <article
                key={order.id}
                className="bg-white border border-[#DCE3D8] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <div className="w-24 h-20 rounded-lg overflow-hidden bg-[#EFF3EC] shrink-0">
                    <CropImage
                      src={order.crop?.photo_url}
                      alt={order.crop?.crop_name || 'Ordered Crop'}
                      className="w-full h-full"
                    />
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <StatusBadge status={order.status} />
                      <h2 className="text-base font-semibold text-[#18221B]">
                        {order.crop?.crop_name || 'Crop Listing'}
                      </h2>
                      <span className="text-sm font-medium text-[#526056] tabular-nums">
                        · {order.quantity_kg} kg
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#425046]">
                      <span>
                        Farmer: <strong className="text-[#18221B]">{order.farmer?.full_name || 'Farmer'}</strong>
                      </span>
                      {order.farmer?.phone && (
                        <a
                          href={`tel:${order.farmer.phone}`}
                          className="inline-flex items-center gap-1 font-medium text-[#1B5E3A] hover:underline tabular-nums"
                        >
                          <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{order.farmer.phone}</span>
                        </a>
                      )}
                      {order.farmer?.village && (
                        <span className="inline-flex items-center gap-1 text-[#526056]">
                          <MapPin className="w-3.5 h-3.5 text-[#8C5A2B]" aria-hidden="true" />
                          <span>
                            {order.farmer.village}, {order.farmer.district} · PIN {order.farmer.pincode}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-[#526056] flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5 text-[#8C5A2B]" aria-hidden="true" />
                        <span>
                          {order.delivery_type === 'farmer_delivery'
                            ? `Delivery by Farmer (${order.distance_km} km)`
                            : 'Self Pickup'}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Crop: {formatINR(cropSubtotal)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Delivery: {formatINR(order.delivery_charge)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between md:justify-end gap-4 pt-4 md:pt-0 border-t md:border-t-0 border-[#EAEFEA] shrink-0">
                  <div className="text-left md:text-right tabular-nums">
                    <div className="text-xs text-[#526056]">Grand Total</div>
                    <div className="text-xl font-bold text-[#18221B]">
                      {formatINR(order.total_price)}
                    </div>
                  </div>

                  {order.status === 'pending' && (
                    <div className="shrink-0">
                      {confirmCancelId === order.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="px-3 py-2 text-xs font-medium text-[#4C5B50] hover:text-[#18221B]"
                          >
                            Keep
                          </button>
                          <button
                            type="button"
                            disabled={cancellingId === order.id}
                            onClick={() => handleCancelOrder(order.id)}
                            className="px-3.5 py-2 text-xs font-semibold bg-[#9B2226] hover:bg-[#7A1B1E] disabled:opacity-60 text-white rounded-lg whitespace-nowrap"
                          >
                            {cancellingId === order.id ? 'Cancelling...' : 'Confirm Cancel'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(order.id)}
                          className="px-4 py-2 text-xs font-semibold text-[#9B2226] bg-[#FCEAEA] hover:bg-[#F7D7D7] rounded-lg transition-colors whitespace-nowrap"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
