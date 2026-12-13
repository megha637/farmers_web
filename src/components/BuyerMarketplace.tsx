import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Phone,
  MessageCircle,
  ShoppingBag,
  RefreshCw,
  X,
} from 'lucide-react';
import { fetchMarketplaceCrops } from '../lib/marketData';
import {
  buildWhatsAppLink,
  calculateDiscountedPrice,
  computeLocationMatch,
  formatINR,
  type CropWithFarmer,
  type Profile,
} from '../types/database';
import { CropImage } from './CropImage';
import { OrderModal } from './OrderModal';

interface BuyerMarketplaceProps {
  buyerProfile: Profile | null;
  onNavigateToOrders: () => void;
  onRequireBuyerSignIn: (cropName: string) => void;
  onSellCropsClick: () => void;
}

type SortOption = 'closest' | 'price-low' | 'newest';

export function BuyerMarketplace({
  buyerProfile,
  onNavigateToOrders,
  onRequireBuyerSignIn,
  onSellCropsClick,
}: BuyerMarketplaceProps) {
  const [crops, setCrops] = useState<CropWithFarmer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [pincodeFilter, setPincodeFilter] = useState('');
  const [villageFilter, setVillageFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('closest');

  const [selectedCrop, setSelectedCrop] = useState<CropWithFarmer | null>(null);

  const fetchMarketplace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMarketplaceCrops();
      setCrops(data);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to load available crops.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMarketplace();
  }, [fetchMarketplace]);

  const hasActiveFilters = Boolean(
    query.trim() ||
      pincodeFilter.trim() ||
      villageFilter.trim() ||
      districtFilter.trim() ||
      stateFilter.trim()
  );

  const clearFilters = () => {
    setQuery('');
    setPincodeFilter('');
    setVillageFilter('');
    setDistrictFilter('');
    setStateFilter('');
  };

  const filterNearMyLocation = () => {
    if (!buyerProfile) return;
    if (buyerProfile.pincode) {
      setPincodeFilter(buyerProfile.pincode);
    } else if (buyerProfile.village) {
      setVillageFilter(buyerProfile.village);
    }
    setSortBy('closest');
  };

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pinQ = pincodeFilter.trim().toLowerCase();
    const villQ = villageFilter.trim().toLowerCase();
    const distQ = districtFilter.trim().toLowerCase();
    const stateQ = stateFilter.trim().toLowerCase();

    const filtered = crops
      .map((crop) => ({
        crop,
        match: computeLocationMatch(crop.farmer, buyerProfile),
      }))
      .filter(({ crop }) => {
        const farmer = crop.farmer;
        if (q) {
          const matchesCrop = crop.crop_name.toLowerCase().includes(q);
          const matchesFarmer = (farmer?.full_name || '').toLowerCase().includes(q);
          const matchesPin = (farmer?.pincode || '').toLowerCase().includes(q);
          const matchesVillage = (farmer?.village || '').toLowerCase().includes(q);
          if (!matchesCrop && !matchesFarmer && !matchesPin && !matchesVillage) {
            return false;
          }
        }
        if (pinQ && !(farmer?.pincode || '').toLowerCase().includes(pinQ)) {
          return false;
        }
        if (villQ && !(farmer?.village || '').toLowerCase().includes(villQ)) {
          return false;
        }
        if (distQ && !(farmer?.district || '').toLowerCase().includes(distQ)) {
          return false;
        }
        if (stateQ && !(farmer?.state || '').toLowerCase().includes(stateQ)) {
          return false;
        }
        return true;
      });

    filtered.sort((a, b) => {
      if (sortBy === 'closest') {
        if (b.match.score !== a.match.score) {
          return b.match.score - a.match.score;
        }
      }
      if (sortBy === 'price-low') {
        const priceA = calculateDiscountedPrice(
          a.crop.price_per_kg,
          a.crop.discount_percent
        );
        const priceB = calculateDiscountedPrice(
          b.crop.price_per_kg,
          b.crop.discount_percent
        );
        if (priceA !== priceB) return priceA - priceB;
      }
      const timeA = a.crop.created_at ? new Date(a.crop.created_at).getTime() : 0;
      const timeB = b.crop.created_at ? new Date(b.crop.created_at).getTime() : 0;
      return timeB - timeA;
    });

    return filtered;
  }, [
    crops,
    buyerProfile,
    query,
    pincodeFilter,
    villageFilter,
    districtFilter,
    stateFilter,
    sortBy,
  ]);

  const handleOrderClick = (crop: CropWithFarmer) => {
    if (!buyerProfile) {
      onRequireBuyerSignIn(crop.crop_name);
      return;
    }
    setSelectedCrop(crop);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-[#D4DDD0] min-h-[240px] sm:min-h-[280px] flex items-end">
        <img
          src="/src/assets/images/hero_farmers_harvest_1797181438660.jpg"
          alt="Freshly harvested produce at a local village farmers market"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#101B13]/90 via-[#101B13]/50 to-[#101B13]/20" />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6 text-white">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#B7DEC4]">
              {buyerProfile
                ? `Local Harvest Marketplace · Prioritized for PIN ${buyerProfile.pincode || 'Your Area'}`
                : 'Direct Farm-to-Buyer Agricultural Marketplace'}
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold leading-tight [text-wrap:balance]">
              {buyerProfile
                ? `Fresh farm crops near ${buyerProfile.village || buyerProfile.district || 'you'}`
                : 'Fresh farm harvests directly from local village farmers'}
            </h1>
            <p className="text-sm text-[#E2EAE3]">
              Compare harvest prices, contact farmers directly by phone or WhatsApp, and order for farm pickup or ₹10/km local delivery.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {buyerProfile ? (
              <button
                type="button"
                onClick={filterNearMyLocation}
                className="px-4 py-2.5 bg-white text-[#18221B] hover:bg-[#EFF3EC] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                Filter PIN {buyerProfile.pincode || 'My Area'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSellCropsClick}
                className="px-4 py-2.5 bg-white text-[#18221B] hover:bg-[#EFF3EC] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                Farmer Portal · Sell Crops
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Search & Location Filter Bar */}
      <section className="bg-white border border-[#DCE3D8] rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#526056] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search crop name, farmer, village, or PIN code..."
              aria-label="Search crops or farmers"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="sort-crops" className="text-xs font-medium text-[#526056] whitespace-nowrap">
              Sort by
            </label>
            <select
              id="sort-crops"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3 py-2.5 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
            >
              <option value="closest">Closest to My Location</option>
              <option value="price-low">Lowest Price per kg</option>
              <option value="newest">Newest Harvest</option>
            </select>

            <button
              type="button"
              onClick={fetchMarketplace}
              aria-label="Refresh crop listings"
              className="p-2.5 rounded-lg bg-[#FAFBFA] border border-[#CFD8CB] text-[#4C5B50] hover:text-[#18221B]"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#EAEFEA]">
          <div>
            <label htmlFor="filter-pin" className="block text-xs font-medium text-[#526056] mb-1">
              PIN Code
            </label>
            <input
              id="filter-pin"
              type="text"
              inputMode="numeric"
              value={pincodeFilter}
              onChange={(e) => setPincodeFilter(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="e.g. 413102"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
            />
          </div>

          <div>
            <label htmlFor="filter-village" className="block text-xs font-medium text-[#526056] mb-1">
              Village Name
            </label>
            <input
              id="filter-village"
              type="text"
              value={villageFilter}
              onChange={(e) => setVillageFilter(e.target.value)}
              placeholder="Filter by village"
              className="w-full px-3 py-2 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
            />
          </div>

          <div>
            <label htmlFor="filter-district" className="block text-xs font-medium text-[#526056] mb-1">
              District
            </label>
            <input
              id="filter-district"
              type="text"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              placeholder="Filter by district"
              className="w-full px-3 py-2 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
            />
          </div>

          <div>
            <label htmlFor="filter-state" className="block text-xs font-medium text-[#526056] mb-1">
              State
            </label>
            <input
              id="filter-state"
              type="text"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              placeholder="Filter by state"
              className="w-full px-3 py-2 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-1 text-xs text-[#526056]">
            <span>
              Showing {filteredAndSorted.length} matching crop{filteredAndSorted.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 font-semibold text-[#8C5A2B] hover:underline"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear Filters</span>
            </button>
          </div>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#FCEAEA] border border-[#F2C2C2] text-sm text-[#9B2226]"
        >
          {error}
        </div>
      )}

      {/* Crop Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="bg-white border border-[#DCE3D8] rounded-xl h-96 animate-pulse"
            />
          ))}
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="bg-white border border-[#DCE3D8] rounded-xl p-10 text-center space-y-3">
          <h2 className="font-display text-xl font-bold text-[#18221B]">
            No matching crops found
          </h2>
          <p className="text-sm text-[#526056] max-w-md mx-auto">
            {hasActiveFilters
              ? 'Try widening your PIN code, village, or district filters to see harvests from nearby areas.'
              : 'There are currently no active crop listings in the marketplace.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-4 py-2 bg-[#1B5E3A] hover:bg-[#14472C] text-white text-xs font-semibold rounded-lg"
            >
              Show All Available Crops
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAndSorted.map(({ crop, match }) => {
            const farmer = crop.farmer;
            const discountedPrice = calculateDiscountedPrice(
              crop.price_per_kg,
              crop.discount_percent
            );
            const whatsappUrl = farmer?.phone
              ? buildWhatsAppLink(
                  farmer.phone,
                  `Hello ${farmer.full_name}, I saw your ${crop.crop_name} listing (${formatINR(discountedPrice)}/kg) on Local Farmer Market and would like to inquire.`
                )
              : null;

            return (
              <article
                key={crop.id}
                className={`bg-white rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 ${
                  match.score >= 85
                    ? 'border border-[#1B5E3A]/45 shadow-sm'
                    : 'border border-[#DCE3D8]'
                }`}
              >
                <div className="aspect-[4/3] w-full bg-[#EFF3EC] overflow-hidden">
                  <CropImage
                    src={crop.photo_url}
                    alt={crop.crop_name}
                    className="w-full h-full"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#526056]">
                      <span className="font-semibold text-[#1B5E3A] truncate">
                        {match.label || 'Local Harvest'}
                      </span>
                      <span className="tabular-nums whitespace-nowrap shrink-0">
                        {crop.quantity_kg} kg available
                      </span>
                    </div>

                    <h2 className="text-lg font-semibold text-[#18221B] leading-snug">
                      {crop.crop_name}
                    </h2>

                    <div className="flex items-baseline gap-2.5 tabular-nums">
                      <span className="text-xl font-bold text-[#1B5E3A]">
                        {formatINR(discountedPrice)}/kg
                      </span>
                      {crop.discount_percent > 0 && (
                        <>
                          <span className="text-sm text-[#7A877D] line-through">
                            {formatINR(crop.price_per_kg)}
                          </span>
                          <span className="text-xs font-semibold text-[#8C5A2B]">
                            Save {crop.discount_percent}%
                          </span>
                        </>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#EAEFEA] space-y-1 text-xs text-[#4C5B50]">
                      <div className="font-semibold text-[#18221B]">
                        Farmer: {farmer?.full_name || 'Verified Local Farmer'}
                      </div>
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#8C5A2B] mt-0.5 shrink-0" aria-hidden="true" />
                        <span>
                          {[farmer?.village, farmer?.district, farmer?.state]
                            .filter(Boolean)
                            .join(', ') || 'Location provided on contact'}
                          {farmer?.pincode ? ` · PIN ${farmer.pincode}` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2">
                    {farmer?.phone && (
                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={`tel:${farmer.phone}`}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#CFD8CB] bg-[#FAFBFA] hover:bg-[#EFF3EC] text-xs font-semibold text-[#18221B] transition-colors whitespace-nowrap"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#1B5E3A]" aria-hidden="true" />
                          <span>Call Farmer</span>
                        </a>
                        {whatsappUrl && (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#BBDDC6] bg-[#F2F8F4] hover:bg-[#E4F2E8] text-xs font-semibold text-[#155733] transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOrderClick(crop)}
                      className="w-full py-2.5 px-4 bg-[#1B5E3A] hover:bg-[#14472C] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                      <span>Order Crop</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedCrop && buyerProfile && (
        <OrderModal
          crop={selectedCrop}
          buyer={buyerProfile}
          onClose={() => setSelectedCrop(null)}
          onOrderPlaced={fetchMarketplace}
          onViewMyOrders={onNavigateToOrders}
        />
      )}
    </div>
  );
}
