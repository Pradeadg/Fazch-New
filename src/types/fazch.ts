export type BannerSlot = 'hero' | 'promo' | 'category_tile';

export type OccasionTag = 'harian' | 'shalat' | 'formal' | 'couple';

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductImage {
  id: string;
  url: string;
  alt: string;
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  productId: string;
  colorName: string;
  colorHex: string;
  size: string;
  sku: string;
  price: number | null;
  stock: number;
  reserved: number;
}

export type ReviewTopic = 'Kualitas barang' | 'Pelayanan penjual' | 'Kemasan barang' | 'Sesuai deskripsi' | 'Pengiriman';

export interface ReviewPhoto {
  id: string;
  url: string;
}

export interface Review {
  id: string;
  productId: string;
  authorName?: string;
  verified: boolean;
  rating: number;
  body: string;
  variantLabel: string;
  createdAt: string;
  status?: 'published' | 'pending' | 'hidden';
  topics?: ReviewTopic[];
  photos?: ReviewPhoto[];
  helpful?: number;
  helped?: boolean;
}

export interface Product {
  id: string;
  categoryId: string;
  categorySlug: string;
  slug: string;
  name: string;
  collectionLabel: string;
  description: string;
  material: string;
  care: string;
  modelNote?: string;
  basePrice: number;
  comparePrice: number | null;
  weightGrams: number;
  occasions?: OccasionTag[];
  soldCount: number;
  isActive: boolean;
  createdAt: string;
  images: ProductImage[];
  variants: ProductVariant[];
  reviews: Review[];
}

export interface BundleItem {
  productId: string;
  qty: number;
}

