import type { User } from '@supabase/supabase-js';
import { getSupabaseClient } from './supabase';
import type {
  Crop,
  CropWithFarmer,
  DeliveryType,
  Order,
  OrderStatus,
  OrderWithDetails,
  Profile,
  UserRole,
} from '../types/database';

const LOCAL_PROFILES_KEY = 'lfm_local_profiles_v1';
const LOCAL_ACCOUNTS_KEY = 'lfm_local_accounts_v1';
const LOCAL_SESSION_KEY = 'lfm_local_session_user_id_v1';
const LOCAL_CROPS_KEY = 'lfm_local_crops_v1';
const LOCAL_ORDERS_KEY = 'lfm_local_orders_v1';

interface LocalAccount {
  id: string;
  email: string;
  password: string;
}

const DEFAULT_PROFILES: Profile[] = [
  {
    id: 'farmer-1',
    full_name: 'Ramesh Kulkarni',
    role: 'farmer',
    phone: '9876543210',
    village: 'Baramati',
    district: 'Pune',
    state: 'Maharashtra',
    pincode: '413102',
    created_at: '2026-12-01T08:00:00.000Z',
  },
  {
    id: 'farmer-2',
    full_name: 'Savita Deshmukh',
    role: 'farmer',
    phone: '9822114455',
    village: 'Niphad',
    district: 'Nashik',
    state: 'Maharashtra',
    pincode: '422303',
    created_at: '2026-12-02T08:00:00.000Z',
  },
  {
    id: 'farmer-3',
    full_name: 'Harpreet Singh',
    role: 'farmer',
    phone: '9815022334',
    village: 'Khanna',
    district: 'Ludhiana',
    state: 'Punjab',
    pincode: '141401',
    created_at: '2026-12-03T08:00:00.000Z',
  },
  {
    id: 'buyer-1',
    full_name: 'Ananya Joshi',
    role: 'buyer',
    phone: '9765432109',
    village: 'Baramati',
    district: 'Pune',
    state: 'Maharashtra',
    pincode: '413102',
    created_at: '2026-12-04T08:00:00.000Z',
  },
];

const DEFAULT_ACCOUNTS: LocalAccount[] = [
  { id: 'farmer-1', email: 'farmer@localmarket.in', password: 'password123' },
  { id: 'farmer-2', email: 'savita@localmarket.in', password: 'password123' },
  { id: 'farmer-3', email: 'harpreet@localmarket.in', password: 'password123' },
  { id: 'buyer-1', email: 'buyer@localmarket.in', password: 'password123' },
];

const DEFAULT_CROPS: Crop[] = [
  {
    id: 'crop-1',
    farmer_id: 'farmer-1',
    crop_name: 'Fresh Vine Tomatoes',
    photo_url: '/src/assets/images/hero_farmers_harvest_1797181438660.jpg',
    quantity_kg: 180,
    price_per_kg: 38,
    discount_percent: 10,
    created_at: '2026-12-10T06:30:00.000Z',
  },
  {
    id: 'crop-2',
    farmer_id: 'farmer-2',
    crop_name: 'Nashik Red Onions',
    photo_url: null,
    quantity_kg: 450,
    price_per_kg: 34,
    discount_percent: 5,
    created_at: '2026-12-11T07:15:00.000Z',
  },
  {
    id: 'crop-3',
    farmer_id: 'farmer-3',
    crop_name: 'Sharbati Golden Wheat',
    photo_url: null,
    quantity_kg: 600,
    price_per_kg: 32,
    discount_percent: 0,
    created_at: '2026-12-11T09:00:00.000Z',
  },
  {
    id: 'crop-4',
    farmer_id: 'farmer-1',
    crop_name: 'Organic Green Okra (Bhindi)',
    photo_url: null,
    quantity_kg: 95,
    price_per_kg: 48,
    discount_percent: 15,
    created_at: '2026-12-12T06:00:00.000Z',
  },
  {
    id: 'crop-5',
    farmer_id: 'farmer-2',
    crop_name: 'Farm-Fresh Baby Spinach',
    photo_url: null,
    quantity_kg: 60,
    price_per_kg: 40,
    discount_percent: 0,
    created_at: '2026-12-12T07:30:00.000Z',
  },
  {
    id: 'crop-6',
    farmer_id: 'farmer-3',
    crop_name: 'Aged Basmati Rice',
    photo_url: null,
    quantity_kg: 320,
    price_per_kg: 92,
    discount_percent: 8,
    created_at: '2026-12-12T10:00:00.000Z',
  },
];

