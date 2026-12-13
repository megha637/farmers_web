import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  Upload,
  Video,
  X,
  Trash2,
  Percent,
  Phone,
  Truck,
  Package,
  Plus,
  Check,
  RefreshCw,
  Award,
  ScanSearch,
  TrendingUp,
  Loader2,
} from 'lucide-react';
import {
  calculateDiscountedPrice,
  formatINR,
  type Crop,
  type CropQualityAnalysis,
  type OrderStatus,
  type OrderWithDetails,
  type Profile,
} from '../types/database';
import { analyzeCropPhoto } from '../lib/cropAnalysis';
import {
  createCropListing,
  deleteCropListing,
  fetchFarmerCrops,
  fetchFarmerOrders,
  updateCropDiscount,
  updateCropPrice,
  updateOrderStatus,
} from '../lib/marketData';
import { CropImage } from './CropImage';
import { StatusBadge } from './StatusBadge';

export type FarmerTab = 'crops' | 'add-crop' | 'orders';

interface FarmerDashboardProps {
  profile: Profile;
  activeTab: FarmerTab;
  onTabChange: (tab: FarmerTab) => void;
  onPendingOrdersCountChange: (count: number) => void;
}

export function FarmerDashboard({
  profile,
  activeTab,
  onTabChange,
  onPendingOrdersCountChange,
}: FarmerDashboardProps) {
  const [crops, setCrops] = useState<Crop[]>([]);
  const [orders, setOrders] = useState<OrderWithDetails[]>([]);
  const [loadingCrops, setLoadingCrops] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [cropName, setCropName] = useState('');
  const [quantityKg, setQuantityKg] = useState('');
  const [pricePerKg, setPricePerKg] = useState('');
  const [initialDiscount, setInitialDiscount] = useState('0');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submittingCrop, setSubmittingCrop] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [discountEdits, setDiscountEdits] = useState<Record<string, string>>({});
  const [savingDiscountId, setSavingDiscountId] = useState<string | null>(null);
  const [savingPriceId, setSavingPriceId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cropActionMsg, setCropActionMsg] = useState<string | null>(null);

  const [draftAnalysis, setDraftAnalysis] = useState<CropQualityAnalysis | null>(null);
  const [analyzingDraft, setAnalyzingDraft] = useState(false);
  const [draftAnalysisError, setDraftAnalysisError] = useState<string | null>(null);
  const [cropAnalyses, setCropAnalyses] = useState<Record<string, CropQualityAnalysis>>({});
  const [analyzingCropId, setAnalyzingCropId] = useState<string | null>(null);
  const [cropAnalysisErrors, setCropAnalysisErrors] = useState<Record<string, string>>({});

  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setWebcamActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopWebcam();
    };
  }, [stopWebcam]);

  useEffect(() => {
    if (activeTab !== 'add-crop') {
      stopWebcam();
    }
  }, [activeTab, stopWebcam]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const fetchFarmerData = useCallback(async () => {
    setDataError(null);
    setLoadingCrops(true);
    setLoadingOrders(true);

    try {
      const [loadedCrops, loadedOrders] = await Promise.all([
        fetchFarmerCrops(profile.id),
        fetchFarmerOrders(profile),
      ]);

      setCrops(loadedCrops);

      const initialEdits: Record<string, string> = {};
      loadedCrops.forEach((c) => {
        initialEdits[c.id] = String(c.discount_percent ?? 0);
      });
      setDiscountEdits(initialEdits);

      setOrders(loadedOrders);
      onPendingOrdersCountChange(
        loadedOrders.filter((o) => o.status === 'pending').length
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load farmer data.';
      setDataError(msg);
    } finally {
      setLoadingCrops(false);
      setLoadingOrders(false);
    }
  }, [profile, onPendingOrdersCountChange]);

  useEffect(() => {
    fetchFarmerData();
  }, [fetchFarmerData]);

  const runDraftPhotoAnalysis = useCallback(
    async (file: File, explicitCropName?: string) => {
      setAnalyzingDraft(true);
      setDraftAnalysisError(null);
      try {
        const result = await analyzeCropPhoto({
          file,
          cropName: explicitCropName ?? cropName,
          profile,
        });
        setDraftAnalysis(result);
        setCropName((prev) => (prev.trim() ? prev : result.detectedCropName));
        setPricePerKg((prev) =>
          prev.trim() || result.suggestedPricePerKg <= 0
            ? prev
            : String(Math.round(result.suggestedPricePerKg))
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to analyze crop photo.';
        setDraftAnalysisError(msg);
      } finally {
        setAnalyzingDraft(false);
      }
    },
    [cropName, profile]
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    stopWebcam();
    void runDraftPhotoAnalysis(file);
  };

  const startWebcam = async () => {
    setWebcamError(null);
    setFormError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setWebcamError('Live camera preview is not supported in this browser. Use Take Photo or Upload File instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setWebcamActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setWebcamError('Camera permission was denied or no camera was detected.');
      stopWebcam();
    }
  };

  const captureWebcamFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const capturedFile = new File([blob], `crop-camera-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
        }
        setSelectedFile(capturedFile);
        setPreviewUrl(URL.createObjectURL(capturedFile));
        stopWebcam();
        void runDraftPhotoAnalysis(capturedFile);
      },
      'image/jpeg',
      0.88
    );
  };

  const clearSelectedPhoto = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setDraftAnalysis(null);
    setDraftAnalysisError(null);
  };

  const handleAddCrop = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const trimmedName = cropName.trim();
    const qty = Number(quantityKg);
    const price = Number(pricePerKg);
    const disc = Number(initialDiscount || 0);

    if (!trimmedName) {
      setFormError('Please enter the crop name.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError('Available quantity must be greater than 0 kg.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setFormError('Price per kg must be greater than ₹0.');
      return;
    }
    if (!Number.isFinite(disc) || disc < 0 || disc > 90) {
      setFormError('Discount percentage must be between 0% and 90%.');
      return;
    }

    setSubmittingCrop(true);
    try {
      await createCropListing({
        farmerId: profile.id,
        crop_name: trimmedName,
        quantity_kg: qty,
        price_per_kg: price,
        discount_percent: disc,
        file: selectedFile,
      });

      setCropName('');
      setQuantityKg('');
      setPricePerKg('');
      setInitialDiscount('0');
      clearSelectedPhoto();
      setFormSuccess(`${trimmedName} has been listed in the marketplace.`);
      await fetchFarmerData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save crop listing.';
      setFormError(msg);
    } finally {
      setSubmittingCrop(false);
    }
  };

  const handleUpdateDiscount = async (crop: Crop) => {
    const rawVal = discountEdits[crop.id] ?? '0';
    const nextDiscount = Number(rawVal);

    if (!Number.isFinite(nextDiscount) || nextDiscount < 0 || nextDiscount > 90) {
      setCropActionMsg('Discount must be between 0% and 90%.');
      return;
    }

    setSavingDiscountId(crop.id);
    setCropActionMsg(null);
    try {
      await updateCropDiscount(crop.id, profile.id, nextDiscount);
      setCrops((prev) =>
        prev.map((c) =>
          c.id === crop.id ? { ...c, discount_percent: nextDiscount } : c
        )
      );
      setCropActionMsg(`Updated discount for ${crop.crop_name} to ${nextDiscount}%.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update discount.';
      setCropActionMsg(msg);
    } finally {
      setSavingDiscountId(null);
    }
  };

  const handleAnalyzeExistingCrop = async (crop: Crop) => {
    if (!crop.photo_url) return;
    setAnalyzingCropId(crop.id);
    setCropAnalysisErrors((prev) => {
      const next = { ...prev };
      delete next[crop.id];
      return next;
    });
    try {
      const result = await analyzeCropPhoto({
        imageUrl: crop.photo_url,
        cropName: crop.crop_name,
        profile,
      });
      setCropAnalyses((prev) => ({ ...prev, [crop.id]: result }));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not analyze crop photo.';
      setCropAnalysisErrors((prev) => ({ ...prev, [crop.id]: msg }));
    } finally {
      setAnalyzingCropId(null);
    }
  };

  const handleApplyRecommendedPrice = async (crop: Crop, suggestedPrice: number) => {
    const nextPrice = Math.max(1, Math.round(suggestedPrice));
    setSavingPriceId(crop.id);
    setCropActionMsg(null);
    try {
      await updateCropPrice(crop.id, profile.id, nextPrice);
      setCrops((prev) =>
        prev.map((c) => (c.id === crop.id ? { ...c, price_per_kg: nextPrice } : c))
      );
      setCropActionMsg(
        `Updated base price for ${crop.crop_name} to ${formatINR(nextPrice)}/kg.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update crop price.';
      setCropActionMsg(msg);
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleDeleteCrop = async (crop: Crop) => {
    setDeletingId(crop.id);
    setCropActionMsg(null);
    try {
      await deleteCropListing(crop, profile.id);
      setCrops((prev) => prev.filter((c) => c.id !== crop.id));
      setConfirmDeleteId(null);
      setCropActionMsg(`Removed ${crop.crop_name} from your listings.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not delete crop listing.';
      setCropActionMsg(msg);
    } finally {
      setDeletingId(null);
    }
  };

  const handleOrderStatusUpdate = async (order: OrderWithDetails, nextStatus: OrderStatus) => {
    setUpdatingOrderId(order.id);
    setDataError(null);
    try {
      await updateOrderStatus({
        orderId: order.id,
        actorId: profile.id,
        actorRole: 'farmer',
        status: nextStatus,
      });

      setOrders((prev) => {
        const next = prev.map((o) =>
          o.id === order.id ? { ...o, status: nextStatus } : o
        );
        onPendingOrdersCountChange(
          next.filter((o) => o.status === 'pending').length
        );
        return next;
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update order status.';
      setDataError(msg);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#DFE5DC] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#1B5E3A]">Farmer Workspace</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#18221B] [text-wrap:balance]">
            Manage Your Harvest & Buyer Orders
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EAEFEA] rounded-lg">
            <button
              type="button"
              onClick={() => onTabChange('crops')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'crops'
                  ? 'bg-white text-[#18221B] shadow-sm'
                  : 'text-[#4C5B50] hover:text-[#18221B]'
              }`}
            >
              My Crops ({crops.length})
            </button>
            <button
              type="button"
              onClick={() => onTabChange('add-crop')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'add-crop'
                  ? 'bg-white text-[#18221B] shadow-sm'
                  : 'text-[#4C5B50] hover:text-[#18221B]'
              }`}
            >
              Add New Crop
            </button>
            <button
              type="button"
              onClick={() => onTabChange('orders')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'orders'
                  ? 'bg-white text-[#18221B] shadow-sm'
                  : 'text-[#4C5B50] hover:text-[#18221B]'
              }`}
            >
              Incoming Orders {pendingCount > 0 ? `(${pendingCount})` : ''}
            </button>
          </div>

          <button
            type="button"
            onClick={fetchFarmerData}
            aria-label="Refresh dashboard data"
            className="p-2.5 rounded-lg bg-white border border-[#DCE3D8] text-[#4C5B50] hover:text-[#18221B] hover:border-[#B6C4B1] transition-colors"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {dataError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#FCEAEA] border border-[#F2C2C2] text-sm text-[#9B2226]"
        >
          {dataError}
        </div>
      )}

      {activeTab === 'add-crop' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleAddCrop}
            className="lg:col-span-7 bg-white border border-[#DCE3D8] rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-[#18221B]">
                List a Fresh Crop
              </h2>
              <p className="text-sm text-[#526056]">
                Add harvest quantity, price per kg, and a live camera photo or image upload.
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-[#FCEAEA] border border-[#F2C2C2] text-sm text-[#9B2226]"
              >
                {formError}
              </div>
            )}

            {formSuccess && (
              <div
                role="status"
                className="p-3.5 rounded-lg bg-[#E8F5EC] border border-[#BBDDC6] text-sm text-[#155733] flex items-center justify-between gap-4"
              >
                <span>{formSuccess}</span>
                <button
                  type="button"
                  onClick={() => onTabChange('crops')}
                  className="text-xs font-semibold underline whitespace-nowrap shrink-0"
                >
                  View My Crops
                </button>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="crop-name"
                  className="block text-sm font-medium text-[#2A382E] mb-1.5"
                >
                  Crop Name
                </label>
                <input
                  id="crop-name"
                  type="text"
                  required
                  value={cropName}
                  onChange={(e) => setCropName(e.target.value)}
                  placeholder="e.g. Organic Nashik Red Onions, Basmati Rice, Fresh Tomatoes"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="crop-qty"
                    className="block text-sm font-medium text-[#2A382E] mb-1.5"
                  >
                    Available Quantity (kg)
                  </label>
                  <input
                    id="crop-qty"
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={quantityKg}
                    onChange={(e) => setQuantityKg(e.target.value)}
                    placeholder="e.g. 250"
                    className="w-full px-3.5 py-2.5 text-sm tabular-nums bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="crop-price"
                    className="block text-sm font-medium text-[#2A382E] mb-1.5"
                  >
                    Price per kg (₹)
                  </label>
                  <input
                    id="crop-price"
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={pricePerKg}
                    onChange={(e) => setPricePerKg(e.target.value)}
                    placeholder="e.g. 42"
                    className="w-full px-3.5 py-2.5 text-sm tabular-nums bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="crop-discount"
                    className="block text-sm font-medium text-[#2A382E] mb-1.5"
                  >
                    Discount (%)
                  </label>
                  <input
                    id="crop-discount"
                    type="number"
                    min="0"
                    max="90"
                    step="1"
                    value={initialDiscount}
                    onChange={(e) => setInitialDiscount(e.target.value)}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 text-sm tabular-nums bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                  />
                </div>
              </div>

              {Number(pricePerKg) > 0 && Number(initialDiscount) > 0 && (
                <p className="text-xs text-[#1B5E3A] font-medium tabular-nums">
                  Final Buyer Price: {formatINR(calculateDiscountedPrice(Number(pricePerKg), Number(initialDiscount)))} / kg (after {initialDiscount}% discount)
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-[#EAEFEA] space-y-4">
              <div className="space-y-1">
                <span className="block text-sm font-medium text-[#2A382E]">
                  Crop Photo
                </span>
                <p className="text-xs text-[#526056]">
                  Use your phone camera, live webcam capture, or upload an image file.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#EFF3EC] hover:bg-[#E2E9DD] text-[#18221B] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap">
                  <Camera className="w-4 h-4 text-[#1B5E3A]" aria-hidden="true" />
                  <span>Take Photo (Camera)</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                <button
                  type="button"
                  onClick={webcamActive ? stopWebcam : startWebcam}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#EFF3EC] hover:bg-[#E2E9DD] text-[#18221B] text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Video className="w-4 h-4 text-[#8C5A2B]" aria-hidden="true" />
                  <span>{webcamActive ? 'Close Webcam' : 'Live Webcam Capture'}</span>
                </button>

                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-[#CFD8CB] hover:bg-[#FAFBFA] text-[#18221B] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap">
                  <Upload className="w-4 h-4 text-[#4C5B50]" aria-hidden="true" />
                  <span>Upload Image File</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              </div>

              {webcamError && (
                <p className="text-xs text-[#9B2226]">{webcamError}</p>
              )}

              {webcamActive && (
                <div className="rounded-xl overflow-hidden border border-[#CFD8CB] bg-[#18221B] space-y-3 p-3">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full max-h-72 object-cover rounded-lg bg-black"
                  />
                  <div className="flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={stopWebcam}
                      className="px-3.5 py-2 text-xs font-semibold text-white/80 hover:text-white rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={captureWebcamFrame}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1B5E3A] hover:bg-[#14472C] text-white rounded-lg"
                    >
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Capture Frame</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submittingCrop}
              className="w-full py-3 px-5 bg-[#1B5E3A] hover:bg-[#14472C] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{submittingCrop ? 'Publishing...' : 'Publish Crop Listing'}</span>
            </button>
          </form>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#DCE3D8] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#18221B]">
                  Listing Preview
                </h3>
                {previewUrl && (
                  <button
                    type="button"
                    onClick={clearSelectedPhoto}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#9B2226] hover:underline"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove Photo</span>
                  </button>
                )}
              </div>

              <div className="rounded-xl overflow-hidden border border-[#E3E8DF] bg-[#F8F9F7]">
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFF3EC]">
                  <CropImage
                    src={previewUrl}
                    alt={cropName.trim() || 'Fresh Farm Crop'}
                    className="w-full h-full"
                  />
                </div>
                <div className="p-4 space-y-2">
                  <div className="text-base font-semibold text-[#18221B]">
                    {cropName.trim() || 'Your Crop Name'}
                  </div>
                  <div className="text-xs text-[#526056]">
                    {profile.full_name} · {profile.village}, {profile.district} · PIN {profile.pincode}
                  </div>
                  <div className="pt-2 border-t border-[#E6EBE3] flex items-center justify-between text-sm tabular-nums">
                    <span className="text-[#425046]">
                      {quantityKg ? `${quantityKg} kg available` : '0 kg available'}
                    </span>
                    <span className="font-bold text-[#1B5E3A]">
                      {pricePerKg
                        ? `${formatINR(calculateDiscountedPrice(Number(pricePerKg), Number(initialDiscount || 0)))}/kg`
                        : '₹0/kg'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#DCE3D8] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ScanSearch className="w-4 h-4 text-[#1B5E3A]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#18221B]">
                    Crop Quality & Price Advisor
                  </h3>
                </div>
                {selectedFile && !analyzingDraft && (
                  <button
                    type="button"
                    onClick={() => void runDraftPhotoAnalysis(selectedFile)}
                    className="text-xs font-semibold text-[#1B5E3A] hover:underline whitespace-nowrap"
                  >
                    Re-analyze
                  </button>
                )}
              </div>

              {!selectedFile && !analyzingDraft && !draftAnalysis && (
                <p className="text-xs text-[#526056] leading-relaxed">
                  Capture or upload a crop photo to automatically receive an AI quality grade, freshness score, and local market price recommendation.
                </p>
              )}

              {analyzingDraft && (
                <div className="py-4 flex items-center gap-3 text-sm text-[#425046]">
                  <Loader2 className="w-4 h-4 text-[#1B5E3A] animate-spin shrink-0" aria-hidden="true" />
                  <span>Analyzing crop quality and market pricing...</span>
                </div>
              )}

              {draftAnalysisError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[#FCEAEA] border border-[#F2C2C2] text-xs text-[#9B2226]"
                >
                  {draftAnalysisError}
                </div>
              )}

              {draftAnalysis && !analyzingDraft && (
                <div className="space-y-4 pt-1">
                  <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[#EAEFEA] tabular-nums">
                    <div>
                      <div className="text-xs text-[#526056]">Quality Grade</div>
                      <div className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-bold text-[#1B5E3A]">
                        <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{draftAnalysis.qualityGrade}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#526056]">Freshness Score</div>
                      <div className="mt-0.5 text-sm font-bold text-[#18221B]">
                        {draftAnalysis.freshnessScore} / 100
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#526056]">
                      Detected: <strong className="text-[#18221B]">{draftAnalysis.detectedCropName}</strong>
                    </span>
                    {cropName.trim().toLowerCase() !==
                      draftAnalysis.detectedCropName.trim().toLowerCase() && (
                      <button
                        type="button"
                        onClick={() => setCropName(draftAnalysis.detectedCropName)}
                        className="font-semibold text-[#1B5E3A] hover:underline whitespace-nowrap"
                      >
                        Use Name
                      </button>
                    )}
                  </div>

                  <div className="bg-[#F4F6F1] border border-[#DFE5DC] rounded-lg p-3.5 space-y-2 tabular-nums">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#425046]">
                        <TrendingUp className="w-3.5 h-3.5 text-[#8C5A2B]" aria-hidden="true" />
                        <span>Recommended Price</span>
                      </span>
                      <span className="text-xs text-[#526056]">
                        Range: {formatINR(draftAnalysis.recommendedPriceMin)} – {formatINR(draftAnalysis.recommendedPriceMax)}/kg
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-lg font-bold text-[#18221B]">
                        {formatINR(draftAnalysis.suggestedPricePerKg)} / kg
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPricePerKg(String(Math.round(draftAnalysis.suggestedPricePerKg)))
                        }
                        className="px-3 py-1.5 bg-[#1B5E3A] hover:bg-[#14472C] text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
                      >
                        Apply Suggested Price
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-[#2A382E]">
                      Visual Grading Notes
                    </div>
                    <ul className="space-y-1 text-xs text-[#4C5B50] list-disc pl-4">
                      {draftAnalysis.visualObservations.map((obs, idx) => (
                        <li key={idx}>{obs}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-[#526056] pt-1 leading-relaxed">
                      {draftAnalysis.pricingRationale}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'crops' && (
        <section className="space-y-5">
          {cropActionMsg && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-[#E8F5EC] border border-[#BBDDC6] text-sm text-[#155733] flex items-center justify-between"
            >
              <span>{cropActionMsg}</span>
              <button
                type="button"
                onClick={() => setCropActionMsg(null)}
                aria-label="Dismiss message"
                className="p-1"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {loadingCrops ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-[#DCE3D8] rounded-xl h-80 animate-pulse"
                />
              ))}
            </div>
          ) : crops.length === 0 ? (
            <div className="bg-white border border-[#DCE3D8] rounded-xl p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#EFF3EC] text-[#1B5E3A] flex items-center justify-center mx-auto">
                <Package className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h2 className="font-display text-xl font-bold text-[#18221B]">
                  No crops listed yet
                </h2>
                <p className="text-sm text-[#526056]">
                  Publish your available produce with live photos and prices so nearby buyers can place orders.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTabChange('add-crop')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1B5E3A] hover:bg-[#14472C] text-white text-sm font-semibold rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Your First Crop</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {crops.map((crop) => {
                const draftDiscount = Number(discountEdits[crop.id] ?? crop.discount_percent ?? 0);
                const discountedPrice = calculateDiscountedPrice(
                  crop.price_per_kg,
                  crop.discount_percent
                );
                const previewDiscountedPrice = calculateDiscountedPrice(
                  crop.price_per_kg,
                  Number.isFinite(draftDiscount) ? draftDiscount : 0
                );
                const hasPendingDiscountChange =
                  String(crop.discount_percent ?? 0) !== (discountEdits[crop.id] ?? '0');

                return (
                  <article
                    key={crop.id}
                    className="bg-white border border-[#DCE3D8] rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] w-full bg-[#EFF3EC] overflow-hidden">
                      <CropImage
                        src={crop.photo_url}
                        alt={crop.crop_name}
                        className="w-full h-full"
                      />
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-semibold text-[#18221B] leading-snug">
                            {crop.crop_name}
                          </h3>
                          <span className="text-xs font-medium text-[#526056] tabular-nums whitespace-nowrap shrink-0">
                            {crop.quantity_kg} kg left
                          </span>
                        </div>

                        <div className="flex items-baseline gap-2.5 tabular-nums">
                          <span className="text-lg font-bold text-[#1B5E3A]">
                            {formatINR(discountedPrice)}/kg
                          </span>
                          {crop.discount_percent > 0 && (
                            <>
                              <span className="text-sm text-[#7A877D] line-through">
                                {formatINR(crop.price_per_kg)}
                              </span>
                              <span className="text-xs font-semibold text-[#8C5A2B]">
                                {crop.discount_percent}% off
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#EAEFEA] space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`discount-${crop.id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#3B4A3F]"
                          >
                            <Percent className="w-3.5 h-3.5 text-[#8C5A2B]" aria-hidden="true" />
                            <span>Discount %</span>
                          </label>
                          <span className="text-xs text-[#526056] tabular-nums">
                            Final: <strong className="text-[#18221B]">{formatINR(previewDiscountedPrice)}/kg</strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            id={`discount-${crop.id}`}
                            type="number"
                            min="0"
                            max="90"
                            step="1"
                            value={discountEdits[crop.id] ?? '0'}
                            onChange={(e) =>
                              setDiscountEdits((prev) => ({
                                ...prev,
                                [crop.id]: e.target.value,
                              }))
                            }
                            className="w-24 px-3 py-2 text-sm tabular-nums bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                          />
                          <button
                            type="button"
                            disabled={savingDiscountId === crop.id || !hasPendingDiscountChange}
                            onClick={() => handleUpdateDiscount(crop)}
                            className="flex-1 py-2 px-3 bg-[#1B5E3A] hover:bg-[#14472C] disabled:bg-[#DCE3D8] disabled:text-[#6E7B71] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                          >
                            {savingDiscountId === crop.id ? 'Saving...' : 'Save Discount'}
                          </button>
                        </div>

                        {crop.photo_url && (
                          <div className="pt-2 border-t border-[#EAEFEA] space-y-2.5">
                            {!cropAnalyses[crop.id] ? (
                              <button
                                type="button"
                                disabled={analyzingCropId === crop.id}
                                onClick={() => void handleAnalyzeExistingCrop(crop)}
                                className="w-full py-2 px-3 rounded-lg bg-[#F4F6F1] hover:bg-[#E8EDE5] border border-[#DCE3D8] text-xs font-semibold text-[#18221B] transition-colors inline-flex items-center justify-center gap-1.5"
                              >
                                {analyzingCropId === crop.id ? (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1B5E3A]" aria-hidden="true" />
                                    <span>Analyzing Photo...</span>
                                  </>
                                ) : (
                                  <>
                                    <ScanSearch className="w-3.5 h-3.5 text-[#1B5E3A]" aria-hidden="true" />
                                    <span>Analyze Quality & Price</span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <div className="bg-[#F4F6F1] border border-[#DFE5DC] rounded-lg p-3 space-y-2 text-xs tabular-nums">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#1B5E3A]">
                                    {cropAnalyses[crop.id].qualityGrade}
                                  </span>
                                  <span className="text-[#425046] font-medium">
                                    Freshness: {cropAnalyses[crop.id].freshnessScore}/100
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[#526056]">
                                    Suggested: <strong className="text-[#18221B]">{formatINR(cropAnalyses[crop.id].suggestedPricePerKg)}/kg</strong>
                                  </span>
                                  <button
                                    type="button"
                                    disabled={savingPriceId === crop.id}
                                    onClick={() =>
                                      void handleApplyRecommendedPrice(
                                        crop,
                                        cropAnalyses[crop.id].suggestedPricePerKg
                                      )
                                    }
                                    className="font-semibold text-[#1B5E3A] hover:underline whitespace-nowrap"
                                  >
                                    {savingPriceId === crop.id ? 'Updating...' : 'Apply Price'}
                                  </button>
                                </div>
                                <p className="text-[11px] text-[#526056] leading-snug">
                                  {cropAnalyses[crop.id].pricingRationale}
                                </p>
                              </div>
                            )}

                            {cropAnalysisErrors[crop.id] && (
                              <p className="text-xs text-[#9B2226]">
                                {cropAnalysisErrors[crop.id]}
                              </p>
                            )}
                          </div>
                        )}

                        {confirmDeleteId === crop.id ? (
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F2E4E4]">
                            <span className="text-xs font-medium text-[#9B2226]">
                              Delete this crop?
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1.5 text-xs font-medium text-[#4C5B50] hover:text-[#18221B]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === crop.id}
                                onClick={() => handleDeleteCrop(crop)}
                                className="px-3 py-1.5 text-xs font-semibold bg-[#9B2226] hover:bg-[#7A1B1E] text-white rounded-md"
                              >
                                {deletingId === crop.id ? 'Deleting...' : 'Confirm'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(crop.id)}
                            className="w-full py-2 px-3 text-xs font-medium text-[#9B2226] hover:bg-[#FCEAEA] rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Delete Listing</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'orders' && (
        <section className="space-y-4">
          {loadingOrders ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-[#DCE3D8] rounded-xl h-28 animate-pulse"
                />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-[#DCE3D8] rounded-xl p-10 text-center space-y-2">
              <h2 className="font-display text-xl font-bold text-[#18221B]">
                No incoming orders yet
              </h2>
              <p className="text-sm text-[#526056]">
                When buyers order your listed crops, their contact details, delivery preference, and order totals will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <article
                  key={order.id}
                  className="bg-white border border-[#DCE3D8] rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <StatusBadge status={order.status} />
                      <h3 className="text-base font-semibold text-[#18221B]">
                        {order.crop?.crop_name || 'Crop Listing'}
                      </h3>
                      <span className="text-sm font-medium text-[#4C5B50] tabular-nums">
                        · {order.quantity_kg} kg
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[#425046]">
                      <span>
                        Buyer: <strong className="text-[#18221B]">{order.buyer?.full_name || 'Buyer'}</strong>
                      </span>
                      {order.buyer?.phone && (
                        <a
                          href={`tel:${order.buyer.phone}`}
                          className="inline-flex items-center gap-1.5 font-medium text-[#1B5E3A] hover:underline tabular-nums"
                        >
                          <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{order.buyer.phone}</span>
                        </a>
                      )}
                      {order.buyer?.village && (
                        <span className="text-xs text-[#526056]">
                          {order.buyer.village}, {order.buyer.district} · PIN {order.buyer.pincode}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#526056]">
                      <span className="inline-flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-[#8C5A2B]" aria-hidden="true" />
                        <span>
                          {order.delivery_type === 'farmer_delivery'
                            ? `Delivery by Farmer · ${order.distance_km} km (Delivery Fee: ${formatINR(order.delivery_charge)})`
                            : 'Self Pickup by Buyer (₹0 Delivery Fee)'}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#EAEFEA] shrink-0">
                    <div className="text-left lg:text-right tabular-nums">
                      <div className="text-xs text-[#526056]">Total Amount</div>
                      <div className="text-xl font-bold text-[#18221B]">
                        {formatINR(order.total_price)}
                      </div>
                    </div>

                    {order.status === 'pending' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={updatingOrderId === order.id}
                          onClick={() => handleOrderStatusUpdate(order, 'confirmed')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1B5E3A] hover:bg-[#14472C] disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Confirm Order</span>
                        </button>
                        <button
                          type="button"
                          disabled={updatingOrderId === order.id}
                          onClick={() => handleOrderStatusUpdate(order, 'cancelled')}
                          className="px-3.5 py-2 text-xs font-semibold text-[#9B2226] bg-[#FCEAEA] hover:bg-[#F7D7D7] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