export interface Bundle {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  items: BundleItem[];
  discountPercent: number | null;
  bundlePrice: number | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface AppliedBundleSummary {
  bundleId: string;
  title: string;
  discountAmount: number;
  applications: number;
}

export interface LookbookItem {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  videoUrl?: string;
  productIds: string[];
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface MaterialHighlight {
  eyebrow: string;
  title: string;
  subtitle: string;
  body: string;
  imageUrl: string;
  highlights: string[];
  ctaLabel: string;
  ctaUrl: string;
}

export interface SizeChartRow {
  size: string;
  chestCm: string;
  lengthCm: string;
  shoulderCm: string;
  recommendedHeightCm: string;
  recommendedWeightKg: string;
}

export interface SizeChart {
  id: string;
  categorySlug: string;
  title: string;
  note: string;
  rows: SizeChartRow[];
}

export interface Banner {
  id: string;
  slot: BannerSlot;
  eyebrow?: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  videoUrl?: string;
  ctaLabel: string;
  ctaUrl: string;
  metadata?: Record<string, string>;
  startsAt: string;
  /** Empty when the banner has no scheduled end. */
  endsAt: string;
  sortOrder: number;
  isActive: boolean;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  bodyMd: string;
  coverUrl: string;
  category: string;
  status: 'draft' | 'scheduled' | 'published';
  publishedAt: string;
  metaTitle: string;
  metaDesc: string;
  relatedProductSlugs: string[];
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

export interface SiteSettings {
  storeName?: string;
  freeShippingThreshold: number;
  freeShippingEnabled: boolean;
  announcementText?: string;
  materialHighlight?: MaterialHighlight;
  exchangePolicyEnabled: boolean;
  exchangePolicyDays: number;
  exchangePolicySummary: string;
  exchangePolicyTerms: string;
  contactEmail: string;
  contactWhatsapp: string;
  contactAddress: string;
  contactHours: string;
  contactMapUrl?: string;
  shippingProviderMode?: 'mock' | 'biteship' | 'rajaongkir';
}

export interface ShippingArea {
  code: string;
  label: string;
  subdistrict: string;
  district: string;
  city: string;
  province: string;
  postalCode: string;
  zone: 'jabodetabek' | 'jawa' | 'sumatra_bali' | 'luar_jawa' | 'terpencil';
}

export interface ShippingRate {
  id: string;
  courier: string;
  service: string;
  description: string;
  cost: number;
  etdMinDays: number;
  etdMaxDays: number;
  estimatedArrivalLabel: string;
  isFallback?: boolean;
}

export type PaymentMethodId =
  | 'qris'
  | 'va_bca'
  | 'va_mandiri'
  | 'va_bri'
  | 'va_bni'
  | 'ewallet_gopay'
  | 'ewallet_shopeepay'
  | 'ewallet_dana';

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'completed'
  | 'expired'
  | 'cancelled'
  | 'failed';

export interface OrderItemSnapshot {
  variantId: string;
  productId: string;
  productSlug: string;
  nameSnapshot: string;
  colorName: string;
  size: string;
  imageUrl: string;
  priceSnapshot: number;
  qty: number;
}

export interface OrderEvent {
  id: string;
  status: string;
  title: string;
  note: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNo: string;
  userId: string | null;
  customerName: string;
  customerPhone: string;
  shippingAddress: {
    areaCode: string;
    areaLabel: string;
    city: string;
    district: string;
    postalCode: string;
    streetAddress: string;
  };
  courier: string;
  service: string;
  estimatedArrival: string;
  shippingCost: number;
  freeShippingApplied: boolean;
  bundleDiscount?: number;
  appliedBundles?: AppliedBundleSummary[];
  subtotal: number;
  total: number;
  status: OrderStatus;
  paymentStatus: 'pending' | 'settlement' | 'expired' | 'failed';
  paymentMethod: PaymentMethodId;
  paymentCode: string;
  midtransOrderId: string;
  expiresAt: string;
  trackingNo: string | null;
  createdAt: string;
  items: OrderItemSnapshot[];
  events: OrderEvent[];
}

export interface LocalCartItem {
  variantId: string;
  qty: number;
}

export interface ValidatedCartItem {
  variantId: string;
  productId: string;
  productSlug: string;
  name: string;
  colorName: string;
  colorHex: string;
  size: string;
  imageUrl: string;
  unitPrice: number;
  qty: number;
  availableStock: number;
  lineTotal: number;
  issue?: 'out_of_stock' | 'qty_adjusted' | 'unavailable';
  issueMessage?: string;
}

export interface CheckoutDraft {
  name: string;
  phone: string;
  areaCode: string;
  areaLabel: string;
  city: string;
  district: string;
  postalCode: string;
  streetAddress: string;
  shippingRateId: string;
  shippingNeedsSelection?: boolean;
  paymentMethod: PaymentMethodId;
  remember: boolean;
}

export interface UserAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  areaCode: string;
  areaLabel: string;
  city: string;
  district: string;
  postalCode: string;
  streetAddress: string;
  isDefault: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  avatarUrl?: string | null;
  role: 'user' | 'admin';
  addresses: UserAddress[];
}

export type AnalyticsPeriod = '7d' | '30d' | '90d';

export interface AdminFunnelStep {
  event: string;
  label: string;
  count: number;
  stepRatePct: number;
}

export interface AdminTrendPoint {
  date: string;
  label: string;
  orders: number;
  paidOrders: number;
  revenue: number;
}

export interface AdminTopProduct {
  productId: string;
  name: string;
  categorySlug: string;
  unitsSold: number;
  revenue: number;
  imageUrl: string;
}

export interface AdminRegionMetric {
  region: string;
  orders: number;
  revenue: number;
  sharePct: number;
}

export interface AdminCustomerSummary {
  key: string;
  userId: string | null;
  name: string;
  phone: string;
  email: string | null;
  isGuest: boolean;
  orderCount: number;
  paidOrderCount: number;
  totalSpend: number;
  lastOrderAt: string;
  lastOrderNo: string;
  orders: Array<{
    id: string;
    orderNo: string;
    total: number;
    status: OrderStatus;
    paymentStatus: Order['paymentStatus'];
    createdAt: string;
  }>;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: 'user' | 'admin';
  createdAt: string;
}

export interface FunnelMetrics {
  period: AnalyticsPeriod;
  counts: Record<string, number>;
  conversionRatePct: number;
  cartAbandonmentRatePct: number;
  totalOrders: number;
  paidOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
  pendingOrders: number;
  lowStockVariantsCount: number;
  funnelSteps: AdminFunnelStep[];
  trend: AdminTrendPoint[];
  topProducts: AdminTopProduct[];
  regions: AdminRegionMetric[];
}

export interface BootstrapPayload {
  categories: Category[];
  products: Product[];
  banners: Banner[];
  bundles: Bundle[];
  lookbooks: LookbookItem[];
  posts: BlogPost[];
  faqs: FaqItem[];
  sizeCharts: SizeChart[];
  settings: SiteSettings;
}