const DEFAULT_ORDERS: Order[] = [
  {
    id: 'order-1',
    crop_id: 'crop-1',
    buyer_id: 'buyer-1',
    farmer_id: 'farmer-1',
    quantity_kg: 10,
    delivery_type: 'pickup',
    distance_km: 0,
    delivery_charge: 0,
    total_price: 342,
    status: 'pending',
    created_at: '2026-12-12T14:00:00.000Z',
  },
];

function readLocalList<T>(key: string, seed: T[]): T[] {
  if (typeof window === 'undefined') return seed;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as T[];
  } catch {
    return seed;
  }
}

function writeLocalList<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(items));
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read crop photo file.'));
    reader.readAsDataURL(file);
  });
}

async function hydrateSupabaseProfile(user: User): Promise<Profile> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase client is not initialized.');
  }

  const { data: existing, error: fetchError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (fetchError) throw fetchError;
  if (existing) return existing as Profile;

  const meta = user.user_metadata || {};
  const fallbackRole: UserRole = meta.role === 'farmer' ? 'farmer' : 'buyer';
  const hydrated = {
    id: user.id,
    full_name: String(meta.full_name || user.email || 'User'),
    role: fallbackRole,
    phone: String(meta.phone || ''),
    village: String(meta.village || ''),
    district: String(meta.district || ''),
    state: String(meta.state || ''),
    pincode: String(meta.pincode || ''),
  };

  const { data: created, error: insertError } = await supabase
    .from('profiles')
    .upsert(hydrated, { onConflict: 'id' })
    .select()
    .single();

  if (insertError) throw insertError;
  return created as Profile;
}

export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    const user = data.session?.user;
    if (!user) return null;
    return hydrateSupabaseProfile(user);
  }

  if (typeof window === 'undefined') return null;
  const sessionId = window.localStorage.getItem(LOCAL_SESSION_KEY);
  if (!sessionId) return null;
  const profiles = readLocalList<Profile>(LOCAL_PROFILES_KEY, DEFAULT_PROFILES);
  return profiles.find((p) => p.id === sessionId) || null;
}

export async function signInUser(params: {
  email: string;
  password: string;
}): Promise<Profile> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: params.email.trim(),
      password: params.password,
    });
    if (error) throw error;
    if (!data.user) throw new Error('Sign in did not return a user.');
    return hydrateSupabaseProfile(data.user);
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const accounts = readLocalList<LocalAccount>(LOCAL_ACCOUNTS_KEY, DEFAULT_ACCOUNTS);
  const profiles = readLocalList<Profile>(LOCAL_PROFILES_KEY, DEFAULT_PROFILES);

  const account = accounts.find(
    (a) => a.email.toLowerCase() === normalizedEmail && a.password === params.password
  );
  if (!account) {
    throw new Error('Invalid email or password.');
  }

  const profile = profiles.find((p) => p.id === account.id);
  if (!profile) {
    throw new Error('User profile not found.');
  }

  window.localStorage.setItem(LOCAL_SESSION_KEY, profile.id);
  return profile;
}

export async function signInDemoRole(role: UserRole): Promise<Profile> {
  const profiles = readLocalList<Profile>(LOCAL_PROFILES_KEY, DEFAULT_PROFILES);
  const target =
    profiles.find((p) => p.role === role) ||
    DEFAULT_PROFILES.find((p) => p.role === role)!;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LOCAL_SESSION_KEY, target.id);
  }
  return target;
}

export async function registerUser(params: {
  email: string;
  password: string;
  full_name: string;
  role: UserRole;
  phone: string;
  village: string;
  district: string;
  state: string;
  pincode: string;
}): Promise<{ profile: Profile | null; confirmationRequired: boolean }> {
  const profilePayload = {
    full_name: params.full_name.trim(),
    role: params.role,
    phone: params.phone.trim(),
    village: params.village.trim(),
    district: params.district.trim(),
    state: params.state.trim(),
    pincode: params.pincode.trim(),
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: params.email.trim(),
      password: params.password,
      options: { data: profilePayload },
    });
    if (error) throw error;
    if (!data.user) throw new Error('Registration did not return a user record.');

    if (data.session) {
      const { data: savedProfile, error: profileError } = await supabase
        .from('profiles')
        .upsert({ id: data.user.id, ...profilePayload }, { onConflict: 'id' })
        .select()
        .single();

      if (profileError) throw profileError;
      return { profile: savedProfile as Profile, confirmationRequired: false };
    }

    return { profile: null, confirmationRequired: true };
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const accounts = readLocalList<LocalAccount>(LOCAL_ACCOUNTS_KEY, DEFAULT_ACCOUNTS);
  if (accounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An account with this email already exists.');
  }

  const newId = `user-${Date.now()}`;
  const newProfile: Profile = {
    id: newId,
    ...profilePayload,
    created_at: new Date().toISOString(),
  };

  const profiles = readLocalList<Profile>(LOCAL_PROFILES_KEY, DEFAULT_PROFILES);
  writeLocalList(LOCAL_ACCOUNTS_KEY, [
    ...accounts,
    { id: newId, email: normalizedEmail, password: params.password },
  ]);
  writeLocalList(LOCAL_PROFILES_KEY, [...profiles, newProfile]);
  window.localStorage.setItem(LOCAL_SESSION_KEY, newId);

  return { profile: newProfile, confirmationRequired: false };
}

export async function signOutUser(): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
    return;
  }
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(LOCAL_SESSION_KEY);
  }
}

export async function fetchMarketplaceCrops(): Promise<CropWithFarmer[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data: cropRows, error: cropsError } = await supabase
      .from('crops')
      .select('*')
      .gt('quantity_kg', 0)
      .order('created_at', { ascending: false });

    if (cropsError) throw cropsError;
    const loadedCrops = (cropRows || []) as Crop[];
    if (loadedCrops.length === 0) return [];

    const farmerIds = Array.from(new Set(loadedCrops.map((c) => c.farmer_id)));
    const { data: farmerRows, error: farmersError } = await supabase
      .from('profiles')
      .select('*')
      .in('id', farmerIds);

    if (farmersError) throw farmersError;

    const farmerMap = new Map<string, Profile>();
    (farmerRows || []).forEach((f) => farmerMap.set(f.id, f as Profile));

    return loadedCrops.map((crop) => ({
      ...crop,
      farmer: farmerMap.get(crop.farmer_id) || null,
    }));
  }

  const crops = readLocalList<Crop>(LOCAL_CROPS_KEY, DEFAULT_CROPS).filter(
    (c) => c.quantity_kg > 0
  );
  const profiles = readLocalList<Profile>(LOCAL_PROFILES_KEY, DEFAULT_PROFILES);
  const farmerMap = new Map<string, Profile>();
  profiles.forEach((p) => farmerMap.set(p.id, p));

  return crops
    .slice()
    .sort((a, b) =>
      (b.created_at || '').localeCompare(a.created_at || '')
    )
    .map((crop) => ({
      ...crop,
      farmer: farmerMap.get(crop.farmer_id) || null,
    }));
}

export async function fetchFarmerCrops(farmerId: string): Promise<Crop[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('crops')
      .select('*')
      .eq('farmer_id', farmerId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []) as Crop[];
  }

  const crops = readLocalList<Crop>(LOCAL_CROPS_KEY, DEFAULT_CROPS);
  return crops
    .filter((c) => c.farmer_id === farmerId)
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
}

export async function createCropListing(params: {
  farmerId: string;
  crop_name: string;
  quantity_kg: number;
  price_per_kg: number;
  discount_percent: number;
  file: File | null;
}): Promise<Crop> {
  const supabase = getSupabaseClient();
  if (supabase) {
    let uploadedPhotoUrl: string | null = null;

    if (params.file) {
      const ext = params.file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const safeExt = ext.replace(/[^a-z0-9]/g, '') || 'jpg';
      const filePath = `${params.farmerId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

      const { error: uploadError } = await supabase.storage
        .from('crop-photos')
        .upload(filePath, params.file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        throw new Error(`Photo upload failed: ${uploadError.message}`);
      }

      const { data: urlData } = supabase.storage
        .from('crop-photos')
        .getPublicUrl(filePath);
      uploadedPhotoUrl = urlData.publicUrl;
    }

    const { data, error } = await supabase
      .from('crops')
      .insert({
        farmer_id: params.farmerId,
        crop_name: params.crop_name,
        photo_url: uploadedPhotoUrl,
        quantity_kg: params.quantity_kg,
        price_per_kg: params.price_per_kg,
        discount_percent: params.discount_percent,
      })
      .select()
      .single();

    if (error) throw error;
    return data as Crop;
  }

  const photoDataUrl = params.file ? await fileToDataUrl(params.file) : null;
  const crops = readLocalList<Crop>(LOCAL_CROPS_KEY, DEFAULT_CROPS);
  const newCrop: Crop = {
    id: `crop-${Date.now()}`,
    farmer_id: params.farmerId,
    crop_name: params.crop_name,
    photo_url: photoDataUrl,
    quantity_kg: params.quantity_kg,
    price_per_kg: params.price_per_kg,
    discount_percent: params.discount_percent,
    created_at: new Date().toISOString(),
  };

  writeLocalList(LOCAL_CROPS_KEY, [newCrop, ...crops]);
  return newCrop;
}

export async function updateCropDiscount(
  cropId: string,
  farmerId: string,
  discount_percent: number
): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase
      .from('crops')
      .update({ discount_percent })
      .eq('id', cropId)
      .eq('farmer_id', farmerId);
    if (error) throw error;
    return;
  }

  const crops = readLocalList<Crop>(LOCAL_CROPS_KEY, DEFAULT_CROPS);
  writeLocalList(
    LOCAL_CROPS_KEY,
    crops.map((c) =>
      c.id === cropId && c.farmer_id === farmerId
        ? { ...c, discount_percent }
        : c
    )
  );
}

export async function updateCropPrice(
  cropId: string,
  farmerId: string,
  price_per_kg: number
): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase
      .from('crops')
      .update({ price_per_kg })
      .eq('id', cropId)
      .eq('farmer_id', farmerId);
    if (error) throw error;
    return;
  }

  const crops = readLocalList<Crop>(LOCAL_CROPS_KEY, DEFAULT_CROPS);
  writeLocalList(
    LOCAL_CROPS_KEY,
    crops.map((c) =>
      c.id === cropId && c.farmer_id === farmerId ? { ...c, price_per_kg } : c
    )
  );
}

export async function deleteCropListing(crop: Crop, farmerId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase
      .from('crops')
      .delete()
      .eq('id', crop.id)
      .eq('farmer_id', farmerId);
    if (error) throw error;

    if (crop.photo_url && crop.photo_url.includes('/crop-photos/')) {
      const parts = crop.photo_url.split('/crop-photos/');
      if (parts[1]) {
        await supabase.storage
          .from('crop-photos')
          .remove([decodeURIComponent(parts[1])]);
      }
    }
    return;
  }

  const crops = readLocalList<Crop>(LOCAL_CROPS_KEY, DEFAULT_CROPS);
  writeLocalList(
    LOCAL_CROPS_KEY,
    crops.filter((c) => !(c.id === crop.id && c.farmer_id === farmerId))
  );
}

export async function createOrderRecord(params: {
  crop_id: string;
  buyer_id: string;
  farmer_id: string;
  quantity_kg: number;
  delivery_type: DeliveryType;
  distance_km: number;
  delivery_charge: number;
  total_price: number;
}): Promise<string> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('orders')
      .insert({
        ...params,
        status: 'pending',
      })
      .select('id')
      .single();
    if (error) throw error;
    return data?.id || 'created';
  }

  const orders = readLocalList<Order>(LOCAL_ORDERS_KEY, DEFAULT_ORDERS);
  const newOrder: Order = {
    id: `order-${Date.now()}`,
    ...params,
    status: 'pending',
    created_at: new Date().toISOString(),
  };
  writeLocalList(LOCAL_ORDERS_KEY, [newOrder, ...orders]);
  return newOrder.id;
}

export async function fetchFarmerOrders(farmerProfile: Profile): Promise<OrderWithDetails[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data: orderRows, error } = await supabase
      .from('orders')
      .select('*')
      .eq('farmer_id', farmerProfile.id)
      .order('created_at', { ascending: false });
    if (error) throw error;

    const rawOrders = (orderRows || []) as Order[];
    if (rawOrders.length === 0) return [];

    const buyerIds = Array.from(new Set(rawOrders.map((o) => o.buyer_id)));
    const cropIds = Array.from(new Set(rawOrders.map((o) => o.crop_id)));

    const [buyersRes, cropsRes] = await Promise.all([
      supabase.from('profiles').select('*').in('id', buyerIds),
      supabase.from('crops').select('*').in('id', cropIds),
    ]);

    const buyerMap = new Map<string, Profile>();
    (buyersRes.data || []).forEach((b) => buyerMap.set(b.id, b as Profile));

    const cropMap = new Map<string, Crop>();
    (cropsRes.data || []).forEach((c) => cropMap.set(c.id, c as Crop));

    return rawOrders.map((order) => ({
      ...order,
      buyer: buyerMap.get(order.buyer_id) || null,
      crop: cropMap.get(order.crop_id) || null,
      farmer: farmerProfile,
    }));
  }

  const orders = readLocalList<Order>(LOCAL_ORDERS_KEY, DEFAULT_ORDERS)
    .filter((o) => o.farmer_id === farmerProfile.id)
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

  const profiles = readLocalList<Profile>(LOCAL_PROFILES_KEY, DEFAULT_PROFILES);
  const crops = readLocalList<Crop>(LOCAL_CROPS_KEY, DEFAULT_CROPS);
  const profileMap = new Map<string, Profile>();
  profiles.forEach((p) => profileMap.set(p.id, p));
  const cropMap = new Map<string, Crop>();
  crops.forEach((c) => cropMap.set(c.id, c));

  return orders.map((order) => ({
    ...order,
    buyer: profileMap.get(order.buyer_id) || null,
    crop: cropMap.get(order.crop_id) || null,
    farmer: farmerProfile,
  }));
}

export async function fetchBuyerOrders(buyerProfile: Profile): Promise<OrderWithDetails[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data: orderRows, error } = await supabase
      .from('orders')
      .select('*')
      .eq('buyer_id', buyerProfile.id)
      .order('created_at', { ascending: false });
    if (error) throw error;

    const rawOrders = (orderRows || []) as Order[];
    if (rawOrders.length === 0) return [];

    const cropIds = Array.from(new Set(rawOrders.map((o) => o.crop_id)));
    const farmerIds = Array.from(new Set(rawOrders.map((o) => o.farmer_id)));

    const [cropsRes, farmersRes] = await Promise.all([
      supabase.from('crops').select('*').in('id', cropIds),
      supabase.from('profiles').select('*').in('id', farmerIds),
    ]);

    const cropMap = new Map<string, Crop>();
    (cropsRes.data || []).forEach((c) => cropMap.set(c.id, c as Crop));
    const farmerMap = new Map<string, Profile>();
    (farmersRes.data || []).forEach((f) => farmerMap.set(f.id, f as Profile));

    return rawOrders.map((order) => ({
      ...order,
      crop: cropMap.get(order.crop_id) || null,
      farmer: farmerMap.get(order.farmer_id) || null,
      buyer: buyerProfile,
    }));
  }

  const orders = readLocalList<Order>(LOCAL_ORDERS_KEY, DEFAULT_ORDERS)
    .filter((o) => o.buyer_id === buyerProfile.id)
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

  const profiles = readLocalList<Profile>(LOCAL_PROFILES_KEY, DEFAULT_PROFILES);
  const crops = readLocalList<Crop>(LOCAL_CROPS_KEY, DEFAULT_CROPS);
  const profileMap = new Map<string, Profile>();
  profiles.forEach((p) => profileMap.set(p.id, p));
  const cropMap = new Map<string, Crop>();
  crops.forEach((c) => cropMap.set(c.id, c));

  return orders.map((order) => ({
    ...order,
    crop: cropMap.get(order.crop_id) || null,
    farmer: profileMap.get(order.farmer_id) || null,
    buyer: buyerProfile,
  }));
}

export async function updateOrderStatus(params: {
  orderId: string;
  actorId: string;
  actorRole: UserRole;
  status: OrderStatus;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const column = params.actorRole === 'farmer' ? 'farmer_id' : 'buyer_id';
    const { error } = await supabase
      .from('orders')
      .update({ status: params.status })
      .eq('id', params.orderId)
      .eq(column, params.actorId);
    if (error) throw error;
    return;
  }

  const orders = readLocalList<Order>(LOCAL_ORDERS_KEY, DEFAULT_ORDERS);
  writeLocalList(
    LOCAL_ORDERS_KEY,
    orders.map((o) => {
      const ownerMatch =
        params.actorRole === 'farmer'
          ? o.farmer_id === params.actorId
          : o.buyer_id === params.actorId;
      return o.id === params.orderId && ownerMatch
        ? { ...o, status: params.status }
        : o;
    })
  );
}
