import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import {
  LayoutDashboard, Package, ShoppingCart, Users, Tag, BarChart2,
  Settings, LogOut, Menu, X, Search, Filter, Plus, Pencil, Trash2,
  Check, AlertTriangle, Shield, Ban, TrendingUp, TrendingDown,
  Bell, ShoppingBag, Upload, FileDown, Star, MessageSquare, CheckCircle, XCircle, ChevronDown, ChevronUp, Mail,
  FileBarChart2, Calendar, Download, Ticket, FileSpreadsheet, ToggleLeft, ToggleRight, RefreshCw,
  Building2, Truck, FlaskConical, Factory, Archive, AlertCircle, ChevronRight,
  Sparkles, Gift, Megaphone, Layers, GripVertical, Volume2, VolumeX, CreditCard,
  Globe, Phone,
} from "lucide-react";
import { useAdminReviews, useUpdateReviewStatus, useAdminDeleteReview, useReplyToReview } from "@/hooks/useReviews";
import type { AdminReview } from "@/hooks/useReviews";

import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import jsPDF from "jspdf";
import { toast } from "@/hooks/use-toast";

type OrderNotification = {
  kind: "order";
  id: number;
  orderId: number;
  customerName: string;
  customerEmail: string;
  items: { name: string; qty: number; emoji?: string }[];
  total: number;
  createdAt: string;
  read: boolean;
};

type QuestionNotification = {
  kind: "question";
  id: number;
  questionId: number;
  customerName: string;
  question: string;
  productName: string | null;
  createdAt: string;
  read: boolean;
};

type MessageNotification = {
  kind: "message";
  id: number;
  messageId: number;
  name: string;
  email: string;
  message: string;
  createdAt: string;
  read: boolean;
};

const TABS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "products", label: "Products", icon: Package },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "customers", label: "Customers", icon: Users },
  { id: "categories", label: "Categories", icon: Tag },
  { id: "inventory", label: "Inventory", icon: BarChart2 },
  { id: "batches", label: "Batches", icon: Factory },
  { id: "vendors", label: "Vendors", icon: Building2 },
  { id: "raw-materials", label: "Raw Materials", icon: FlaskConical },
  { id: "offers", label: "Offers & Combos", icon: Sparkles },
  { id: "coupons", label: "Coupons", icon: Ticket },
  { id: "bulk", label: "Bulk Import/Export", icon: FileSpreadsheet },
  { id: "sales", label: "Sales Report", icon: FileBarChart2 },
  { id: "variant-report", label: "Variant Report", icon: Layers },
  { id: "reviews", label: "Reviews", icon: Star },
  { id: "questions", label: "Questions", icon: MessageSquare },
  { id: "messages", label: "Messages", icon: Mail },
  { id: "settings", label: "Settings", icon: Settings },
];

const STATUS_OPTIONS = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-900/50 text-yellow-400",
  confirmed: "bg-blue-900/50 text-blue-400",
  processing: "bg-purple-900/50 text-purple-400",
  shipped: "bg-indigo-900/50 text-indigo-400",
  delivered: "bg-green-900/50 text-green-400",
  cancelled: "bg-red-900/50 text-red-400",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${STATUS_COLORS[status] ?? "bg-gray-700 text-gray-400"}`}>
      {status}
    </span>
  );
}

function apiHeaders() {
  const token = localStorage.getItem("farm_token");
  return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

type SizeVariant = { price: number; stock: number };
type Product = { id: number; name: string; slug: string; price: number; stock: number; featured: boolean | null; images?: string[] | null; emoji?: string | null; description?: string | null; badge?: string | null; originalPrice?: number | null; rating: number; reviewCount: number; discount?: number | null; categoryId?: number | null; sizes?: Record<string, SizeVariant> };
type Order = { id: number; userId: number; status: string; total: number; paymentMethod: string; paymentStatus: string; createdAt: string; shippingAddress?: Record<string, string> | null; items?: { id: number; name: string; quantity: number; price: number }[] };
type Customer = { id: number; name: string; email: string; phone?: string | null; role: string; blocked: boolean; createdAt: string; orderCount?: number; totalSpent?: number };
type Category = { id: number; name: string; slug: string; emoji?: string | null; description?: string | null; productCount?: number };


export default function AdminPage() {
  const [, navigate] = useLocation();
  const { isAuthenticated, isAdmin, logout } = useAuth();
  const [tab, setTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [inventory, setInventory] = useState<Product[]>([]);
  const [loading, setLoading] = useState({ products: true, orders: true, customers: true, categories: true, inventory: true });

  const [restockingId, setRestockingId] = useState<number | null>(null);
  const [restockValue, setRestockValue] = useState("");
  const [bulkStockEdits, setBulkStockEdits] = useState<Record<number, string>>({});
  const [bulkSaving, setBulkSaving] = useState(false);
  const [expandedInventory, setExpandedInventory] = useState<Set<number>>(new Set());
  const [sizeStockEdits, setSizeStockEdits] = useState<Record<number, Record<string, string>>>({});
  const [sizeSaving, setSizeSaving] = useState<number | null>(null);

  // ── Order Notification Sound ─────────────────────────────────────────────────
  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => localStorage.getItem("admin_sound") !== "off");
  const audioContextRef = useRef<AudioContext | null>(null);
  const newOrderAlertRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [newOrderAlert, setNewOrderAlert] = useState<{ count: number; name: string } | null>(null);

  function playOrderSound() {
    if (!audioEnabled) return;
    try {
      if (!audioContextRef.current || audioContextRef.current.state === "closed") {
        audioContextRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === "suspended") ctx.resume();
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      const noteDuration = 0.18;
      const gap = 0.1;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        const t = ctx.currentTime + i * (noteDuration + gap);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.45, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + noteDuration);
        osc.start(t);
        osc.stop(t + noteDuration + 0.05);
      });
    } catch { /* silently ignore if audio not available */ }
  }

  function toggleSound() {
    setAudioEnabled((prev) => {
      const next = !prev;
      localStorage.setItem("admin_sound", next ? "on" : "off");
      return next;
    });
  }

  // ── Admin Settings ────────────────────────────────────────────────────────────
  const SETTINGS_DEFAULTS = {
    store_name: "Farm By Gaavwala", store_email: "hello@farmgaavwala.com",
    whatsapp_number: "+91 98765 43210", store_address: "123 Farm Road, Rural India",
    free_delivery_above: "999", standard_delivery_charge: "49", express_delivery_charge: "99",
    cod_enabled: "true", razorpay_enabled: "true",
    phone_number: "", support_email: "", city: "", state: "", pincode: "", google_maps_url: "",
    facebook_url: "", instagram_url: "", youtube_url: "", twitter_url: "", linkedin_url: "", whatsapp_chat_url: "",
    show_phone: "true", show_whatsapp: "true", show_email: "true", show_address: "true",
  };
  type SettingsKey = keyof typeof SETTINGS_DEFAULTS;
  const [storeSettings, setStoreSettings] = useState<typeof SETTINGS_DEFAULTS>({ ...SETTINGS_DEFAULTS });
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState<string | null>(null);

  async function loadSettings() {
    if (settingsLoaded) return;
    try {
      const res = await fetch("/api/admin/settings", { headers: apiHeaders() });
      if (res.ok) {
        const data = await res.json();
        setStoreSettings((prev) => ({ ...prev, ...data }));
        setSettingsLoaded(true);
      }
    } catch { /* silent */ }
  }

  async function saveSettings(section: string, keys: SettingsKey[]) {
    setSettingsSaving(section);
    try {
      const payload: Record<string, string> = {};
      keys.forEach((k) => { payload[k] = storeSettings[k]; });
      const res = await fetch("/api/admin/settings", { method: "PUT", headers: apiHeaders(), body: JSON.stringify(payload) });
      if (res.ok) {
        const updated = await res.json();
        setStoreSettings((prev) => ({ ...prev, ...updated }));
        toast({ title: "Settings saved!", description: `${section} updated successfully.` });
      } else {
        toast({ title: "Save failed", variant: "destructive" });
      }
    } finally {
      setSettingsSaving(null);
    }
  }

  const [sizeActions, setSizeActions] = useState<Record<number, Record<string, { mode: "restock" | "deduct" | null; qty: string }>>>({});
  const [sizeActionSaving, setSizeActionSaving] = useState<string | null>(null);

  type InvHistoryEntry = { id: number; productId: number; productName: string | null; size: string; action: string; quantity: number; beforeStock: number; afterStock: number; notes: string | null; adminUserId: number | null; adminEmail: string | null; createdAt: string };
  const [invHistory, setInvHistory] = useState<InvHistoryEntry[]>([]);
  const [invHistoryLoading, setInvHistoryLoading] = useState(false);
  const [showInvHistory, setShowInvHistory] = useState(false);
  const [invHistoryProductId, setInvHistoryProductId] = useState<number | null>(null);

  type InvVariantRow = { productId: number; productName: string; emoji: string; size: string; currentStock: number; price: number; qtySold: number; revenue: number };
  const [invVariantReport, setInvVariantReport] = useState<InvVariantRow[]>([]);
  const [invVariantLoading, setInvVariantLoading] = useState(false);
  const [showInvVariantReport, setShowInvVariantReport] = useState(false);
  const [topProducts, setTopProducts] = useState<{ name: string; emoji: string; revenue: number; qty: number; sizeBreakdown?: { size: string; qty: number; revenue: number }[] }[]>([]);
  const [revenueData, setRevenueData] = useState<{ month: string; revenue: number }[]>([]);
  const [weeklyData, setWeeklyData] = useState<{ day: string; orders: number }[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);

  const [productSearch, setProductSearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");

  // ── Sales Report ─────────────────────────────────────────────
  type SalesSummary = { totalOrders: number; totalQuantity: number; totalSales: number; revenue: number };
  type SalesRow = { period: string; emoji?: string; orders: number; quantity: number; total: number; revenue: number };
  const [reportType, setReportType] = useState<"date" | "month" | "year" | "product" | "category">("month");
  const [reportStart, setReportStart] = useState(() => `${new Date().getFullYear()}-01-01`);
  const [reportEnd, setReportEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [reportSummary, setReportSummary] = useState<SalesSummary>({ totalOrders: 0, totalQuantity: 0, totalSales: 0, revenue: 0 });
  const [reportRows, setReportRows] = useState<SalesRow[]>([]);
  const [reportLoading, setReportLoading] = useState(false);

  // ── Year-over-Year ───────────────────────────────────────────
  type YoYEntry = Record<string, number | string>;
  type YoYData = { years: number[]; data: YoYEntry[]; yearTotals: Record<number, { orders: number; total: number; revenue: number }> };
  const [yoyData, setYoyData] = useState<YoYData | null>(null);
  const [yoyMetric, setYoyMetric] = useState<"total" | "revenue">("revenue");

  // ── Variant Report ───────────────────────────────────────────
  type VariantStat = { size: string; totalQty: number; totalRevenue: number; orderCount: number; remainingStock: number; productCount: number };
  type VariantPivotRow = Record<string, unknown>;
  const [variantStats, setVariantStats] = useState<VariantStat[]>([]);
  const [variantMonthData, setVariantMonthData] = useState<VariantPivotRow[]>([]);
  const [variantYearData, setVariantYearData] = useState<VariantPivotRow[]>([]);
  const [variantDateData, setVariantDateData] = useState<VariantPivotRow[]>([]);
  const [variantTopSeller, setVariantTopSeller] = useState<VariantStat | null>(null);
  const [variantLoading, setVariantLoading] = useState(false);

  // ── Coupons ──────────────────────────────────────────────────
  type Coupon = { id: number; code: string; name: string; description: string | null; discountType: "percentage" | "fixed"; discountValue: number; minOrderAmount: number; maxDiscountAmount: number | null; usageLimit: number | null; perUserLimit: number; usedCount: number; active: boolean; expiresAt: string | null; createdAt: string; totalDiscountGiven: number; orderCount: number; isExpired: boolean; remainingUsage: number | null; };
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [couponModal, setCouponModal] = useState<"" | "create" | "edit">("");
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [couponSaving, setCouponSaving] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: "", name: "", description: "", discountType: "percentage" as "percentage" | "fixed",
    discountValue: "", minOrderAmount: "0", maxDiscountAmount: "", usageLimit: "", perUserLimit: "1",
    active: true, expiresAt: "",
  });

  // ── Bulk Import/Export ────────────────────────────────────────
  type BulkEntity = "products" | "orders" | "coupons" | "vendors" | "raw-materials" | "inventory" | "reviews";
  const [bulkEntity, setBulkEntity] = useState<BulkEntity>("products");
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkResult, setBulkResult] = useState<{ total: number; imported: number; updated: number; failed: number; errors: { row: number; error: string }[] } | null>(null);
  const [bulkUpdateExisting, setBulkUpdateExisting] = useState(false);

  // ── Vendors ───────────────────────────────────────────────────
  type Vendor = { id: number; name: string; companyName: string | null; contactPerson: string | null; mobile: string | null; email: string | null; gstNumber: string | null; address: string | null; city: string | null; state: string | null; pincode: string | null; notes: string | null; createdAt: string; purchaseCount: number; totalSpent: number };
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [vendorsLoading, setVendorsLoading] = useState(false);
  const [vendorSearch, setVendorSearch] = useState("");
  const [vendorModal, setVendorModal] = useState<"" | "create" | "edit">("");
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [vendorForm, setVendorForm] = useState({ name: "", companyName: "", contactPerson: "", mobile: "", email: "", gstNumber: "", address: "", city: "", state: "", pincode: "", notes: "" });
  const [vendorSaving, setVendorSaving] = useState(false);
  const [vendorPurchaseHistory, setVendorPurchaseHistory] = useState<{ id: number; materialName: string | null; unit: string | null; invoiceNumber: string | null; purchaseDate: string; quantityPurchased: number; finalAmount: number }[]>([]);
  const [vendorHistoryId, setVendorHistoryId] = useState<number | null>(null);

  // ── Raw Materials ─────────────────────────────────────────────
  type RawMaterial = { id: number; name: string; category: string | null; unit: string; currentStock: number; minStockLevel: number; vendorId: number | null; vendorName: string | null; costPrice: number; notes: string | null; createdAt: string; stockStatus: "ok" | "low" | "out" };
  const [rawMaterials, setRawMaterials] = useState<RawMaterial[]>([]);
  const [rawMatsLoading, setRawMatsLoading] = useState(false);
  const [rawMatSearch, setRawMatSearch] = useState("");
  const [rawMatModal, setRawMatModal] = useState<"" | "create" | "edit" | "purchase">("");
  const [editingRawMat, setEditingRawMat] = useState<RawMaterial | null>(null);
  const [rawMatForm, setRawMatForm] = useState({ name: "", category: "", unit: "kg", currentStock: "0", minStockLevel: "0", vendorId: "", costPrice: "0", notes: "" });
  const [rawMatSaving, setRawMatSaving] = useState(false);

  type Purchase = { id: number; materialId: number; materialName: string | null; unit: string | null; vendorId: number | null; vendorName: string | null; invoiceNumber: string | null; purchaseDate: string; quantityPurchased: number; unitPrice: number; totalAmount: number; gstAmount: number; finalAmount: number; notes: string | null; createdAt: string };
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [purchasesLoading, setPurchasesLoading] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState({ materialId: "", vendorId: "", invoiceNumber: "", purchaseDate: new Date().toISOString().slice(0, 10), quantityPurchased: "", unitPrice: "", gstAmount: "0", notes: "" });
  const [purchaseSaving, setPurchaseSaving] = useState(false);

  // ── Inventory Batches ─────────────────────────────────────────
  type Batch = { id: number; batchNumber: string; productId: number; productName: string | null; productEmoji: string | null; manufacturingDate: string; expiryDate: string | null; quantity: number; currentStock: number; flavor: string | null; notes: string | null; createdAt: string; batchAgeDays: number; daysUntilExpiry: number | null; expiryStatus: "ok" | "expiring_soon" | "expired" };
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const [batchSearch, setBatchSearch] = useState("");
  const [batchModal, setBatchModal] = useState<"" | "create" | "edit">("");
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);
  const [batchForm, setBatchForm] = useState({ batchNumber: "", productId: "", size: "100g", manufacturingDate: new Date().toISOString().slice(0, 10), expiryDate: "", quantity: "", flavor: "", notes: "" });
  const [batchSaving, setBatchSaving] = useState(false);
  const [nextBatchNumber, setNextBatchNumber] = useState("FGW-2026-001");

  // ── Manufacturing Stats ───────────────────────────────────────
  type MfgStats = { totalVendors: number; totalMaterials: number; lowStockMaterials: number; outOfStockMaterials: number; expiringSoon: number; expiredBatches: number; totalPurchaseCost: number; recentPurchases: { id: number; materialName: string | null; vendorName: string | null; invoiceNumber: string | null; purchaseDate: string; finalAmount: number }[] };
  const [mfgStats, setMfgStats] = useState<MfgStats | null>(null);

  // ── Offers & Combos ───────────────────────────────────────────
  type OfferProduct = { id: number; productId: number; quantity: number; role: string; sortOrder: number; name: string; emoji: string | null; price: number; slug: string };
  type Offer = { id: number; name: string; description: string | null; image: string | null; offerType: string; offerPrice: number | null; originalPrice: number | null; discountPercent: number | null; savings: number | null; minQty: number | null; bundleSize: number | null; buyQty: number | null; getQty: number | null; announcementText: string | null; active: boolean; featured: boolean; live: boolean; sortOrder: number; startsAt: string | null; endsAt: string | null; createdAt: string; products: OfferProduct[] };
  type Announcement = { id: number; message: string; emoji: string | null; link: string | null; active: boolean; sortOrder: number; startsAt: string | null; endsAt: string | null; createdAt: string };
  const [offers, setOffers] = useState<Offer[]>([]);
  const [offersLoading, setOffersLoading] = useState(false);
  const [offerSearch, setOfferSearch] = useState("");
  const [offerModal, setOfferModal] = useState<"" | "create" | "edit" | "products">("");
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [offerSaving, setOfferSaving] = useState(false);
  const [offerStats, setOfferStats] = useState({ totalOffers: 0, activeOffers: 0, featuredOffers: 0 });
  const nowLocalString = () => { const d = new Date(); d.setSeconds(0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const defaultOfferForm = { name: "", description: "", offerType: "combo", offerPrice: "", originalPrice: "", discountPercent: "", minQty: "1", bundleSize: "", buyQty: "", getQty: "", announcementText: "", active: true, featured: true, sortOrder: "0", startsAt: "", endsAt: "" };
  const [offerForm, setOfferForm] = useState(defaultOfferForm);
  const [offerProductSelections, setOfferProductSelections] = useState<{ productId: string; quantity: string; role: string }[]>([{ productId: "", quantity: "1", role: "included" }]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(false);
  const [announcementModal, setAnnouncementModal] = useState<"" | "create" | "edit">("");
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [announcementSaving, setAnnouncementSaving] = useState(false);
  const [announcementForm, setAnnouncementForm] = useState({ message: "", emoji: "🌿", link: "", active: true, sortOrder: "0", startsAt: "", endsAt: "" });

  const fetchYoY = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const token = localStorage.getItem("farm_token");
      const res = await fetch("/api/admin/sales-report/yoy", { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setYoyData(await res.json());
    } catch { /* silent */ }
  }, [isAdmin]);

  const fetchSalesReport = useCallback(async (type = reportType, start = reportStart, end = reportEnd) => {
    if (!isAdmin) return;
    setReportLoading(true);
    try {
      const token = localStorage.getItem("farm_token");
      const params = new URLSearchParams({ type, startDate: start, endDate: end });
      const res = await fetch(`/api/admin/sales-report?${params}`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setReportSummary(data.summary ?? { totalOrders: 0, totalQuantity: 0, totalSales: 0, revenue: 0 });
        setReportRows(data.rows ?? []);
      }
    } catch { /* silent */ } finally {
      setReportLoading(false);
    }
  }, [isAdmin, reportType, reportStart, reportEnd]);

  const fetchCoupons = useCallback(async () => {
    if (!isAdmin) return;
    setCouponsLoading(true);
    try {
      const token = localStorage.getItem("farm_token");
      const res = await fetch("/api/admin/coupons", { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setCoupons(await res.json());
    } catch { /* silent */ } finally { setCouponsLoading(false); }
  }, [isAdmin]);

  async function handleSaveCoupon(e: React.FormEvent) {
    e.preventDefault();
    setCouponSaving(true);
    try {
      const payload = {
        code: couponForm.code,
        name: couponForm.name,
        description: couponForm.description || null,
        discountType: couponForm.discountType,
        discountValue: parseInt(couponForm.discountValue) || 0,
        minOrderAmount: parseInt(couponForm.minOrderAmount) || 0,
        maxDiscountAmount: couponForm.maxDiscountAmount ? parseInt(couponForm.maxDiscountAmount) : null,
        usageLimit: couponForm.usageLimit ? parseInt(couponForm.usageLimit) : null,
        perUserLimit: parseInt(couponForm.perUserLimit) || 1,
        active: couponForm.active,
        expiresAt: couponForm.expiresAt || null,
      };
      const token = localStorage.getItem("farm_token");
      const url = couponModal === "edit" && editingCoupon ? `/api/admin/coupons/${editingCoupon.id}` : "/api/admin/coupons";
      const method = couponModal === "edit" ? "PUT" : "POST";
      const res = await fetch(url, { method, headers: { ...apiHeaders(), "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (res.ok) { setCouponModal(""); await fetchCoupons(); toast({ title: couponModal === "edit" ? "Coupon updated" : "Coupon created" }); }
      else { const data = await res.json(); toast({ title: "Error", description: data.error ?? "Failed to save coupon", variant: "destructive" }); }
    } finally { setCouponSaving(false); }
  }

  async function handleToggleCoupon(id: number) {
    const token = localStorage.getItem("farm_token");
    const res = await fetch(`/api/admin/coupons/${id}/toggle`, { method: "PATCH", headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) await fetchCoupons();
  }

  async function handleDeleteCoupon(id: number) {
    if (!confirm("Delete this coupon? This cannot be undone.")) return;
    const token = localStorage.getItem("farm_token");
    await fetch(`/api/admin/coupons/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    await fetchCoupons();
  }

  function openCreateCoupon() {
    setCouponForm({ code: "", name: "", description: "", discountType: "percentage", discountValue: "", minOrderAmount: "0", maxDiscountAmount: "", usageLimit: "", perUserLimit: "1", active: true, expiresAt: "" });
    setEditingCoupon(null);
    setCouponModal("create");
  }

  function openEditCoupon(c: Coupon) {
    setCouponForm({
      code: c.code, name: c.name, description: c.description ?? "", discountType: c.discountType,
      discountValue: String(c.discountValue), minOrderAmount: String(c.minOrderAmount),
      maxDiscountAmount: c.maxDiscountAmount != null ? String(c.maxDiscountAmount) : "",
      usageLimit: c.usageLimit != null ? String(c.usageLimit) : "",
      perUserLimit: String(c.perUserLimit), active: c.active,
      expiresAt: c.expiresAt ? c.expiresAt.slice(0, 16) : "",
    });
    setEditingCoupon(c);
    setCouponModal("edit");
  }

  const BULK_ENTITY_META: Record<string, { label: string; emoji: string; exportPath: string; importPath?: string; templatePath?: string; importable: boolean; description: string; importNote?: string }> = {
    products:       { label: "Products",          emoji: "📦", exportPath: "/api/admin/products/export",      importPath: "/api/admin/products/import",      templatePath: "/api/admin/products/import-template",      importable: true,  description: "All 22 products — name, price, stock, category, images, badge, emoji.",    importNote: "Up to 500 rows. Columns: Name, Category, Price (₹), Stock Qty, Image URL, Featured (yes/no), Active (yes/no), Emoji, Badge, Description." },
    orders:         { label: "Orders",            emoji: "🛒", exportPath: "/api/admin/orders/export",                                                                                                                  importable: false, description: "All 35 orders — customer name, address, items, payment status, totals." },
    coupons:        { label: "Coupons",           emoji: "🎟️", exportPath: "/api/admin/coupons/export",       importPath: "/api/admin/coupons/import",       templatePath: "/api/admin/coupons/import-template",       importable: true,  description: "All discount coupons — code, discount value, usage limits, expiry.",         importNote: "Columns: Code, Name, Discount Type (percent/flat), Discount Value, Min Order (₹), Max Discount (₹), Usage Limit, Per User Limit, Active (yes/no), Expires At (YYYY-MM-DD)." },
    vendors:        { label: "Vendors",           emoji: "🏭", exportPath: "/api/admin/vendors/export",       importPath: "/api/admin/vendors/import",       templatePath: "/api/admin/vendors/import-template",       importable: true,  description: "All 5 vendor partners — contact, GST, address, city, state.",              importNote: "Columns: Name, Company Name, Contact Person, Mobile, Email, GST Number, Address, City, State, Pincode, Notes." },
    "raw-materials":{ label: "Raw Materials",     emoji: "🌾", exportPath: "/api/admin/raw-materials/export", importPath: "/api/admin/raw-materials/import", templatePath: "/api/admin/raw-materials/import-template", importable: true,  description: "All 18 raw materials — category, unit, stock, cost price, vendor.",         importNote: "Columns: Name, Category, Unit, Current Stock, Min Stock Level, Vendor Name, Cost Price (₹), Notes." },
    inventory:      { label: "Inventory Batches", emoji: "📋", exportPath: "/api/admin/inventory/export",                                                                                                               importable: false, description: "All 24 inventory batches — batch numbers, dates, product, stock levels." },
    reviews:        { label: "Reviews",           emoji: "⭐", exportPath: "/api/admin/reviews/export",                                                                                                                 importable: false, description: "All 35 product reviews — rating, comment, product, reviewer, status." },
  };

  async function handleBulkExport(format: "xlsx" | "csv") {
    const meta = BULK_ENTITY_META[bulkEntity];
    const token = localStorage.getItem("farm_token");
    const res = await fetch(`${meta.exportPath}?format=${format}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { toast({ title: "Export failed", variant: "destructive" }); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${bulkEntity}.${format}`; a.click();
    URL.revokeObjectURL(url);
    toast({ title: `${meta.label} exported!`, description: `Downloaded as ${bulkEntity}.${format}` });
  }

  async function handleBulkTemplate() {
    const meta = BULK_ENTITY_META[bulkEntity];
    if (!meta.templatePath) return;
    const token = localStorage.getItem("farm_token");
    const res = await fetch(meta.templatePath, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${bulkEntity}-import-template.xlsx`; a.click();
    URL.revokeObjectURL(url);
  }

  async function handleBulkImport() {
    const meta = BULK_ENTITY_META[bulkEntity];
    if (!bulkFile || !meta.importPath) return;
    setBulkImporting(true);
    setBulkResult(null);
    try {
      const token = localStorage.getItem("farm_token");
      const fd = new FormData();
      fd.append("file", bulkFile);
      const res = await fetch(`${meta.importPath}?update=${bulkUpdateExisting}`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
      const data = await res.json();
      if (res.ok) { setBulkResult(data); setBulkFile(null); }
      else { toast({ title: "Import failed", description: data.error, variant: "destructive" }); }
    } finally { setBulkImporting(false); }
  }

  // ── Manufacturing fetch functions ─────────────────────────────
  const fetchVendors = useCallback(async () => {
    if (!isAdmin) return;
    setVendorsLoading(true);
    try {
      const res = await fetch("/api/admin/vendors", { headers: apiHeaders() });
      if (res.ok) setVendors(await res.json());
    } catch { /* silent */ } finally { setVendorsLoading(false); }
  }, [isAdmin]);

  const fetchRawMaterials = useCallback(async () => {
    if (!isAdmin) return;
    setRawMatsLoading(true);
    try {
      const res = await fetch("/api/admin/raw-materials", { headers: apiHeaders() });
      if (res.ok) setRawMaterials(await res.json());
    } catch { /* silent */ } finally { setRawMatsLoading(false); }
  }, [isAdmin]);

  const fetchPurchases = useCallback(async () => {
    if (!isAdmin) return;
    setPurchasesLoading(true);
    try {
      const res = await fetch("/api/admin/raw-material-purchases", { headers: apiHeaders() });
      if (res.ok) setPurchases(await res.json());
    } catch { /* silent */ } finally { setPurchasesLoading(false); }
  }, [isAdmin]);

  const fetchBatches = useCallback(async () => {
    if (!isAdmin) return;
    setBatchesLoading(true);
    try {
      const res = await fetch("/api/admin/inventory-batches", { headers: apiHeaders() });
      if (res.ok) setBatches(await res.json());
    } catch { /* silent */ } finally { setBatchesLoading(false); }
  }, [isAdmin]);

  const fetchMfgStats = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch("/api/admin/manufacturing-stats", { headers: apiHeaders() });
      if (res.ok) setMfgStats(await res.json());
    } catch { /* silent */ }
  }, [isAdmin]);

  const fetchNextBatchNumber = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/inventory-batches/next-batch-number", { headers: apiHeaders() });
      if (res.ok) { const d = await res.json(); setNextBatchNumber(d.batchNumber); }
    } catch { /* silent */ }
  }, []);

  const fetchOffers = useCallback(async () => {
    if (!isAdmin) return;
    setOffersLoading(true);
    try {
      const [offersRes, statsRes] = await Promise.all([
        fetch("/api/admin/offers", { headers: apiHeaders() }),
        fetch("/api/admin/offer-stats", { headers: apiHeaders() }),
      ]);
      if (offersRes.ok) setOffers(await offersRes.json());
      if (statsRes.ok) setOfferStats(await statsRes.json());
    } catch { /* silent */ } finally { setOffersLoading(false); }
  }, [isAdmin]);

  const fetchAnnouncements = useCallback(async () => {
    if (!isAdmin) return;
    setAnnouncementsLoading(true);
    try {
      const res = await fetch("/api/admin/announcements", { headers: apiHeaders() });
      if (res.ok) setAnnouncements(await res.json());
    } catch { /* silent */ } finally { setAnnouncementsLoading(false); }
  }, [isAdmin]);

  useEffect(() => {
    if (tab === "sales") { fetchSalesReport(); fetchYoY(); }
    if (tab === "coupons") { fetchCoupons(); }
    if (tab === "vendors") { fetchVendors(); }
    if (tab === "raw-materials") { fetchRawMaterials(); fetchPurchases(); fetchVendors(); }
    if (tab === "batches") { fetchBatches(); }
    if (tab === "dashboard") { fetchMfgStats(); }
    if (tab === "offers") { fetchOffers(); fetchAnnouncements(); }
  }, [tab]);

  function exportSalesCSV() {
    const isProductOrCategory = reportType === "product" || reportType === "category";
    const header = isProductOrCategory
      ? ["Name", "Total Orders", "Qty Sold", "Total Sales (₹)", "Revenue (₹)"]
      : ["Period", "Total Orders", "Qty Sold", "Total Sales (₹)", "Revenue (₹)"];
    const csvRows = [
      header.join(","),
      ...reportRows.map((r) =>
        [
          `"${r.period}"`,
          r.orders,
          r.quantity,
          r.total,
          r.revenue,
        ].join(",")
      ),
      "",
      `"TOTAL","${reportSummary.totalOrders}","${reportSummary.totalQuantity}","${reportSummary.totalSales}","${reportSummary.revenue}"`,
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales-report-${reportType}-${reportStart}-to-${reportEnd}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportSalesPDF() {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = 210;
    const margin = 14;
    const colW = [62, 28, 24, 36, 36];
    const reportLabels: Record<string, string> = {
      date: "Date-wise", month: "Month-wise", year: "Year-wise",
      product: "Product-wise", category: "Category-wise",
    };

    // ── Header bar ──────────────────────────────────────────────
    doc.setFillColor(20, 45, 20);
    doc.rect(0, 0, W, 36, "F");
    doc.setTextColor(212, 160, 23);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("Farm By Gaavwala", margin, 14);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(200, 200, 180);
    doc.text("Pure · Natural · Direct from Indian Farms", margin, 21);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("SALES REPORT", W - margin, 13, { align: "right" });
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(200, 200, 180);
    doc.text(`${reportLabels[reportType]} · ${reportStart} to ${reportEnd}`, W - margin, 20, { align: "right" });
    doc.text(`Generated: ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`, W - margin, 26, { align: "right" });

    // ── Summary cards ────────────────────────────────────────────
    let y = 44;
    const cards = [
      { label: "Total Orders", value: reportSummary.totalOrders.toLocaleString("en-IN") },
      { label: "Qty Sold", value: reportSummary.totalQuantity.toLocaleString("en-IN") },
      { label: "Total Sales", value: `Rs.${reportSummary.totalSales.toLocaleString("en-IN")}` },
      { label: "Revenue (Paid)", value: `Rs.${reportSummary.revenue.toLocaleString("en-IN")}` },
    ];
    const cardW = (W - margin * 2 - 9) / 4;
    cards.forEach((card, i) => {
      const cx = margin + i * (cardW + 3);
      doc.setFillColor(240, 248, 240);
      doc.roundedRect(cx, y, cardW, 18, 2, 2, "F");
      doc.setTextColor(80, 120, 80);
      doc.setFontSize(7);
      doc.setFont("helvetica", "normal");
      doc.text(card.label, cx + cardW / 2, y + 6, { align: "center" });
      doc.setTextColor(20, 60, 20);
      doc.setFontSize(9.5);
      doc.setFont("helvetica", "bold");
      doc.text(card.value, cx + cardW / 2, y + 13, { align: "center" });
    });

    // ── Table header ─────────────────────────────────────────────
    y += 26;
    const isProductOrCategory = reportType === "product" || reportType === "category";
    const headers = [
      isProductOrCategory ? "Name" : "Period",
      "Orders", "Qty Sold", "Total Sales", "Revenue (Paid)",
    ];
    doc.setFillColor(20, 45, 20);
    doc.rect(margin, y - 5, W - margin * 2, 8, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    let cx = margin + 2;
    headers.forEach((h, i) => {
      const align = i === 0 ? "left" : "right";
      const x = i === 0 ? cx : margin + colW.slice(0, i + 1).reduce((a, b) => a + b, 0) - 2;
      doc.text(h, x, y, { align });
    });

    // ── Table rows ───────────────────────────────────────────────
    y += 5;
    doc.setFontSize(7.5);
    reportRows.forEach((row, idx) => {
      if (y > 270) {
        doc.addPage();
        y = 20;
        doc.setFillColor(20, 45, 20);
        doc.rect(margin, y - 5, W - margin * 2, 8, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        cx = margin + 2;
        headers.forEach((h, i) => {
          const x = i === 0 ? cx : margin + colW.slice(0, i + 1).reduce((a, b) => a + b, 0) - 2;
          doc.text(h, x, y, { align: i === 0 ? "left" : "right" });
        });
        y += 5;
        doc.setFont("helvetica", "normal");
      }
      const bg = idx % 2 === 0 ? [255, 255, 255] : [247, 251, 247];
      doc.setFillColor(bg[0], bg[1], bg[2]);
      doc.rect(margin, y - 4, W - margin * 2, 6.5, "F");
      doc.setTextColor(30, 30, 30);
      doc.setFont("helvetica", "normal");
      const name = row.period.length > 30 ? row.period.slice(0, 28) + "…" : row.period;
      doc.text(name, margin + 2, y);
      doc.text(String(row.orders), margin + colW[0] + colW[1] - 2, y, { align: "right" });
      doc.text(String(row.quantity), margin + colW[0] + colW[1] + colW[2] - 2, y, { align: "right" });
      doc.setTextColor(180, 100, 0);
      doc.text(`Rs.${row.total.toLocaleString("en-IN")}`, margin + colW[0] + colW[1] + colW[2] + colW[3] - 2, y, { align: "right" });
      doc.setTextColor(30, 130, 60);
      doc.text(`Rs.${row.revenue.toLocaleString("en-IN")}`, W - margin - 2, y, { align: "right" });
      y += 6.5;
    });

    // ── Grand total row ──────────────────────────────────────────
    y += 1;
    doc.setFillColor(20, 45, 20);
    doc.rect(margin, y - 4, W - margin * 2, 8, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.text("GRAND TOTAL", margin + 2, y + 0.5);
    doc.text(String(reportSummary.totalOrders), margin + colW[0] + colW[1] - 2, y + 0.5, { align: "right" });
    doc.text(String(reportSummary.totalQuantity), margin + colW[0] + colW[1] + colW[2] - 2, y + 0.5, { align: "right" });
    doc.text(`Rs.${reportSummary.totalSales.toLocaleString("en-IN")}`, margin + colW[0] + colW[1] + colW[2] + colW[3] - 2, y + 0.5, { align: "right" });
    doc.text(`Rs.${reportSummary.revenue.toLocaleString("en-IN")}`, W - margin - 2, y + 0.5, { align: "right" });

    // ── Footer ───────────────────────────────────────────────────
    y += 16;
    doc.setTextColor(150, 150, 150);
    doc.setFontSize(7);
    doc.setFont("helvetica", "italic");
    doc.text("This is a system-generated report from Farm By Gaavwala admin panel.", W / 2, y, { align: "center" });

    doc.save(`sales-report-${reportType}-${reportStart}-to-${reportEnd}.pdf`);
  }

  const [reviewStatusFilter, setReviewStatusFilter] = useState("all");
  const [reviewSearch, setReviewSearch] = useState("");
  const [expandedReplyId, setExpandedReplyId] = useState<number | null>(null);
  const [replyTexts, setReplyTexts] = useState<Record<number, string>>({});

  // ── Admin Questions Tab ──────────────────────────────────────────
  type AdminAnswer = { id: number; answer: string; isAdmin: boolean; userName: string; createdAt: string };
  type AdminQuestion = {
    id: number; question: string; userName: string; productName: string | null;
    productId: number; createdAt: string; answers: AdminAnswer[];
  };
  const [adminQuestions, setAdminQuestions] = useState<AdminQuestion[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [questionSearch, setQuestionSearch] = useState("");
  const [questionFilter, setQuestionFilter] = useState<"all" | "unanswered" | "answered">("all");
  const [expandedQId, setExpandedQId] = useState<number | null>(null);
  const [answerTexts, setAnswerTexts] = useState<Record<number, string>>({});
  const [answerSubmitting, setAnswerSubmitting] = useState<number | null>(null);

  const loadAdminQuestions = useCallback(async () => {
    if (!isAdmin) return;
    setQuestionsLoading(true);
    try {
      const token = localStorage.getItem("farm_token");
      const res = await fetch("/api/admin/questions", { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setAdminQuestions(await res.json());
    } catch { /* silent */ } finally {
      setQuestionsLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (tab === "questions") loadAdminQuestions();
  }, [tab, loadAdminQuestions]);

  const filteredQuestions = useMemo(() => {
    let qs = adminQuestions;
    if (questionFilter === "unanswered") qs = qs.filter((q) => q.answers.length === 0);
    if (questionFilter === "answered") qs = qs.filter((q) => q.answers.length > 0);
    if (questionSearch) {
      const s = questionSearch.toLowerCase();
      qs = qs.filter((q) =>
        q.question.toLowerCase().includes(s) ||
        q.userName.toLowerCase().includes(s) ||
        (q.productName ?? "").toLowerCase().includes(s),
      );
    }
    return qs;
  }, [adminQuestions, questionFilter, questionSearch]);

  const submitAnswer = async (questionId: number) => {
    const text = (answerTexts[questionId] ?? "").trim();
    if (!text) return;
    setAnswerSubmitting(questionId);
    try {
      const token = localStorage.getItem("farm_token");
      const res = await fetch(`/api/questions/${questionId}/answers`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ answer: text }),
      });
      if (!res.ok) throw new Error("Failed");
      setAnswerTexts((prev) => ({ ...prev, [questionId]: "" }));
      await loadAdminQuestions();
      toast({ title: "Answer posted", description: "Your answer is now visible to customers." });
    } catch {
      toast({ title: "Failed to post answer", variant: "destructive" });
    } finally {
      setAnswerSubmitting(null);
    }
  };

  const { data: adminReviews = [], isLoading: reviewsLoading } = useAdminReviews({ status: reviewStatusFilter === "all" ? undefined : reviewStatusFilter });
  const updateReviewStatus = useUpdateReviewStatus();
  const adminDeleteReview = useAdminDeleteReview();
  const replyToReview = useReplyToReview();

  const filteredReviews = useMemo(() => adminReviews.filter((r) => {
    if (!reviewSearch) return true;
    return (
      r.userName.toLowerCase().includes(reviewSearch.toLowerCase()) ||
      (r.title ?? "").toLowerCase().includes(reviewSearch.toLowerCase()) ||
      (r.comment ?? "").toLowerCase().includes(reviewSearch.toLowerCase()) ||
      (r.productName ?? "").toLowerCase().includes(reviewSearch.toLowerCase())
    );
  }), [adminReviews, reviewSearch]);

  const reviewProductRatings = useMemo(() => {
    const map: Record<string, { name: string; total: number; count: number }> = {};
    adminReviews.forEach((r) => {
      const key = r.productName ?? `Product #${r.productId}`;
      if (!map[key]) map[key] = { name: key, total: 0, count: 0 };
      map[key].total += r.rating;
      map[key].count += 1;
    });
    return Object.values(map)
      .map((p) => ({ name: p.name.length > 20 ? p.name.slice(0, 18) + "…" : p.name, avgRating: parseFloat((p.total / p.count).toFixed(1)), count: p.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [adminReviews]);

  const reviewsByDate = useMemo(() => {
    const map: Record<string, number> = {};
    adminReviews.forEach((r) => {
      const d = new Date(r.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      map[key] = (map[key] ?? 0) + 1;
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-8)
      .map(([month, count]) => ({ month: month.slice(5), count }));
  }, [adminReviews]);

  const topReviewedProducts = useMemo(() => {
    const map: Record<string, { name: string; count: number; total: number }> = {};
    adminReviews.forEach((r) => {
      const key = r.productName ?? `Product #${r.productId}`;
      if (!map[key]) map[key] = { name: key, count: 0, total: 0 };
      map[key].count += 1;
      map[key].total += r.rating;
    });
    const arr = Object.values(map).map((p) => ({ ...p, avgRating: parseFloat((p.total / p.count).toFixed(1)) }));
    const sorted = [...arr].sort((a, b) => b.count - a.count);
    return {
      most: sorted.slice(0, 5),
      lowest: [...arr].sort((a, b) => a.avgRating - b.avgRating).slice(0, 5),
    };
  }, [adminReviews]);

  // ── Admin Messages Tab ──────────────────────────────────────────
  type AdminMessage = { id: number; name: string; email: string; phone: string | null; message: string; read: boolean; createdAt: string };
  const [adminMessages, setAdminMessages] = useState<AdminMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageSearch, setMessageSearch] = useState("");
  const [messageFilter, setMessageFilter] = useState<"all" | "unread" | "read">("all");
  const [expandedMsgId, setExpandedMsgId] = useState<number | null>(null);

  const loadAdminMessages = useCallback(async () => {
    if (!isAdmin) return;
    setMessagesLoading(true);
    try {
      const token = localStorage.getItem("farm_token");
      const res = await fetch("/api/admin/messages", { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setAdminMessages(await res.json());
    } catch { /* silent */ } finally {
      setMessagesLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (tab === "messages") loadAdminMessages();
  }, [tab, loadAdminMessages]);

  const filteredMessages = useMemo(() => {
    let msgs = adminMessages;
    if (messageFilter === "unread") msgs = msgs.filter((m) => !m.read);
    if (messageFilter === "read") msgs = msgs.filter((m) => m.read);
    if (messageSearch) {
      const s = messageSearch.toLowerCase();
      msgs = msgs.filter((m) =>
        m.name.toLowerCase().includes(s) ||
        m.email.toLowerCase().includes(s) ||
        m.message.toLowerCase().includes(s) ||
        (m.phone ?? "").toLowerCase().includes(s),
      );
    }
    return msgs;
  }, [adminMessages, messageFilter, messageSearch]);

  const markMessageRead = async (id: number) => {
    try {
      const token = localStorage.getItem("farm_token");
      await fetch(`/api/admin/messages/${id}/read`, { method: "PATCH", headers: { Authorization: `Bearer ${token}` } });
      setAdminMessages((prev) => prev.map((m) => m.id === id ? { ...m, read: true } : m));
    } catch { /* silent */ }
  };

  const deleteMessage = async (id: number) => {
    if (!confirm("Delete this message permanently?")) return;
    try {
      const token = localStorage.getItem("farm_token");
      await fetch(`/api/admin/messages/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      setAdminMessages((prev) => prev.filter((m) => m.id !== id));
      toast({ title: "Message deleted" });
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    }
  };

  // ── Notifications ──────────────────────────────────────────────
  const [notifications, setNotifications] = useState<(OrderNotification | QuestionNotification | MessageNotification)[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const lastSeenOrderId = useRef<number>(parseInt(localStorage.getItem("admin_last_order_id") ?? "0"));
  const lastSeenQuestionId = useRef<number>(parseInt(localStorage.getItem("admin_last_question_id") ?? "0"));
  const lastSeenMessageId = useRef<number>(parseInt(localStorage.getItem("admin_last_message_id") ?? "0"));
  const notifRef = useRef<HTMLDivElement>(null);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const pollOrders = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const token = localStorage.getItem("farm_token");
      const res = await fetch("/api/admin/orders", { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return;
      const data: Order[] = await res.json();
      if (!data.length) return;
      const newOrders = data.filter((o) => o.id > lastSeenOrderId.current);
      if (newOrders.length > 0) {
        const built: OrderNotification[] = newOrders.map((o) => ({
          kind: "order" as const,
          id: o.id,
          orderId: o.id,
          customerName: (o as unknown as { user?: { name?: string } }).user?.name ?? "Customer",
          customerEmail: (o as unknown as { user?: { email?: string } }).user?.email ?? "",
          items: ((o as unknown as { items?: { name?: string; quantity?: number; product?: { emoji?: string } }[] }).items ?? []).map((it) => ({
            name: it.name ?? "Product",
            qty: it.quantity ?? 1,
            emoji: it.product?.emoji,
          })),
          total: o.total,
          createdAt: o.createdAt,
          read: false,
        }));
        setNotifications((prev) => [...built.reverse(), ...prev].slice(0, 50));
        lastSeenOrderId.current = Math.max(...newOrders.map((o) => o.id));
        localStorage.setItem("admin_last_order_id", String(lastSeenOrderId.current));
        // ── Play notification sound + show visual alert ──────────────────
        playOrderSound();
        const alertName = built[0].customerName;
        if (newOrderAlertRef.current) clearTimeout(newOrderAlertRef.current);
        setNewOrderAlert({ count: newOrders.length, name: alertName });
        newOrderAlertRef.current = setTimeout(() => setNewOrderAlert(null), 8000);
      }
    } catch { /* silent */ }
  }, [isAdmin, audioEnabled]);

  const pollQuestions = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const token = localStorage.getItem("farm_token");
      const res = await fetch("/api/admin/questions", { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return;
      const data: { id: number; question: string; userName: string; productName: string | null; createdAt: string }[] = await res.json();
      if (!data.length) return;
      const newQs = data.filter((q) => q.id > lastSeenQuestionId.current);
      if (newQs.length > 0) {
        const built: QuestionNotification[] = newQs.map((q) => ({
          kind: "question" as const,
          id: q.id,
          questionId: q.id,
          customerName: q.userName,
          question: q.question,
          productName: q.productName,
          createdAt: q.createdAt,
          read: false,
        }));
        setNotifications((prev) => [...built.reverse(), ...prev].slice(0, 50));
        lastSeenQuestionId.current = Math.max(...newQs.map((q) => q.id));
        localStorage.setItem("admin_last_question_id", String(lastSeenQuestionId.current));
      }
    } catch { /* silent */ }
  }, [isAdmin]);

  const pollMessages = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const token = localStorage.getItem("farm_token");
      const res = await fetch("/api/admin/messages", { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return;
      const data: { id: number; name: string; email: string; message: string; createdAt: string }[] = await res.json();
      if (!data.length) return;
      const newMsgs = data.filter((m) => m.id > lastSeenMessageId.current);
      if (newMsgs.length > 0) {
        const built: MessageNotification[] = newMsgs.map((m) => ({
          kind: "message" as const,
          id: m.id,
          messageId: m.id,
          name: m.name,
          email: m.email,
          message: m.message,
          createdAt: m.createdAt,
          read: false,
        }));
        setNotifications((prev) => [...built.reverse(), ...prev].slice(0, 50));
        lastSeenMessageId.current = Math.max(...newMsgs.map((m) => m.id));
        localStorage.setItem("admin_last_message_id", String(lastSeenMessageId.current));
      }
    } catch { /* silent */ }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    pollOrders();
    pollQuestions();
    pollMessages();
    const interval = setInterval(() => { pollOrders(); pollQuestions(); pollMessages(); }, 30_000);
    return () => clearInterval(interval);
  }, [isAdmin, pollOrders, pollQuestions, pollMessages]);

  useEffect(() => {
    if (tab === "settings" && !settingsLoaded && isAdmin) loadSettings();
  }, [tab, isAdmin]);

  // close dropdown on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [editingProduct, setEditingProduct] = useState<number | null>(null);
  const [editProductData, setEditProductData] = useState<Partial<Product>>({});
  const [editingCategory, setEditingCategory] = useState<number | null>(null);
  const [editCategoryData, setEditCategoryData] = useState<Partial<Category>>({});
  const [imageUrl, setImageUrl] = useState("");
  const [imageDownloading, setImageDownloading] = useState(false);
  const [imageDownloaded, setImageDownloaded] = useState(false);
  const [fileUploading, setFileUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newProduct, setNewProduct] = useState<Partial<Product & { images?: string[] }>>({});
  const [newCategory, setNewCategory] = useState<Partial<Category>>({});

  async function uploadFileToProject(file: File) {
    setFileUploading(true);
    try {
      const form = new FormData();
      form.append("image", file);
      const token = localStorage.getItem("farm_token");
      const res = await fetch("/api/admin/upload-file", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      setImageUrl(data.localUrl);
      setImageDownloaded(true);
    } catch {
      toast({ title: "Upload failed", description: "Could not upload the image. Try again.", variant: "destructive" });
    } finally {
      setFileUploading(false);
    }
  }

  async function downloadAndSaveImage(url: string, onSaved: (localUrl: string) => void) {
    if (!url.startsWith("http")) return;
    setImageDownloading(true);
    setImageDownloaded(false);
    try {
      const res = await fetch("/api/admin/upload-image", { method: "POST", headers: apiHeaders(), body: JSON.stringify({ url }) });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      onSaved(data.localUrl);
      setImageDownloaded(true);
    } catch {
      // keep original url, show toast
    } finally {
      setImageDownloading(false);
    }
  }

  useEffect(() => {
    if (!isAuthenticated) { navigate("/login"); return; }
    if (!isAdmin) { navigate("/"); return; }
  }, [isAuthenticated, isAdmin, navigate]);

  async function fetchData(resource: string, setter: (d: unknown) => void, key: keyof typeof loading) {
    try {
      const res = await fetch(`/api/${resource}`, { headers: apiHeaders() });
      if (!res.ok) throw new Error(res.statusText);
      const data = await res.json();
      setter(Array.isArray(data) ? data : data[resource] ?? data.orders ?? data.users ?? data);
    } finally {
      setLoading((l) => ({ ...l, [key]: false }));
    }
  }

  useEffect(() => {
    if (!isAdmin) return;
    fetchData("admin/products?limit=200", setProducts, "products");
    fetchData("admin/orders?limit=200", setOrders, "orders");
    fetchData("admin/users?limit=200", setCustomers, "customers");
    fetchData("categories", setCategories, "categories");
    fetchData("admin/products?limit=200", setInventory, "inventory");
    fetch("/api/admin/top-products", { headers: apiHeaders() })
      .then((r) => r.ok ? r.json() : [])
      .then(setTopProducts)
      .catch(() => {});
    fetch("/api/admin/chart-data", { headers: apiHeaders() })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d) { setRevenueData(d.revenueData); setWeeklyData(d.weeklyData); } })
      .catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    if (tab === "variant-report" && isAdmin && variantStats.length === 0 && !variantLoading) {
      loadVariantReport();
    }
  }, [tab, isAdmin]);

  const filteredProducts = useMemo(() => products.filter((p) => p.name.toLowerCase().includes(productSearch.toLowerCase())), [products, productSearch]);
  const filteredOrders = useMemo(() => orders.filter((o) => {
    const matchSearch = orderSearch === "" || String(o.id).includes(orderSearch) || (o.shippingAddress?.name ?? "").toLowerCase().includes(orderSearch.toLowerCase());
    const matchStatus = orderStatusFilter === "all" || o.status === orderStatusFilter;
    return matchSearch && matchStatus;
  }), [orders, orderSearch, orderStatusFilter]);
  const filteredCustomers = useMemo(() => customers.filter((c) => c.name.toLowerCase().includes(customerSearch.toLowerCase()) || c.email.toLowerCase().includes(customerSearch.toLowerCase())), [customers, customerSearch]);

  const dashStats = useMemo(() => ({
    revenue: orders.filter((o) => o.paymentStatus === "paid").reduce((s, o) => s + o.total, 0),
    orders: orders.length,
    customers: customers.length,
    products: products.length,
  }), [orders, customers, products]);

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    const validImage = imageUrl && (imageUrl.startsWith("http") || imageUrl.startsWith("/uploads/")) ? imageUrl : "";
    const payload = { ...newProduct, images: validImage ? [validImage] : [] };
    const res = await fetch("/api/admin/products", { method: "POST", headers: apiHeaders(), body: JSON.stringify(payload) });
    if (res.ok) {
      const p = await res.json();
      setProducts((prev) => [p, ...prev]);
      setNewProduct({});
      setImageUrl("");
      setImageDownloaded(false);
      setShowAddProduct(false);
    }
  }

  async function handleUpdateProduct(id: number) {
    const res = await fetch(`/api/admin/products/${id}`, { method: "PUT", headers: apiHeaders(), body: JSON.stringify(editProductData) });
    if (res.ok) {
      const updated = await res.json();
      setProducts((prev) => prev.map((p) => p.id === id ? { ...p, ...updated } : p));
      setEditingProduct(null);
    }
  }

  async function handleRestock(id: number) {
    const qty = parseInt(restockValue);
    if (isNaN(qty) || qty < 0) { toast({ title: "Invalid quantity", variant: "destructive" }); return; }
    const res = await fetch(`/api/admin/products/${id}`, { method: "PUT", headers: apiHeaders(), body: JSON.stringify({ stock: qty }) });
    if (res.ok) {
      setInventory((prev) => prev.map((p) => p.id === id ? { ...p, stock: qty } : p));
      setProducts((prev) => prev.map((p) => p.id === id ? { ...p, stock: qty } : p));
      setRestockingId(null);
      setRestockValue("");
      toast({ title: "Stock updated", description: `Stock set to ${qty} units.` });
    } else {
      toast({ title: "Update failed", variant: "destructive" });
    }
  }

  async function handleRestockAdd(id: number, currentStock: number) {
    const addQty = parseInt(restockValue);
    if (isNaN(addQty) || addQty <= 0) { toast({ title: "Enter a valid quantity to add", variant: "destructive" }); return; }
    const newStock = currentStock + addQty;
    const res = await fetch(`/api/admin/products/${id}`, { method: "PUT", headers: apiHeaders(), body: JSON.stringify({ stock: newStock }) });
    if (res.ok) {
      setInventory((prev) => prev.map((p) => p.id === id ? { ...p, stock: newStock } : p));
      setProducts((prev) => prev.map((p) => p.id === id ? { ...p, stock: newStock } : p));
      setRestockingId(null);
      setRestockValue("");
      toast({ title: "Restocked!", description: `Added ${addQty} units. New stock: ${newStock}.` });
    } else {
      toast({ title: "Restock failed", variant: "destructive" });
    }
  }

  async function handleBulkStockSave() {
    const updates = Object.entries(bulkStockEdits)
      .map(([id, val]) => ({ productId: parseInt(id), stock: parseInt(val) }))
      .filter((u) => !isNaN(u.productId) && !isNaN(u.stock) && u.stock >= 0);
    if (updates.length === 0) { toast({ title: "No changes to save" }); return; }
    setBulkSaving(true);
    try {
      const res = await fetch("/api/admin/inventory/bulk", {
        method: "PATCH",
        headers: apiHeaders(),
        body: JSON.stringify({ updates }),
      });
      if (res.ok) {
        const { updated } = await res.json();
        setInventory((prev) => prev.map((p) => {
          const u = updated.find((u: { id: number; stock: number }) => u.id === p.id);
          return u ? { ...p, stock: u.stock } : p;
        }));
        setProducts((prev) => prev.map((p) => {
          const u = updated.find((u: { id: number; stock: number }) => u.id === p.id);
          return u ? { ...p, stock: u.stock } : p;
        }));
        setBulkStockEdits({});
        toast({ title: `${updated.length} products updated`, description: "Bulk stock update saved." });
      } else {
        toast({ title: "Bulk update failed", variant: "destructive" });
      }
    } finally {
      setBulkSaving(false);
    }
  }

  async function handleSizeSave(productId: number) {
    const edits = sizeStockEdits[productId];
    if (!edits || Object.keys(edits).length === 0) return;
    const product = inventory.find((p) => p.id === productId);
    if (!product) return;
    const currentSizes = (product.sizes as Record<string, SizeVariant> | undefined) ?? {};
    const updatedSizes: Record<string, SizeVariant> = { ...currentSizes };
    for (const [sz, val] of Object.entries(edits)) {
      const newStock = parseInt(val);
      if (!isNaN(newStock) && newStock >= 0) {
        updatedSizes[sz] = { price: currentSizes[sz]?.price ?? 0, stock: newStock };
      }
    }
    setSizeSaving(productId);
    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: "PUT",
        headers: apiHeaders(),
        body: JSON.stringify({ sizes: updatedSizes }),
      });
      if (res.ok) {
        const updated = await res.json();
        const totalStock = Object.values(updatedSizes).reduce((s, sv) => s + sv.stock, 0);
        setInventory((prev) => prev.map((p) => p.id === productId ? { ...p, sizes: updatedSizes, stock: totalStock } : p));
        setSizeStockEdits((prev) => { const next = { ...prev }; delete next[productId]; return next; });
        toast({ title: "Size stocks updated", description: `${Object.keys(edits).length} size(s) saved.` });
        void updated;
      } else {
        toast({ title: "Failed to save size stocks", variant: "destructive" });
      }
    } finally {
      setSizeSaving(null);
    }
  }

  async function handleSizeAction(productId: number, size: string, mode: "restock" | "deduct") {
    const key = `${productId}-${size}`;
    const qtyStr = sizeActions[productId]?.[size]?.qty ?? "";
    const qty = parseInt(qtyStr);
    if (isNaN(qty) || qty <= 0) { toast({ title: "Enter a valid quantity", variant: "destructive" }); return; }
    setSizeActionSaving(key);
    try {
      const res = await fetch(`/api/admin/inventory/${productId}/${mode}`, {
        method: "POST", headers: apiHeaders(),
        body: JSON.stringify({ size, quantity: qty }),
      });
      if (res.ok) {
        const updated = await res.json();
        setInventory((prev) => prev.map((p) => p.id === productId ? { ...p, sizes: updated.sizes, stock: updated.stock } : p));
        setSizeActions((prev) => ({ ...prev, [productId]: { ...(prev[productId] ?? {}), [size]: { mode: null, qty: "" } } }));
        toast({ title: mode === "restock" ? "Restocked!" : "Stock deducted", description: `${mode === "restock" ? "Added" : "Deducted"} ${qty} units for ${size}` });
      } else {
        const err = await res.json().catch(() => ({}));
        toast({ title: `${mode === "restock" ? "Restock" : "Deduct"} failed`, description: (err as Record<string, string>).error ?? "Unknown error", variant: "destructive" });
      }
    } finally {
      setSizeActionSaving(null);
    }
  }

  async function loadInvHistory(productId?: number) {
    setInvHistoryLoading(true);
    setInvHistoryProductId(productId ?? null);
    try {
      const url = productId ? `/api/admin/inventory/history?productId=${productId}&limit=100` : "/api/admin/inventory/history?limit=100";
      const res = await fetch(url, { headers: apiHeaders() });
      if (res.ok) { setInvHistory(await res.json()); setShowInvHistory(true); }
    } finally {
      setInvHistoryLoading(false);
    }
  }

  async function loadInvVariantReport() {
    setInvVariantLoading(true);
    try {
      const res = await fetch("/api/admin/inventory/variant-report", { headers: apiHeaders() });
      if (res.ok) { setInvVariantReport(await res.json()); setShowInvVariantReport(true); }
    } finally {
      setInvVariantLoading(false);
    }
  }

  async function loadVariantReport() {
    setVariantLoading(true);
    try {
      const res = await fetch("/api/admin/reports/variants", { headers: apiHeaders() });
      if (res.ok) {
        const data = await res.json();
        setVariantStats(data.variants ?? []);
        setVariantMonthData(data.monthData ?? []);
        setVariantYearData(data.yearData ?? []);
        setVariantDateData(data.dateData ?? []);
        setVariantTopSeller(data.topVariant ?? null);
      }
    } finally {
      setVariantLoading(false);
    }
  }

  function downloadInvoice(o: Order) {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = 210;
    const margin = 16;

    // ── Header bar ──────────────────────────────────────────────────
    doc.setFillColor(20, 45, 20);
    doc.rect(0, 0, W, 38, "F");

    doc.setTextColor(212, 160, 23);
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("Farm By Gaavwala", margin, 16);

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(200, 200, 180);
    doc.text("Pure · Natural · Direct from Indian Farms", margin, 23);
    doc.text("support@farmgaavwala.in  |  +91-98765-43210", margin, 29);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(`TAX INVOICE`, W - margin, 14, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Invoice #FBG-${String(o.id).padStart(5, "0")}`, W - margin, 21, { align: "right" });
    doc.text(`Date: ${new Date(o.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`, W - margin, 27, { align: "right" });

    // ── Section: Bill To ────────────────────────────────────────────
    let y = 48;
    doc.setTextColor(80, 80, 80);
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    doc.text("BILL TO", margin, y);

    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(20, 20, 20);
    const addr = o.shippingAddress ?? {};
    doc.text(addr.name ?? `Customer #${o.userId}`, margin, y);
    if (addr.phone) { y += 5; doc.text(`Phone: ${addr.phone}`, margin, y); }
    if (addr.address) { y += 5; doc.text(addr.address, margin, y, { maxWidth: 80 }); }
    if (addr.city || addr.state) {
      y += 5;
      doc.text([addr.city, addr.state, addr.pincode].filter(Boolean).join(", "), margin, y);
    }

    // ── Order meta (right side) ──────────────────────────────────────
    const metaX = W / 2 + 10;
    let metaY = 53;
    doc.setTextColor(80, 80, 80);
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    doc.text("ORDER DETAILS", metaX, 48);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(20, 20, 20);
    const rows: [string, string][] = [
      ["Order ID", `#${o.id}`],
      ["Status", o.status.toUpperCase()],
      ["Payment", o.paymentMethod === "cod" ? "Cash on Delivery" : "Online"],
      ["Payment Status", o.paymentStatus.toUpperCase()],
    ];
    rows.forEach(([label, val]) => {
      doc.setFont("helvetica", "bold"); doc.text(`${label}:`, metaX, metaY);
      doc.setFont("helvetica", "normal"); doc.text(val, metaX + 35, metaY);
      metaY += 6;
    });

    // ── Divider ─────────────────────────────────────────────────────
    y = Math.max(y, metaY) + 8;
    doc.setDrawColor(180, 180, 180);
    doc.line(margin, y, W - margin, y);
    y += 6;

    // ── Items table header ───────────────────────────────────────────
    doc.setFillColor(240, 240, 235);
    doc.rect(margin, y - 4, W - margin * 2, 8, "F");
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(60, 60, 60);
    doc.text("#", margin + 2, y + 0.5);
    doc.text("Product", margin + 10, y + 0.5);
    doc.text("Qty", W - 60, y + 0.5);
    doc.text("Unit Price", W - 48, y + 0.5);
    doc.text("Amount", W - margin, y + 0.5, { align: "right" });
    y += 7;

    // ── Items rows ───────────────────────────────────────────────────
    const items = o.items ?? [];
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    items.forEach((item, idx) => {
      const bg = idx % 2 === 0 ? [255, 255, 255] : [250, 249, 245];
      doc.setFillColor(bg[0], bg[1], bg[2]);
      doc.rect(margin, y - 4, W - margin * 2, 7, "F");
      doc.setTextColor(20, 20, 20);
      doc.text(String(idx + 1), margin + 2, y + 0.5);
      doc.text(item.name, margin + 10, y + 0.5, { maxWidth: 80 });
      doc.text(String(item.quantity), W - 60, y + 0.5);
      doc.text(`Rs. ${Number(item.price).toFixed(2)}`, W - 48, y + 0.5);
      doc.text(`Rs. ${(Number(item.price) * item.quantity).toFixed(2)}`, W - margin, y + 0.5, { align: "right" });
      y += 7;
    });

    // ── Totals ───────────────────────────────────────────────────────
    y += 4;
    doc.setDrawColor(180, 180, 180);
    doc.line(W - 70, y, W - margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(60, 60, 60);
    doc.text("Subtotal", W - 70, y); doc.text(`Rs. ${Number(o.total).toFixed(2)}`, W - margin, y, { align: "right" });
    y += 5;
    doc.text("Delivery", W - 70, y); doc.text("FREE", W - margin, y, { align: "right" });
    y += 5;
    doc.setFillColor(20, 45, 20);
    doc.rect(W - 72, y - 4, 72 - margin + W - W + margin, 8, "F");
    doc.rect(W - 72, y - 4, 58, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(255, 255, 255);
    doc.text("TOTAL", W - 70, y + 0.5);
    doc.text(`Rs. ${Number(o.total).toFixed(2)}`, W - margin, y + 0.5, { align: "right" });

    // ── Footer ───────────────────────────────────────────────────────
    y += 16;
    doc.setTextColor(120, 120, 120);
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "italic");
    doc.text("Thank you for shopping with Farm By Gaavwala! Every purchase supports Indian farmers.", W / 2, y, { align: "center" });
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.text("This is a computer-generated invoice and does not require a signature.", W / 2, y, { align: "center" });

    doc.save(`Invoice-FBG-${String(o.id).padStart(5, "0")}.pdf`);
  }

  async function handleDeleteProduct(id: number) {
    if (!confirm("Delete this product?")) return;
    await fetch(`/api/admin/products/${id}`, { method: "DELETE", headers: apiHeaders() });
    setProducts((prev) => prev.filter((p) => p.id !== id));
  }

  async function handleUpdateOrder(id: number, status: string) {
    const res = await fetch(`/api/admin/orders/${id}`, { method: "PUT", headers: apiHeaders(), body: JSON.stringify({ status }) });
    if (res.ok) {
      setOrders((prev) => prev.map((o) => o.id === id ? { ...o, status } : o));
      if (status === "delivered") {
        toast({ title: `Order #${id} Delivered ✓`, description: "Order locked. Inventory stock has been updated automatically." });
        const invRes = await fetch("/api/admin/products", { headers: apiHeaders() });
        if (invRes.ok) setInventory(await invRes.json());
      } else {
        toast({ title: `Order #${id} → ${status.charAt(0).toUpperCase() + status.slice(1)}`, description: "Status updated successfully." });
      }
    } else {
      const data = await res.json().catch(() => ({}));
      toast({ title: "Update failed", description: (data as { error?: string }).error ?? "Could not update order status.", variant: "destructive" });
    }
  }

  async function handleMarkCodPaid(id: number) {
    const res = await fetch(`/api/admin/orders/${id}`, { method: "PUT", headers: apiHeaders(), body: JSON.stringify({ paymentStatus: "paid" }) });
    if (res.ok) {
      setOrders((prev) => prev.map((o) => o.id === id ? { ...o, paymentStatus: "paid" } : o));
      toast({ title: `Order #${id} — Cash Collected ✓`, description: "Payment status updated to paid." });
    } else {
      toast({ title: "Update failed", variant: "destructive" });
    }
  }

  async function handleToggleBlock(id: number, blocked: boolean) {
    const res = await fetch(`/api/admin/users/${id}`, { method: "PUT", headers: apiHeaders(), body: JSON.stringify({ blocked: !blocked }) });
    if (res.ok) setCustomers((prev) => prev.map((c) => c.id === id ? { ...c, blocked: !blocked } : c));
  }

  async function handleDeleteCustomer(id: number, name: string) {
    if (!window.confirm(`Delete "${name}"? This will permanently remove the customer and all their orders, cart, and wishlist data.`)) return;
    const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE", headers: apiHeaders() });
    if (res.ok) {
      setCustomers((prev) => prev.filter((c) => c.id !== id));
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error ?? "Failed to delete customer");
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", { method: "POST", headers: apiHeaders(), body: JSON.stringify(newCategory) });
    if (res.ok) {
      const cat = await res.json();
      setCategories((prev) => [...prev, cat]);
      setNewCategory({});
      setShowAddCategory(false);
    }
  }

  async function handleUpdateCategory(id: number) {
    const res = await fetch(`/api/admin/categories/${id}`, { method: "PUT", headers: apiHeaders(), body: JSON.stringify(editCategoryData) });
    if (res.ok) {
      const updated = await res.json();
      setCategories((prev) => prev.map((c) => c.id === id ? { ...c, ...updated } : c));
      setEditingCategory(null);
    }
  }

  async function handleDeleteCategory(id: number) {
    if (!confirm("Delete this category?")) return;
    await fetch(`/api/admin/categories/${id}`, { method: "DELETE", headers: apiHeaders() });
    setCategories((prev) => prev.filter((c) => c.id !== id));
  }

  if (!isAdmin) return null;

  return (
    <div className="flex h-screen bg-gray-900 text-white overflow-hidden">

      {/* ── New Order Alert Overlay ──────────────────────────────────────────── */}
      {newOrderAlert && (
        <div
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] animate-in slide-in-from-top-4 duration-500"
          onClick={() => setNewOrderAlert(null)}
        >
          <div className="flex items-center gap-4 px-6 py-4 bg-gradient-to-r from-amber-500 to-amber-400 rounded-2xl shadow-2xl shadow-amber-900/40 border border-amber-300/40 cursor-pointer min-w-[320px]">
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 animate-bounce">
              <ShoppingCart className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <p className="font-bold text-gray-900 text-[15px] leading-tight">
                {newOrderAlert.count > 1 ? `${newOrderAlert.count} New Orders!` : "New Order Received!"}
              </p>
              <p className="text-gray-800 text-[13px] mt-0.5 font-medium">
                {newOrderAlert.count > 1
                  ? `Multiple customers placed orders`
                  : `from ${newOrderAlert.name}`}
              </p>
            </div>
            <button
              className="text-gray-900/60 hover:text-gray-900 transition-colors ml-1"
              onClick={(e) => { e.stopPropagation(); setNewOrderAlert(null); }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-56 bg-gray-900 border-r border-gray-800 flex flex-col transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:relative md:translate-x-0`}
      >
        <div className="px-5 py-5 border-b border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-amber-500 flex items-center justify-center text-sm font-bold">F</div>
            <div>
              <p className="font-bold text-white text-sm leading-none">Gaavwala</p>
              <p className="text-amber-400 text-xs mt-0.5">Admin Panel</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {TABS.map(({ id, label, icon: Icon }) => {
            const lowStockCount = id === "inventory" ? inventory.filter((p) => p.stock <= 20).length : 0;
            return (
              <button
                key={id}
                onClick={() => { setTab(id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${tab === id ? "bg-amber-500/20 text-amber-400" : "text-gray-400 hover:bg-gray-800 hover:text-white"}`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="flex-1 text-left">{label}</span>
                {id === "inventory" && lowStockCount > 0 && (
                  <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-bold rounded-full bg-red-500 text-white">{lowStockCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-3 pb-4 border-t border-gray-800 pt-4">
          <button
            onClick={() => { logout(); navigate("/"); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-500 hover:bg-gray-800 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <header className="flex items-center justify-between px-6 py-4 border-b border-gray-800 bg-gray-900 flex-shrink-0">
          <button onClick={() => setSidebarOpen(true)} className="md:hidden text-gray-400 hover:text-white">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3 ml-auto">
            <button onClick={() => navigate("/")} className="text-sm text-gray-400 hover:text-white transition-colors">
              ← Back to Store
            </button>

            {/* ── Sound Toggle ── */}
            <button
              onClick={toggleSound}
              title={audioEnabled ? "Mute order notifications" : "Enable order notification sound"}
              className={`relative w-9 h-9 flex items-center justify-center rounded-lg transition-colors ${audioEnabled ? "bg-amber-500/20 text-amber-400 hover:bg-amber-500/30" : "bg-gray-800 text-gray-500 hover:bg-gray-700 hover:text-gray-300"}`}
            >
              {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              {audioEnabled && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              )}
            </button>

            {/* ── Notification Bell ── */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => {
                  setShowNotifications((v) => !v);
                  setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                }}
                className="relative w-9 h-9 flex items-center justify-center rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition-colors"
              >
                <Bell className="w-4.5 h-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4.5 h-4.5 flex items-center justify-center rounded-full bg-amber-500 text-gray-900 text-[9px] font-bold leading-none">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-11 w-96 max-h-[520px] flex flex-col bg-gray-900 border border-gray-700 rounded-xl shadow-2xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
                    <span className="font-semibold text-white text-sm">Notifications</span>
                    {notifications.length > 0 && (
                      <button
                        onClick={() => setNotifications([])}
                        className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
                      >
                        Clear all
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-gray-600">
                      <Bell className="w-8 h-8 mb-2 opacity-30" />
                      <p className="text-sm">No new notifications</p>
                      <p className="text-xs mt-1 opacity-60">New orders & questions will appear here</p>
                    </div>
                  ) : (
                    <div className="overflow-y-auto divide-y divide-gray-800/60">
                      {notifications.map((n) => (
                        <div
                          key={`${n.kind}-${n.id}`}
                          className={`px-4 py-3.5 hover:bg-gray-800/60 transition-colors ${!n.read ? (n.kind === "question" ? "bg-green-500/5 border-l-2 border-green-500" : n.kind === "message" ? "bg-amber-500/5 border-l-2 border-amber-600" : "bg-amber-500/5 border-l-2 border-amber-500") : ""}`}
                        >
                          {n.kind === "order" ? (
                            <div className="flex items-start gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center flex-shrink-0 text-xs font-bold text-white mt-0.5">
                                {n.customerName[0]?.toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-white text-xs font-semibold truncate">{n.customerName}</span>
                                  <span className="text-amber-400 text-xs font-bold flex-shrink-0">₹{n.total.toLocaleString("en-IN")}</span>
                                </div>
                                <p className="text-gray-500 text-[10px] mb-1.5">{n.customerEmail} · Order #{n.orderId}</p>
                                <div className="space-y-0.5">
                                  {n.items.slice(0, 3).map((item, i) => (
                                    <div key={i} className="flex items-center gap-1.5 bg-gray-800/70 rounded-md px-2 py-1">
                                      {item.emoji ? (
                                        <span className="text-sm">{item.emoji}</span>
                                      ) : (
                                        <ShoppingBag className="w-3 h-3 text-amber-400 flex-shrink-0" />
                                      )}
                                      <span className="text-gray-300 text-[11px] truncate">{item.name}</span>
                                      <span className="text-gray-500 text-[10px] ml-auto flex-shrink-0">×{item.qty}</span>
                                    </div>
                                  ))}
                                  {n.items.length > 3 && (
                                    <p className="text-gray-600 text-[10px] pl-2">+{n.items.length - 3} more items</p>
                                  )}
                                </div>
                                <p className="text-gray-600 text-[10px] mt-1.5">
                                  {new Date(n.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                                </p>
                              </div>
                            </div>
                          ) : n.kind === "message" ? (
                            <div className="flex items-start gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center flex-shrink-0 text-xs font-bold text-white mt-0.5">
                                {n.name[0]?.toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-0.5">
                                  <span className="text-white text-xs font-semibold truncate">{n.name}</span>
                                  <span className="text-[9px] bg-amber-900/60 text-amber-400 px-1.5 py-0.5 rounded-full font-medium flex-shrink-0">Message</span>
                                </div>
                                <p className="text-gray-500 text-[10px] mb-1">{n.email}</p>
                                <div className="bg-gray-800/70 rounded-md px-2.5 py-1.5">
                                  <p className="text-gray-300 text-[11px] leading-relaxed line-clamp-2">"{n.message}"</p>
                                </div>
                                <p className="text-gray-600 text-[10px] mt-1.5">
                                  {new Date(n.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center flex-shrink-0 text-xs font-bold text-white mt-0.5">
                                {n.customerName[0]?.toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-0.5">
                                  <span className="text-white text-xs font-semibold truncate">{n.customerName}</span>
                                  <span className="text-[9px] bg-green-900/60 text-green-400 px-1.5 py-0.5 rounded-full font-medium flex-shrink-0">Question</span>
                                </div>
                                {n.productName && (
                                  <p className="text-gray-500 text-[10px] mb-1">re: {n.productName}</p>
                                )}
                                <div className="bg-gray-800/70 rounded-md px-2.5 py-1.5">
                                  <p className="text-gray-300 text-[11px] leading-relaxed line-clamp-2">"{n.question}"</p>
                                </div>
                                <p className="text-gray-600 text-[10px] mt-1.5">
                                  {new Date(n.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="px-4 py-2.5 border-t border-gray-800 bg-gray-900/80 flex gap-3">
                    <button
                      onClick={() => { setTab("orders"); setShowNotifications(false); }}
                      className="flex-1 text-center text-xs text-amber-400 hover:text-amber-300 font-medium transition-colors"
                    >
                      All orders →
                    </button>
                    <div className="w-px bg-gray-700" />
                    <button
                      onClick={() => { setTab("questions"); setShowNotifications(false); }}
                      className="flex-1 text-center text-xs text-green-400 hover:text-green-300 font-medium transition-colors"
                    >
                      Questions →
                    </button>
                    <div className="w-px bg-gray-700" />
                    <button
                      onClick={() => { setTab("messages"); setShowNotifications(false); }}
                      className="flex-1 text-center text-xs text-orange-400 hover:text-orange-300 font-medium transition-colors"
                    >
                      Messages →
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* ══════════ DASHBOARD ══════════ */}
          {tab === "dashboard" && (
            <div className="space-y-6">
              <h1 className="text-xl font-bold text-white">Dashboard</h1>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: "Total Revenue", value: `₹${dashStats.revenue.toLocaleString("en-IN")}`, icon: TrendingUp, color: "text-green-400", bg: "bg-green-900/20 border-green-900/30", trend: "+12%" },
                  { label: "Total Orders", value: dashStats.orders, icon: ShoppingCart, color: "text-blue-400", bg: "bg-blue-900/20 border-blue-900/30", trend: "+8%" },
                  { label: "Customers", value: dashStats.customers, icon: Users, color: "text-purple-400", bg: "bg-purple-900/20 border-purple-900/30", trend: "+24%" },
                  { label: "Products", value: dashStats.products, icon: Package, color: "text-amber-400", bg: "bg-amber-900/20 border-amber-900/30", trend: "Active" },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div key={stat.label} className={`rounded-xl p-4 border ${stat.bg}`}>
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-gray-400 text-xs font-medium">{stat.label}</p>
                        <Icon className={`w-4 h-4 ${stat.color}`} />
                      </div>
                      <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
                      <p className="text-xs text-gray-500 mt-1">{stat.trend} this month</p>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-white">Revenue ({new Date().getFullYear()})</h3>
                    <TrendingUp className="w-4 h-4 text-green-400" />
                  </div>
                  <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={revenueData}>
                      <defs>
                        <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="month" tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                      <Tooltip contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: 8, color: "#fff" }} formatter={(v: number) => [`₹${v.toLocaleString()}`, "Revenue"]} />
                      <Area type="monotone" dataKey="revenue" stroke="#f59e0b" fill="url(#rev)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-white">Orders This Week</h3>
                    <TrendingDown className="w-4 h-4 text-blue-400" />
                  </div>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={weeklyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="day" tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: 8, color: "#fff" }} />
                      <Bar dataKey="orders" fill="#6366f1" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* ── Top-Selling Products ───────────────────────────── */}
              <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-semibold text-white">Top-Selling Products</h3>
                    <p className="text-xs text-gray-500 mt-0.5">By revenue from delivered orders</p>
                  </div>
                  <TrendingUp className="w-4 h-4 text-amber-400" />
                </div>
                {topProducts.length === 0 ? (
                  <p className="text-gray-500 text-sm text-center py-6">No delivered orders yet</p>
                ) : (
                  <div className="space-y-3">
                    {(() => {
                      const max = Math.max(...topProducts.map((p) => p.revenue), 1);
                      return topProducts.map((p, i) => (
                        <div key={p.name} className="space-y-1.5">
                          <div className="flex items-center gap-3">
                            <span className="text-gray-400 text-xs w-4 text-right">{i + 1}</span>
                            <span className="text-lg w-6 text-center">{p.emoji}</span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-sm text-white truncate font-medium">{p.name}</span>
                                <div className="flex items-center gap-3 flex-shrink-0 ml-2">
                                  <span className="text-xs text-gray-400">{p.qty} sold</span>
                                  <span className="text-xs font-semibold text-amber-400">₹{p.revenue.toLocaleString("en-IN")}</span>
                                </div>
                              </div>
                              <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${(p.revenue / max) * 100}%`,
                                    background: i === 0 ? "#f59e0b" : i === 1 ? "#fb923c" : i === 2 ? "#a3e635" : "#6366f1",
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                          {p.sizeBreakdown && p.sizeBreakdown.length > 0 && (
                            <div className="ml-10 flex flex-wrap gap-1.5">
                              {p.sizeBreakdown.map((s) => (
                                <span key={s.size} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gray-700/60 border border-gray-600/50 text-[10px]">
                                  <span className="text-gray-400 font-medium">{s.size}</span>
                                  <span className="text-white">{s.qty}×</span>
                                  <span className="text-green-400">₹{s.revenue.toLocaleString("en-IN")}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ));
                    })()}
                  </div>
                )}
              </div>

              {/* ── Manufacturing Stats ───────────────────────── */}
              {mfgStats && (
                <div className="space-y-4">
                  <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Manufacturing & Inventory</h2>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: "Vendors", value: mfgStats.totalVendors, icon: Building2, color: "text-sky-400", bg: "bg-sky-900/20 border-sky-900/30", sub: "Active suppliers" },
                      { label: "Raw Materials", value: mfgStats.totalMaterials, icon: FlaskConical, color: "text-violet-400", bg: "bg-violet-900/20 border-violet-900/30", sub: `${mfgStats.lowStockMaterials} low stock` },
                      { label: "Expiring Soon", value: mfgStats.expiringSoon, icon: AlertCircle, color: "text-amber-400", bg: "bg-amber-900/20 border-amber-900/30", sub: "Within 30 days" },
                      { label: "Expired Batches", value: mfgStats.expiredBatches, icon: Archive, color: mfgStats.expiredBatches > 0 ? "text-red-400" : "text-gray-500", bg: mfgStats.expiredBatches > 0 ? "bg-red-900/20 border-red-900/30" : "bg-gray-800 border-gray-700", sub: "In stock" },
                    ].map((stat) => {
                      const Icon = stat.icon;
                      return (
                        <div key={stat.label} className={`rounded-xl p-4 border ${stat.bg}`}>
                          <div className="flex items-center justify-between mb-3">
                            <p className="text-gray-400 text-xs font-medium">{stat.label}</p>
                            <Icon className={`w-4 h-4 ${stat.color}`} />
                          </div>
                          <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
                          <p className="text-xs text-gray-500 mt-1">{stat.sub}</p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold text-white text-sm">Total Purchase Cost</h3>
                        <Truck className="w-4 h-4 text-sky-400" />
                      </div>
                      <p className="text-2xl font-bold text-sky-400">₹{mfgStats.totalPurchaseCost.toLocaleString("en-IN")}</p>
                      <p className="text-xs text-gray-500 mt-1">All-time raw material purchases</p>
                    </div>
                    <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                      <h3 className="font-semibold text-white text-sm mb-3">Recent Purchases</h3>
                      {mfgStats.recentPurchases.length === 0 ? (
                        <p className="text-gray-500 text-xs">No purchases yet</p>
                      ) : (
                        <div className="space-y-2">
                          {mfgStats.recentPurchases.slice(0, 4).map((p) => (
                            <div key={p.id} className="flex items-center justify-between text-xs">
                              <span className="text-gray-300 truncate flex-1">{p.materialName ?? "Unknown"}</span>
                              <span className="text-gray-500 mx-2">{p.vendorName ?? "-"}</span>
                              <span className="text-amber-400 font-semibold flex-shrink-0">₹{p.finalAmount.toLocaleString("en-IN")}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-700">
                  <h3 className="font-semibold text-white">Recent Orders</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-gray-400 text-xs uppercase tracking-wide">
                      {["Order", "Customer", "Total", "Status", "Date"].map((h) => <th key={h} className="text-left px-5 py-3 font-medium">{h}</th>)}
                    </tr></thead>
                    <tbody className="divide-y divide-gray-700/50">
                      {orders.slice(0, 6).map((o) => (
                        <tr key={o.id} className="hover:bg-gray-750 transition-colors">
                          <td className="px-5 py-3 font-mono text-amber-400">#{o.id}</td>
                          <td className="px-5 py-3 text-gray-300">{o.shippingAddress?.name ?? `User #${o.userId}`}</td>
                          <td className="px-5 py-3 font-medium text-white">₹{o.total}</td>
                          <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
                          <td className="px-5 py-3 text-gray-500 text-xs">{new Date(o.createdAt).toLocaleDateString("en-IN")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ══════════ PRODUCTS ══════════ */}
          {tab === "products" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold text-white">Products <span className="text-gray-500 text-base font-normal ml-1">({products.length})</span></h1>
                <button onClick={() => setShowAddProduct(!showAddProduct)} className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-gray-900 font-semibold text-sm px-4 py-2 rounded-lg transition-colors">
                  {showAddProduct ? <><X className="w-4 h-4" /> Cancel</> : <><Plus className="w-4 h-4" /> Add Product</>}
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Search products…" className="w-full pl-9 pr-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" />
              </div>

              {showAddProduct && (
                <form onSubmit={handleCreateProduct} className="bg-gray-800 rounded-xl p-5 border border-gray-700 grid grid-cols-2 gap-3">
                  <h3 className="col-span-2 font-semibold text-white mb-1">New Product</h3>
                  <div className="col-span-2">
                    <label className="block text-xs text-gray-400 mb-1">Name *</label>
                    <input
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                      value={newProduct.name ?? ""}
                      onChange={(e) => {
                        const name = e.target.value;
                        const autoSlug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now();
                        setNewProduct((p) => ({ ...p, name, slug: autoSlug }));
                      }}
                      required
                      placeholder="e.g. Kerala Banana Chips"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs text-gray-400 mb-1">Category *</label>
                    <select
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
                      value={newProduct.categoryId ?? ""}
                      onChange={(e) => setNewProduct((p) => ({ ...p, categoryId: parseInt(e.target.value) || undefined }))}
                      required
                    >
                      <option value="">— Select a category —</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>{cat.emoji ? `${cat.emoji} ` : ""}{cat.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Slug <span className="text-gray-500">(auto-generated)</span></label>
                    <input
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-amber-300 font-mono focus:outline-none focus:border-amber-500"
                      value={newProduct.slug ?? ""}
                      onChange={(e) => setNewProduct((p) => ({ ...p, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))}
                      placeholder="kerala-banana-chips"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Emoji</label>
                    <input
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                      value={newProduct.emoji ?? ""}
                      onChange={(e) => setNewProduct((p) => ({ ...p, emoji: e.target.value }))}
                      placeholder="🍌"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs text-gray-400 mb-2">Size Variants — Price &amp; Stock *</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["100g", "200g", "500g", "1000g"] as const).map((sz) => (
                        <div key={sz} className="bg-gray-700 rounded-lg p-2.5 border border-gray-600">
                          <p className="text-[10px] font-bold text-amber-400 uppercase mb-1.5">{sz}</p>
                          <div className="flex gap-2">
                            <div className="flex-1">
                              <label className="block text-[9px] text-gray-500 mb-0.5">Price (₹){sz === "100g" ? " *" : ""}</label>
                              <input
                                type="number" min="0"
                                required={sz === "100g"}
                                className="w-full px-2 py-1 bg-gray-800 border border-gray-600 rounded text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                                value={(newProduct.sizes as Record<string, SizeVariant> | undefined)?.[sz]?.price ?? (sz === "100g" ? (newProduct.price ?? "") : "")}
                                placeholder={sz === "100g" ? "120" : sz === "200g" ? "209" : sz === "500g" ? "450" : "800"}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value) || 0;
                                  setNewProduct((p) => {
                                    const prev = (p.sizes as Record<string, SizeVariant> | undefined) ?? {};
                                    const updated = { ...prev, [sz]: { price: val, stock: prev[sz]?.stock ?? 0 } };
                                    return { ...p, ...(sz === "100g" ? { price: val } : {}), sizes: updated };
                                  });
                                }}
                              />
                            </div>
                            <div className="flex-1">
                              <label className="block text-[9px] text-gray-500 mb-0.5">Stock</label>
                              <input
                                type="number" min="0"
                                className="w-full px-2 py-1 bg-gray-800 border border-gray-600 rounded text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                                value={(newProduct.sizes as Record<string, SizeVariant> | undefined)?.[sz]?.stock ?? ""}
                                placeholder="0"
                                onChange={(e) => {
                                  const val = parseInt(e.target.value) || 0;
                                  setNewProduct((p) => {
                                    const prev = (p.sizes as Record<string, SizeVariant> | undefined) ?? {};
                                    const updatedSizes = { ...prev, [sz]: { price: prev[sz]?.price ?? 0, stock: val } };
                                    const totalStock = (["100g", "200g", "500g", "1000g"] as const).reduce((sum, s) => sum + (updatedSizes[s]?.stock ?? 0), 0);
                                    return { ...p, sizes: updatedSizes, stock: totalStock };
                                  });
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Original Price (₹)</label>
                    <input
                      type="number" min="0"
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                      value={newProduct.originalPrice ?? ""}
                      onChange={(e) => setNewProduct((p) => ({ ...p, originalPrice: parseInt(e.target.value) || 0 }))}
                      placeholder="249"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Total Stock <span className="text-amber-500 text-[10px]">(auto-calculated)</span></label>
                    <input
                      type="number" min="0"
                      readOnly
                      className="w-full px-3 py-2 bg-gray-800 border border-amber-600/50 rounded-lg text-sm text-amber-400 font-semibold placeholder-gray-500 focus:outline-none cursor-default"
                      value={newProduct.stock ?? 0}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Badge</label>
                    <input
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                      value={newProduct.badge ?? ""}
                      onChange={(e) => setNewProduct((p) => ({ ...p, badge: e.target.value }))}
                      placeholder="Best Seller"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs text-gray-400 mb-1">Description</label>
                    <input
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                      value={newProduct.description ?? ""}
                      onChange={(e) => setNewProduct((p) => ({ ...p, description: e.target.value }))}
                      placeholder="Short description of the product"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs text-gray-400 mb-2">Product Image</label>

                    {/* Upload from computer */}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFileToProject(f); e.target.value = ""; }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={fileUploading || imageDownloading}
                      className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border-2 border-dashed border-gray-600 hover:border-amber-500 hover:bg-amber-500/5 text-gray-400 hover:text-amber-400 text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed mb-2"
                    >
                      <Upload className="w-4 h-4" />
                      {fileUploading ? "Uploading…" : "Upload from Computer"}
                    </button>

                    {/* OR divider */}
                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex-1 h-px bg-gray-700" />
                      <span className="text-xs text-gray-600">or paste a URL</span>
                      <div className="flex-1 h-px bg-gray-700" />
                    </div>

                    {/* URL input */}
                    <div className="flex gap-2">
                      <input
                        className={`flex-1 px-3 py-2 bg-gray-700 border rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500 ${imageUrl && !imageUrl.startsWith("http") && !imageUrl.startsWith("/uploads/") ? "border-red-500" : "border-gray-600"}`}
                        value={imageUrl}
                        onChange={(e) => { setImageUrl(e.target.value); setImageDownloaded(false); }}
                        onPaste={(e) => {
                          const pasted = e.clipboardData.getData("text").trim();
                          if (pasted.startsWith("http")) {
                            e.preventDefault();
                            setImageUrl(pasted);
                            setImageDownloaded(false);
                            setTimeout(() => downloadAndSaveImage(pasted, (local) => setImageUrl(local)), 50);
                          }
                        }}
                        onBlur={() => { if (imageUrl.startsWith("http") && !imageDownloaded) downloadAndSaveImage(imageUrl, (local) => setImageUrl(local)); }}
                        placeholder="https://example.com/image.jpg"
                        disabled={fileUploading}
                      />
                      {imageDownloading && <span className="self-center text-xs text-blue-400 whitespace-nowrap">Saving…</span>}
                    </div>

                    {imageUrl && !imageUrl.startsWith("http") && !imageUrl.startsWith("/uploads/") && (
                      <p className="text-red-400 text-xs mt-1">⚠ Use a web URL (https://...) or upload from your computer above.</p>
                    )}

                    {/* Preview */}
                    {imageUrl && (imageUrl.startsWith("/uploads/") || imageUrl.startsWith("http")) && (
                      <div className="mt-2 flex items-center gap-3">
                        <img
                          src={imageUrl}
                          alt="preview"
                          className="h-20 w-20 object-cover rounded-lg border border-gray-600"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                        />
                        <div>
                          {imageDownloaded && <p className="text-green-400 text-xs font-medium">✓ Saved to project</p>}
                          {imageUrl.startsWith("/uploads/") && <p className="text-gray-500 text-xs mt-0.5">{imageUrl}</p>}
                          <button type="button" onClick={() => { setImageUrl(""); setImageDownloaded(false); }} className="text-xs text-red-400 hover:text-red-300 mt-1 transition-colors">Remove</button>
                        </div>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Shelf Life (days)</label>
                    <input
                      type="number" min="1"
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                      value={(newProduct as Record<string, unknown>).shelfLifeDays as number ?? ""}
                      onChange={(e) => setNewProduct((p) => ({ ...p, shelfLifeDays: e.target.value ? parseInt(e.target.value) : undefined }))}
                      placeholder="e.g. 180"
                    />
                  </div>
                  <div className="flex items-center gap-2 self-end">
                    <input type="checkbox" id="featured-new" checked={newProduct.featured ?? false} onChange={(e) => setNewProduct((p) => ({ ...p, featured: e.target.checked }))} className="accent-amber-500" />
                    <label htmlFor="featured-new" className="text-sm text-gray-300">Featured</label>
                  </div>
                  <div className="flex gap-2 justify-end col-span-2">
                    <button type="button" onClick={() => { setShowAddProduct(false); setNewProduct({}); setImageUrl(""); setImageDownloaded(false); setFileUploading(false); }} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm transition-colors">Cancel</button>
                    <button type="submit" className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-gray-900 font-semibold rounded-lg text-sm transition-colors">Create</button>
                  </div>
                </form>
              )}

              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <table className="w-full text-sm">
                  <thead><tr className="bg-gray-750 border-b border-gray-700 text-gray-400 text-xs uppercase tracking-wide">
                    {["", "Product", "Price", "Stock", "Badge", "Featured", "Actions"].map((h) => <th key={h} className="text-left px-4 py-3 font-medium">{h}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-gray-700/50">
                    {loading.products ? (
                      Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 bg-gray-700 rounded animate-pulse" /></td></tr>)
                    ) : filteredProducts.length === 0 ? (
                      <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">No products found</td></tr>
                    ) : filteredProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-gray-750 transition-colors">
                        <td className="px-4 py-3">
                          {p.images?.[0] ? <img src={p.images[0]} alt={p.name} className="w-9 h-9 rounded-lg object-cover" /> : <span className="text-2xl">{p.emoji ?? "🌿"}</span>}
                        </td>
                        <td className="px-4 py-3">
                          {editingProduct === p.id ? (
                            <input className="bg-gray-700 text-white rounded px-2 py-1 text-sm w-40 border border-gray-600" value={String(editProductData.name ?? p.name)} onChange={(e) => setEditProductData((d) => ({ ...d, name: e.target.value }))} />
                          ) : (
                            <div>
                              <p className="font-medium text-white">{p.name}</p>
                              {p.description && <p className="text-xs text-gray-500 truncate max-w-[180px]">{p.description}</p>}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {editingProduct === p.id ? (
                            <div className="flex flex-col gap-1">
                              {(["100g", "200g", "500g", "1000g"] as const).map((sz) => {
                                const existingSv = (p.sizes as Record<string, SizeVariant> | undefined)?.[sz];
                                const editingSv = (editProductData.sizes as Record<string, SizeVariant> | undefined)?.[sz];
                                return (
                                  <div key={sz} className="flex items-center gap-1">
                                    <span className="text-gray-500 text-[9px] w-8 shrink-0">{sz}</span>
                                    <input type="number" placeholder="₹" className="bg-gray-700 text-white rounded px-1.5 py-0.5 text-xs w-16 border border-gray-600"
                                      title="Price"
                                      value={String(editingSv?.price ?? existingSv?.price ?? "")}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value) || 0;
                                        setEditProductData((d) => {
                                          const prev = (d.sizes as Record<string, SizeVariant> | undefined) ?? {};
                                          const updated = { ...prev, [sz]: { price: val, stock: prev[sz]?.stock ?? existingSv?.stock ?? 0 } };
                                          return { ...d, ...(sz === "100g" ? { price: val } : {}), sizes: updated };
                                        });
                                      }} />
                                    <input type="number" placeholder="qty" className="bg-gray-700 text-amber-300 rounded px-1.5 py-0.5 text-xs w-14 border border-gray-600"
                                      title="Stock"
                                      value={String(editingSv?.stock ?? existingSv?.stock ?? "")}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value) || 0;
                                        setEditProductData((d) => {
                                          const prev = (d.sizes as Record<string, SizeVariant> | undefined) ?? {};
                                          return { ...d, sizes: { ...prev, [sz]: { price: prev[sz]?.price ?? existingSv?.price ?? 0, stock: val } } };
                                        });
                                      }} />
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              {(["100g", "200g", "500g", "1000g"] as const).map((sz) => {
                                const sv = (p.sizes as Record<string, SizeVariant> | undefined)?.[sz];
                                if (!sv || sv.price === 0) return null;
                                return <div key={sz} className="text-xs"><span className="text-white font-medium">₹{sv.price}</span> <span className="text-gray-500">({sz})</span></div>;
                              })}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {editingProduct === p.id ? (
                            <input type="number" className="bg-gray-700 text-white rounded px-2 py-1 text-sm w-20 border border-gray-600" value={String(editProductData.stock ?? p.stock)} onChange={(e) => setEditProductData((d) => ({ ...d, stock: parseInt(e.target.value) || 0 }))} />
                          ) : <span className={p.stock < 10 ? "text-red-400 font-medium" : "text-gray-300"}>{p.stock}</span>}
                        </td>
                        <td className="px-4 py-3">{p.badge && <span className="bg-amber-900/50 text-amber-400 px-2 py-0.5 rounded-full text-xs">{p.badge}</span>}</td>
                        <td className="px-4 py-3">{p.featured ? <span className="text-green-400 text-xs font-bold">● Featured</span> : <span className="text-gray-600 text-xs">—</span>}</td>
                        <td className="px-4 py-3">
                          {editingProduct === p.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => handleUpdateProduct(p.id)} className="p-1.5 bg-green-700 hover:bg-green-600 text-white rounded-lg transition-colors"><Check className="w-3.5 h-3.5" /></button>
                              <button onClick={() => setEditingProduct(null)} className="p-1.5 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"><X className="w-3.5 h-3.5" /></button>
                            </div>
                          ) : (
                            <div className="flex gap-1">
                              <button onClick={() => { setEditingProduct(p.id); setEditProductData({ name: p.name, price: p.price, stock: p.stock, sizes: p.sizes }); }} className="p-1.5 bg-gray-700 hover:bg-blue-700 text-gray-400 hover:text-white rounded-lg transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                              <button onClick={() => handleDeleteProduct(p.id)} className="p-1.5 bg-gray-700 hover:bg-red-700 text-gray-400 hover:text-red-400 rounded-lg transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ══════════ ORDERS ══════════ */}
          {tab === "orders" && (
            <div className="space-y-4">
              <h1 className="text-xl font-bold text-white">Orders <span className="text-gray-500 text-base font-normal ml-1">({orders.length})</span></h1>

              <div className="flex gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} placeholder="Search by order ID or customer…" className="w-full pl-9 pr-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" />
                </div>
                <div className="relative">
                  <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <select value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)} className="pl-9 pr-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500 appearance-none">
                    <option value="all">All Status</option>
                    {STATUS_OPTIONS.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
                  </select>
                </div>
              </div>

              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <table className="w-full text-sm">
                  <thead><tr className="bg-gray-750 border-b border-gray-700 text-gray-400 text-xs uppercase tracking-wide">
                    {["Order", "Customer", "Items", "Total", "Payment", "Status", "Date", "Actions"].map((h) => <th key={h} className="text-left px-4 py-3 font-medium">{h}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-gray-700/50">
                    {loading.orders ? (
                      Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={8} className="px-4 py-3"><div className="h-4 bg-gray-700 rounded animate-pulse" /></td></tr>)
                    ) : filteredOrders.length === 0 ? (
                      <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No orders found</td></tr>
                    ) : filteredOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-gray-750 transition-colors">
                        <td className="px-4 py-3 font-mono text-amber-400 font-medium">#{o.id}</td>
                        <td className="px-4 py-3 text-gray-300">{o.shippingAddress?.name ?? `User #${o.userId}`}</td>
                        <td className="px-4 py-3 text-gray-400">{o.items?.length ?? 0} items</td>
                        <td className="px-4 py-3 font-medium text-white">₹{o.total}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1.5">
                            <span className={`text-xs px-2 py-0.5 rounded-full self-start ${o.paymentStatus === "paid" ? "bg-green-900/50 text-green-400" : "bg-orange-900/40 text-orange-400"}`}>
                              {o.paymentMethod === "cod" ? "COD" : "Online"} · {o.paymentStatus === "paid" ? "Paid ✓" : "Pending"}
                            </span>
                            {o.paymentMethod === "cod" && o.paymentStatus !== "paid" && (
                              <button
                                onClick={() => handleMarkCodPaid(o.id)}
                                className="text-[10px] px-2 py-0.5 rounded-full bg-green-900/50 text-green-400 hover:bg-green-800/70 border border-green-700/40 transition-colors self-start font-medium"
                                title="Mark cash as collected"
                              >
                                + Mark Paid
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{new Date(o.createdAt).toLocaleDateString("en-IN")}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {o.status === "delivered" ? (
                              <span className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-lg bg-gray-700/50 border border-gray-600 text-gray-400 cursor-not-allowed select-none" title="Order is delivered and locked">
                                🔒 Locked
                              </span>
                            ) : (
                              <select value={o.status} onChange={(e) => handleUpdateOrder(o.id, e.target.value)} className="text-xs bg-gray-700 border border-gray-600 text-white rounded-lg px-2 py-1 focus:outline-none focus:border-amber-500">
                                {STATUS_OPTIONS.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
                              </select>
                            )}
                            <button
                              onClick={() => downloadInvoice(o)}
                              title="Download Invoice PDF"
                              className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-emerald-900/40 text-emerald-400 hover:bg-emerald-800/60 hover:text-emerald-300 border border-emerald-800/50 transition-colors"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ══════════ CUSTOMERS ══════════ */}
          {tab === "customers" && (
            <div className="space-y-4">
              <h1 className="text-xl font-bold text-white">Customers <span className="text-gray-500 text-base font-normal ml-1">({customers.length})</span></h1>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} placeholder="Search by name or email…" className="w-full pl-9 pr-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" />
              </div>

              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <table className="w-full text-sm">
                  <thead><tr className="bg-gray-750 border-b border-gray-700 text-gray-400 text-xs uppercase tracking-wide">
                    {["Customer", "Email", "Phone", "Orders", "Spent", "Role", "Joined", "Actions"].map((h) => <th key={h} className="text-left px-4 py-3 font-medium">{h}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-gray-700/50">
                    {loading.customers ? (
                      Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={8} className="px-4 py-3"><div className="h-4 bg-gray-700 rounded animate-pulse" /></td></tr>)
                    ) : filteredCustomers.length === 0 ? (
                      <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No customers found</td></tr>
                    ) : filteredCustomers.map((c) => (
                      <tr key={c.id} className={`hover:bg-gray-750 transition-colors ${c.blocked ? "opacity-50" : ""}`}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-xs font-bold text-white">{c.name[0]?.toUpperCase()}</div>
                            <span className="font-medium text-white">{c.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-400">{c.email}</td>
                        <td className="px-4 py-3 text-gray-400">{c.phone ?? "—"}</td>
                        <td className="px-4 py-3 text-gray-300">{c.orderCount ?? 0}</td>
                        <td className="px-4 py-3 text-gray-300">₹{(c.totalSpent ?? 0).toLocaleString("en-IN")}</td>
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2 py-0.5 rounded-full ${c.role === "admin" ? "bg-amber-900/50 text-amber-400" : "bg-gray-700 text-gray-400"}`}>{c.role}</span>
                        </td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{new Date(c.createdAt).toLocaleDateString("en-IN")}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <button onClick={() => setSelectedCustomerId(selectedCustomerId === c.id ? null : c.id)}
                              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors ${selectedCustomerId === c.id ? "bg-amber-500/30 text-amber-300 border border-amber-500/40" : "bg-gray-700/60 text-gray-300 hover:bg-gray-700 hover:text-white border border-gray-600/40"}`}>
                              <ShoppingBag className="w-3 h-3" /> Orders
                            </button>
                            <button onClick={() => handleToggleBlock(c.id, c.blocked)}
                              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors ${c.blocked ? "bg-green-900/50 text-green-400 hover:bg-green-800" : "bg-red-900/50 text-red-400 hover:bg-red-800"}`}>
                              {c.blocked ? <><Shield className="w-3 h-3" /> Unblock</> : <><Ban className="w-3 h-3" /> Block</>}
                            </button>
                            {c.role !== "admin" && (
                              <button onClick={() => handleDeleteCustomer(c.id, c.name)}
                                className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-red-950/60 text-red-500 hover:bg-red-900 hover:text-red-300 transition-colors"
                                title="Delete customer permanently">
                                <Trash2 className="w-3 h-3" /> Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* ── Customer Order History Panel ───────────────────── */}
              {selectedCustomerId !== null && (() => {
                const cust = customers.find((c) => c.id === selectedCustomerId);
                if (!cust) return null;
                const custOrders = orders.filter((o) => o.userId === selectedCustomerId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                return (
                  <div className="bg-gray-800 rounded-xl border border-amber-500/20 overflow-hidden">
                    {/* Header */}
                    <div className="px-5 py-4 border-b border-gray-700 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                          {cust.name[0]?.toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-white">{cust.name}</p>
                          <p className="text-xs text-gray-400">{cust.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-right">
                          <p className="text-xs text-gray-500">Total Orders</p>
                          <p className="text-sm font-bold text-white">{custOrders.length}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-gray-500">Total Spent</p>
                          <p className="text-sm font-bold text-amber-400">₹{custOrders.filter((o) => o.paymentStatus === "paid").reduce((s, o) => s + o.total, 0).toLocaleString("en-IN")}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-gray-500">Member Since</p>
                          <p className="text-sm text-gray-300">{new Date(cust.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>
                        </div>
                        <button onClick={() => setSelectedCustomerId(null)} className="p-1.5 rounded-lg hover:bg-gray-700 text-gray-400 hover:text-white transition-colors">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Orders list */}
                    {custOrders.length === 0 ? (
                      <div className="px-5 py-10 text-center text-gray-500 text-sm">This customer has no orders yet.</div>
                    ) : (
                      <div className="divide-y divide-gray-700/60">
                        {custOrders.map((o) => (
                          <div key={o.id} className="px-5 py-4">
                            <div className="flex items-start justify-between gap-4 mb-2">
                              <div className="flex items-center gap-3">
                                <span className="font-mono text-amber-400 text-sm font-semibold">#{o.id}</span>
                                <StatusBadge status={o.status} />
                                <span className={`text-xs px-2 py-0.5 rounded-full ${o.paymentStatus === "paid" ? "bg-green-900/40 text-green-400" : "bg-orange-900/30 text-orange-400"}`}>
                                  {o.paymentMethod === "cod" ? "COD" : "Online"} · {o.paymentStatus === "paid" ? "Paid ✓" : "Pending"}
                                </span>
                              </div>
                              <div className="flex items-center gap-4 flex-shrink-0">
                                <span className="text-sm font-bold text-white">₹{o.total.toLocaleString("en-IN")}</span>
                                <span className="text-xs text-gray-500">{new Date(o.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span>
                                <button onClick={() => downloadInvoice(o)} title="Download Invoice" className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs bg-emerald-900/30 text-emerald-400 hover:bg-emerald-800/50 border border-emerald-800/40 transition-colors">
                                  <FileDown className="w-3 h-3" /> PDF
                                </button>
                              </div>
                            </div>
                            {o.items && o.items.length > 0 && (
                              <div className="flex flex-wrap gap-2 mt-2">
                                {o.items.map((item) => (
                                  <span key={item.id} className="text-xs bg-gray-700/60 text-gray-300 px-2.5 py-1 rounded-full">
                                    {item.name} × {item.quantity} <span className="text-gray-500 ml-1">₹{item.price}</span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ══════════ CATEGORIES ══════════ */}
          {tab === "categories" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold text-white">Categories <span className="text-gray-500 text-base font-normal ml-1">({categories.length})</span></h1>
                <button onClick={() => setShowAddCategory(true)} className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-gray-900 font-semibold text-sm px-4 py-2 rounded-lg transition-colors">
                  <Plus className="w-4 h-4" /> Add Category
                </button>
              </div>

              {showAddCategory && (
                <form onSubmit={handleCreateCategory} className="bg-gray-800 rounded-xl p-5 border border-gray-700 grid grid-cols-2 gap-3">
                  <h3 className="col-span-2 font-semibold text-white mb-1">New Category</h3>
                  <div className="col-span-2">
                    <label className="block text-xs text-gray-400 mb-1">Name *</label>
                    <input
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
                      value={newCategory.name ?? ""}
                      onChange={(e) => {
                        const name = e.target.value;
                        const autoSlug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
                        setNewCategory((c) => ({ ...c, name, slug: autoSlug }));
                      }}
                      required
                      placeholder="e.g. Banana Chips"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Slug * <span className="text-gray-500">(auto-generated)</span></label>
                    <input
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-amber-300 focus:outline-none focus:border-amber-500 font-mono"
                      value={newCategory.slug ?? ""}
                      onChange={(e) => setNewCategory((c) => ({ ...c, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))}
                      required
                      placeholder="banana-chips"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Emoji</label>
                    <input
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
                      value={newCategory.emoji ?? ""}
                      onChange={(e) => setNewCategory((c) => ({ ...c, emoji: e.target.value }))}
                      placeholder="🍌"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs text-gray-400 mb-1">Description</label>
                    <input
                      className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
                      value={newCategory.description ?? ""}
                      onChange={(e) => setNewCategory((c) => ({ ...c, description: e.target.value }))}
                      placeholder="e.g. Kerala-style crispy chips"
                    />
                  </div>
                  <div className="flex gap-2 col-span-2 justify-end">
                    <button type="button" onClick={() => { setShowAddCategory(false); setNewCategory({}); }} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm">Cancel</button>
                    <button type="submit" className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-gray-900 font-semibold rounded-lg text-sm">Create</button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {loading.categories ? Array.from({ length: 4 }).map((_, i) => <div key={i} className="bg-gray-800 rounded-xl h-28 animate-pulse border border-gray-700" />) :
                  categories.length === 0 ? <div className="col-span-3 text-gray-500 text-center py-12">No categories yet</div> :
                  categories.map((c) => (
                    <div key={c.id} className="bg-gray-800 rounded-xl p-5 border border-gray-700 hover:border-gray-600 transition-colors">
                      {editingCategory === c.id ? (
                        <div className="space-y-2">
                          <input className="w-full px-2 py-1.5 bg-gray-700 border border-gray-600 rounded text-sm text-white focus:outline-none" value={String(editCategoryData.name ?? c.name)} onChange={(e) => setEditCategoryData((d) => ({ ...d, name: e.target.value }))} />
                          <input className="w-full px-2 py-1.5 bg-gray-700 border border-gray-600 rounded text-sm text-white focus:outline-none" placeholder="Emoji" value={String(editCategoryData.emoji ?? c.emoji ?? "")} onChange={(e) => setEditCategoryData((d) => ({ ...d, emoji: e.target.value }))} />
                          <div className="flex gap-2">
                            <button onClick={() => handleUpdateCategory(c.id)} className="flex-1 py-1.5 bg-green-700 hover:bg-green-600 text-white rounded text-sm flex items-center justify-center gap-1"><Check className="w-3.5 h-3.5" /> Save</button>
                            <button onClick={() => setEditingCategory(null)} className="flex-1 py-1.5 bg-gray-700 hover:bg-gray-600 text-white rounded text-sm flex items-center justify-center gap-1"><X className="w-3.5 h-3.5" /> Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <span className="text-2xl">{c.emoji ?? "📦"}</span>
                              <div>
                                <p className="font-semibold text-white">{c.name}</p>
                                <p className="text-xs text-gray-500">{c.slug}</p>
                              </div>
                            </div>
                            <span className="text-xs bg-gray-700 text-gray-400 px-2 py-0.5 rounded-full">{c.productCount ?? 0} products</span>
                          </div>
                          {c.description && <p className="text-xs text-gray-500 mb-3 line-clamp-1">{c.description}</p>}
                          <div className="flex gap-2">
                            <button onClick={() => { setEditingCategory(c.id); setEditCategoryData({ name: c.name, emoji: c.emoji ?? "" }); }} className="flex-1 py-1.5 bg-gray-700 hover:bg-blue-700 text-gray-400 hover:text-white rounded text-xs flex items-center justify-center gap-1 transition-colors"><Pencil className="w-3 h-3" /> Edit</button>
                            <button onClick={() => handleDeleteCategory(c.id)} className="flex-1 py-1.5 bg-gray-700 hover:bg-red-700 text-gray-400 hover:text-red-400 rounded text-xs flex items-center justify-center gap-1 transition-colors"><Trash2 className="w-3 h-3" /> Delete</button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* ══════════ INVENTORY ══════════ */}
          {tab === "inventory" && (
            <div className="space-y-4">
              <h1 className="text-xl font-bold text-white">Inventory Management</h1>

              {/* ── Low-stock alert banner (per-size aware) ── */}
              {(() => {
                const SIZES_LIST = ["100g", "200g", "500g", "1000g"] as const;
                type SizeOOS = { productId: number; name: string; emoji: string | null; size: string; stock: number };
                const sizeOOS: SizeOOS[] = [];
                const sizeLow: SizeOOS[] = [];
                for (const p of inventory) {
                  const sizes = p.sizes as Record<string, { price: number; stock: number }> | undefined;
                  if (!sizes) continue;
                  for (const sz of SIZES_LIST) {
                    const sv = sizes[sz];
                    if (!sv) continue;
                    if (sv.stock === 0) sizeOOS.push({ productId: p.id, name: p.name, emoji: p.emoji ?? null, size: sz, stock: 0 });
                    else if (sv.stock <= 5) sizeLow.push({ productId: p.id, name: p.name, emoji: p.emoji ?? null, size: sz, stock: sv.stock });
                  }
                }
                const totalOOS = inventory.filter((p) => p.stock === 0);
                const totalLow = inventory.filter((p) => p.stock > 0 && p.stock <= 20);
                const hasAlerts = sizeOOS.length > 0 || sizeLow.length > 0 || totalOOS.length > 0 || totalLow.length > 0;
                if (!hasAlerts) return null;
                return (
                  <div className="rounded-xl border border-red-800/60 bg-red-950/40 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-red-400 font-semibold text-sm">
                      <AlertTriangle className="w-4 h-4" />
                      {sizeOOS.length > 0 ? `${sizeOOS.length} size variant${sizeOOS.length > 1 ? "s" : ""} out of stock` : ""}
                      {sizeOOS.length > 0 && sizeLow.length > 0 ? " · " : ""}
                      {sizeLow.length > 0 ? `${sizeLow.length} size variant${sizeLow.length > 1 ? "s" : ""} running low` : ""}
                      {sizeOOS.length === 0 && sizeLow.length === 0 && totalOOS.length > 0 ? `${totalOOS.length} product${totalOOS.length > 1 ? "s" : ""} out of stock` : ""}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {sizeOOS.map((e) => (
                        <span key={`${e.productId}-${e.size}`} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-900/50 border border-red-700/50 text-xs text-red-300">
                          {e.emoji ?? "🌿"} <span className="font-medium">{e.name}</span>
                          <span className="mx-0.5 text-red-600">–</span>
                          <span className="font-bold">{e.size}</span>
                          <span className="ml-1 font-bold text-red-400">OUT</span>
                        </span>
                      ))}
                      {sizeLow.map((e) => (
                        <span key={`${e.productId}-${e.size}`} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-900/40 border border-orange-700/40 text-xs text-orange-300">
                          {e.emoji ?? "🌿"} <span className="font-medium">{e.name}</span>
                          <span className="mx-0.5 text-orange-600">–</span>
                          <span className="font-bold">{e.size}</span>
                          <span className="ml-1 font-bold text-orange-400">{e.stock} left</span>
                        </span>
                      ))}
                      {sizeOOS.length === 0 && sizeLow.length === 0 && totalOOS.map((p) => (
                        <span key={p.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-900/50 border border-red-700/50 text-xs text-red-300">
                          {p.emoji ?? "🌿"} <span className="font-medium">{p.name}</span>
                          <span className="ml-1 font-bold text-red-400">OUT</span>
                        </span>
                      ))}
                      {sizeOOS.length === 0 && sizeLow.length === 0 && totalLow.map((p) => (
                        <span key={p.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-900/40 border border-orange-700/40 text-xs text-orange-300">
                          {p.emoji ?? "🌿"} <span className="font-medium">{p.name}</span>
                          <span className="ml-1 font-bold text-orange-400">{p.stock} left</span>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Out of Stock", value: inventory.filter((p) => p.stock === 0).length, color: "text-red-400", bg: "bg-red-900/20 border-red-900/30" },
                  { label: "Low Stock (≤ 20)", value: inventory.filter((p) => p.stock > 0 && p.stock <= 20).length, color: "text-orange-400", bg: "bg-orange-900/20 border-orange-900/30" },
                  { label: "In Stock", value: inventory.filter((p) => p.stock > 20).length, color: "text-green-400", bg: "bg-green-900/20 border-green-900/30" },
                ].map((s) => (
                  <div key={s.label} className={`rounded-xl p-4 border ${s.bg}`}>
                    <p className="text-sm text-gray-400">{s.label}</p>
                    <p className={`text-3xl font-bold mt-1 ${s.color}`}>{s.value}</p>
                  </div>
                ))}
              </div>

              {Object.keys(bulkStockEdits).length > 0 && (
                <div className="flex items-center justify-between bg-amber-950/30 border border-amber-700/40 rounded-xl px-4 py-3">
                  <span className="text-amber-400 text-sm font-medium">
                    {Object.keys(bulkStockEdits).length} change{Object.keys(bulkStockEdits).length !== 1 ? "s" : ""} pending
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setBulkStockEdits({})}
                      className="text-xs px-3 py-1.5 rounded-lg border border-gray-600 text-gray-400 hover:text-white hover:border-gray-500 transition-colors"
                    >
                      Discard
                    </button>
                    <button
                      onClick={handleBulkStockSave}
                      disabled={bulkSaving}
                      className="text-xs px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-white font-semibold transition-colors disabled:opacity-50"
                    >
                      {bulkSaving ? "Saving…" : "Save All Changes"}
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <table className="w-full text-sm">
                  <thead><tr className="bg-gray-750 border-b border-gray-700 text-gray-400 text-xs uppercase tracking-wide">
                    {["", "Product", "Price", "Total Stock", "Status", "Set Total", "Restock"].map((h) => <th key={h} className="text-left px-4 py-3 font-medium">{h}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-gray-700/50">
                    {loading.inventory ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 bg-gray-700 rounded animate-pulse" /></td></tr>) :
                      inventory.map((p) => {
                        const effectiveStock = bulkStockEdits[p.id] !== undefined ? parseInt(bulkStockEdits[p.id]) || 0 : p.stock;
                        const maxStock = Math.max(...inventory.map((x) => x.stock), 100);
                        const pct = Math.min(100, (effectiveStock / maxStock) * 100);
                        const isOut = effectiveStock === 0;
                        const isLow = effectiveStock > 0 && effectiveStock <= 10;
                        const color = isOut ? "bg-red-500" : isLow ? "bg-orange-500" : "bg-green-500";
                        const label = isOut ? "Out of Stock" : isLow ? "Low Stock" : "In Stock";
                        const labelColor = isOut ? "text-red-400" : isLow ? "text-orange-400" : "text-green-400";
                        const rowBg = isOut ? "bg-red-950/20" : isLow ? "bg-orange-950/10" : "";
                        const hasBulkEdit = bulkStockEdits[p.id] !== undefined;
                        const isExpanded = expandedInventory.has(p.id);
                        const productSizes = (p.sizes as Record<string, SizeVariant> | undefined) ?? {};
                        const hasSizeEdits = !!sizeStockEdits[p.id] && Object.keys(sizeStockEdits[p.id]).length > 0;
                        return (
                          <React.Fragment key={p.id}>
                            <tr className={`hover:bg-gray-750 transition-colors ${rowBg} ${hasBulkEdit ? "ring-1 ring-inset ring-amber-500/30" : ""}`}>
                              <td className="px-3 py-3">
                                <button
                                  onClick={() => setExpandedInventory((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(p.id)) next.delete(p.id); else next.add(p.id);
                                    return next;
                                  })}
                                  className="w-6 h-6 rounded flex items-center justify-center text-gray-500 hover:text-amber-400 hover:bg-gray-700 transition-colors"
                                  title="Expand per-size stock"
                                >
                                  {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                </button>
                              </td>
                              <td className="px-4 py-3 font-medium text-white">
                                <div className="flex items-center gap-2">
                                  <span className="text-lg">{p.emoji ?? "🌿"}</span>
                                  <span>{p.name}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-gray-300">₹{p.price}</td>
                              <td className="px-4 py-3 w-48">
                                <div className="flex items-center gap-2">
                                  <div className="flex-1 h-2 bg-gray-700 rounded-full overflow-hidden">
                                    <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                                  </div>
                                  <span className="text-sm font-medium text-white w-8 text-right">{p.stock}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1">
                                  {(isOut || isLow) && <AlertTriangle className={`w-3.5 h-3.5 ${isOut ? "text-red-400" : "text-orange-400"}`} />}
                                  <span className={`text-xs font-medium ${labelColor}`}>{label}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={0}
                                    value={bulkStockEdits[p.id] ?? ""}
                                    placeholder={String(p.stock)}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (val === "") {
                                        setBulkStockEdits((prev) => { const next = { ...prev }; delete next[p.id]; return next; });
                                      } else {
                                        setBulkStockEdits((prev) => ({ ...prev, [p.id]: val }));
                                      }
                                    }}
                                    className="w-20 text-xs bg-gray-900 border border-gray-600 hover:border-amber-500/60 focus:border-amber-400 text-white rounded-lg px-2 py-1.5 focus:outline-none transition-colors placeholder:text-gray-600"
                                  />
                                  {hasBulkEdit && (
                                    <button
                                      onClick={() => setBulkStockEdits((prev) => { const next = { ...prev }; delete next[p.id]; return next; })}
                                      className="p-1 rounded-md hover:bg-gray-700 text-gray-500 hover:text-gray-300 transition-colors"
                                      title="Reset"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                {restockingId === p.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="number"
                                      min={1}
                                      autoFocus
                                      value={restockValue}
                                      onChange={(e) => setRestockValue(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") handleRestockAdd(p.id, p.stock);
                                        if (e.key === "Escape") { setRestockingId(null); setRestockValue(""); }
                                      }}
                                      placeholder="Qty"
                                      className="w-16 text-xs bg-gray-900 border border-green-500/60 focus:border-green-400 text-white rounded-lg px-2 py-1.5 focus:outline-none transition-colors placeholder:text-gray-500"
                                    />
                                    <button onClick={() => handleRestockAdd(p.id, p.stock)} className="px-2 py-1.5 rounded-lg bg-green-600 hover:bg-green-500 text-white text-xs font-semibold transition-colors" title="Confirm restock">
                                      <Check className="w-3 h-3" />
                                    </button>
                                    <button onClick={() => { setRestockingId(null); setRestockValue(""); }} className="p-1.5 rounded-lg hover:bg-gray-700 text-gray-500 hover:text-gray-300 transition-colors" title="Cancel">
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => { setRestockingId(p.id); setRestockValue(""); }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-900/40 hover:bg-green-800/60 border border-green-700/50 hover:border-green-500/70 text-green-400 hover:text-green-300 text-xs font-semibold transition-colors"
                                  >
                                    <Plus className="w-3 h-3" />
                                    Restock
                                  </button>
                                )}
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="bg-gray-900/40">
                                <td colSpan={7} className="px-6 pb-5 pt-2">
                                  <div className="border border-gray-700 rounded-xl overflow-hidden">
                                    <div className="bg-gray-700/40 px-4 py-2.5 flex items-center justify-between">
                                      <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Size Variant Stock</span>
                                      <button
                                        onClick={() => { loadInvHistory(p.id); }}
                                        disabled={invHistoryLoading}
                                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-gray-600 text-gray-400 hover:text-white hover:border-gray-500 text-[11px] transition-colors"
                                      >
                                        <Archive className="w-3 h-3" /> History
                                      </button>
                                    </div>
                                    <div className="divide-y divide-gray-700/60">
                                      {(["100g", "200g", "500g", "1000g"] as const).map((sz) => {
                                        const sv = productSizes[sz];
                                        const szStock = sv?.stock ?? 0;
                                        const szPrice = sv?.price ?? 0;
                                        const szIsOut = szStock === 0;
                                        const szIsLow = szStock > 0 && szStock <= 5;
                                        const szColor = szIsOut ? "text-red-400" : szIsLow ? "text-orange-400" : "text-green-400";
                                        const szBg = szIsOut ? "bg-red-500" : szIsLow ? "bg-orange-500" : "bg-green-500";
                                        const maxSzStock = Math.max(...Object.values(productSizes).map((s) => s.stock), 10);
                                        const szPct = Math.min(100, (szStock / Math.max(maxSzStock, 1)) * 100);
                                        const actionKey = `${p.id}-${sz}`;
                                        const actionState = sizeActions[p.id]?.[sz];
                                        const isSaving = sizeActionSaving === actionKey;
                                        return (
                                          <div key={sz} className="flex items-center gap-4 px-4 py-3">
                                            <div className="w-14 flex-shrink-0">
                                              <span className="text-xs font-bold text-white">{sz}</span>
                                              <div className={`text-[10px] font-semibold mt-0.5 ${szColor}`}>{szIsOut ? "Out of Stock" : szIsLow ? "Low Stock" : "In Stock"}</div>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                              <div className="flex items-center justify-between mb-1">
                                                <span className="text-[10px] text-gray-500">₹{szPrice}</span>
                                                <span className={`text-xs font-bold ${szColor}`}>{szStock} units</span>
                                              </div>
                                              <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                                                <div className={`h-full ${szBg} rounded-full transition-all`} style={{ width: `${szPct}%` }} />
                                              </div>
                                            </div>
                                            <div className="flex items-center gap-2 flex-shrink-0">
                                              {!actionState?.mode ? (
                                                <>
                                                  <button
                                                    onClick={() => setSizeActions((prev) => ({ ...prev, [p.id]: { ...(prev[p.id] ?? {}), [sz]: { mode: "restock", qty: "" } } }))}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green-900/40 hover:bg-green-800/60 border border-green-700/50 hover:border-green-500/70 text-green-400 hover:text-green-300 text-[11px] font-semibold transition-colors"
                                                  >
                                                    <Plus className="w-3 h-3" /> Restock
                                                  </button>
                                                  <button
                                                    onClick={() => setSizeActions((prev) => ({ ...prev, [p.id]: { ...(prev[p.id] ?? {}), [sz]: { mode: "deduct", qty: "" } } }))}
                                                    disabled={szStock === 0}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-900/30 hover:bg-red-800/50 border border-red-700/40 hover:border-red-500/60 text-red-400 hover:text-red-300 text-[11px] font-semibold transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                                  >
                                                    <TrendingDown className="w-3 h-3" /> Deduct
                                                  </button>
                                                </>
                                              ) : (
                                                <div className="flex items-center gap-1.5">
                                                  <span className={`text-[10px] font-semibold ${actionState.mode === "restock" ? "text-green-400" : "text-red-400"}`}>
                                                    {actionState.mode === "restock" ? "+ Restock" : "- Deduct"} {sz}:
                                                  </span>
                                                  <input
                                                    type="number" min={1}
                                                    autoFocus
                                                    value={actionState.qty}
                                                    onChange={(e) => setSizeActions((prev) => ({ ...prev, [p.id]: { ...(prev[p.id] ?? {}), [sz]: { mode: actionState.mode, qty: e.target.value } } }))}
                                                    onKeyDown={(e) => {
                                                      if (e.key === "Enter") handleSizeAction(p.id, sz, actionState.mode!);
                                                      if (e.key === "Escape") setSizeActions((prev) => ({ ...prev, [p.id]: { ...(prev[p.id] ?? {}), [sz]: { mode: null, qty: "" } } }));
                                                    }}
                                                    placeholder="Qty"
                                                    className={`w-16 text-xs bg-gray-900 border rounded-lg px-2 py-1.5 text-white focus:outline-none transition-colors placeholder:text-gray-500 ${actionState.mode === "restock" ? "border-green-500/60 focus:border-green-400" : "border-red-500/60 focus:border-red-400"}`}
                                                  />
                                                  <button
                                                    onClick={() => handleSizeAction(p.id, sz, actionState.mode!)}
                                                    disabled={isSaving}
                                                    className={`px-2 py-1.5 rounded-lg text-white text-xs font-semibold transition-colors disabled:opacity-50 ${actionState.mode === "restock" ? "bg-green-600 hover:bg-green-500" : "bg-red-600 hover:bg-red-500"}`}
                                                  >
                                                    {isSaving ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                                  </button>
                                                  <button
                                                    onClick={() => setSizeActions((prev) => ({ ...prev, [p.id]: { ...(prev[p.id] ?? {}), [sz]: { mode: null, qty: "" } } }))}
                                                    className="p-1.5 rounded-lg hover:bg-gray-700 text-gray-500 hover:text-gray-300 transition-colors"
                                                  >
                                                    <X className="w-3 h-3" />
                                                  </button>
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              {/* ── Inventory History Panel ── */}
              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between border-b border-gray-700">
                  <div className="flex items-center gap-2">
                    <Archive className="w-4 h-4 text-amber-400" />
                    <span className="text-sm font-semibold text-white">Inventory History</span>
                    {invHistoryProductId && <span className="text-xs text-gray-400">— filtered by product</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    {showInvHistory && invHistoryProductId && (
                      <button onClick={() => loadInvHistory()} disabled={invHistoryLoading} className="text-[11px] text-gray-400 hover:text-white transition-colors">Show All</button>
                    )}
                    <button
                      onClick={() => showInvHistory ? setShowInvHistory(false) : loadInvHistory()}
                      disabled={invHistoryLoading}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-600 text-gray-400 hover:text-white hover:border-gray-500 text-xs font-medium transition-colors disabled:opacity-50"
                    >
                      {invHistoryLoading ? <RefreshCw className="w-3 h-3 animate-spin" /> : showInvHistory ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      {invHistoryLoading ? "Loading…" : showInvHistory ? "Hide" : "Load History"}
                    </button>
                  </div>
                </div>
                {showInvHistory && (
                  invHistory.length === 0 ? (
                    <div className="px-4 py-8 text-center text-gray-500 text-sm">No history records yet. Restock or deduct a variant to start tracking.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead><tr className="border-b border-gray-700 text-gray-400 uppercase tracking-wide">
                          {["Date/Time", "Product", "Size", "Action", "Qty", "Before", "After", "Admin"].map((h) => (
                            <th key={h} className="text-left px-4 py-2.5 font-medium">{h}</th>
                          ))}
                        </tr></thead>
                        <tbody className="divide-y divide-gray-700/40">
                          {invHistory.map((entry) => {
                            const isRestock = entry.action === "restock";
                            const actionColor = isRestock ? "text-green-400 bg-green-900/30" : "text-red-400 bg-red-900/30";
                            return (
                              <tr key={entry.id} className="hover:bg-gray-750 transition-colors">
                                <td className="px-4 py-2.5 text-gray-400 whitespace-nowrap">{new Date(entry.createdAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                                <td className="px-4 py-2.5 text-white font-medium">{entry.productName ?? `#${entry.productId}`}</td>
                                <td className="px-4 py-2.5"><span className="px-2 py-0.5 rounded bg-gray-700 text-amber-300 font-bold">{entry.size}</span></td>
                                <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize ${actionColor}`}>{entry.action}</span></td>
                                <td className="px-4 py-2.5 font-bold text-white">{isRestock ? "+" : "-"}{entry.quantity}</td>
                                <td className="px-4 py-2.5 text-gray-400">{entry.beforeStock}</td>
                                <td className={`px-4 py-2.5 font-semibold ${isRestock ? "text-green-400" : "text-red-400"}`}>{entry.afterStock}</td>
                                <td className="px-4 py-2.5 text-gray-500 text-[10px]">{entry.adminEmail ?? `ID:${entry.adminUserId}`}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )
                )}
              </div>

              {/* ── Variant Inventory & Sales Report ── */}
              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between border-b border-gray-700">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-amber-400" />
                    <span className="text-sm font-semibold text-white">Variant Inventory &amp; Sales Report</span>
                  </div>
                  <button
                    onClick={() => showInvVariantReport ? setShowInvVariantReport(false) : loadInvVariantReport()}
                    disabled={invVariantLoading}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-600 text-gray-400 hover:text-white hover:border-gray-500 text-xs font-medium transition-colors disabled:opacity-50"
                  >
                    {invVariantLoading ? <RefreshCw className="w-3 h-3 animate-spin" /> : showInvVariantReport ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    {invVariantLoading ? "Loading…" : showInvVariantReport ? "Hide" : "Generate Report"}
                  </button>
                </div>
                {showInvVariantReport && (
                  invVariantReport.length === 0 ? (
                    <div className="px-4 py-8 text-center text-gray-500 text-sm">No variant data found.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead><tr className="border-b border-gray-700 text-gray-400 uppercase tracking-wide">
                          {["Product", "Size", "Price", "Current Stock", "Status", "Qty Sold", "Revenue"].map((h) => (
                            <th key={h} className="text-left px-4 py-2.5 font-medium">{h}</th>
                          ))}
                        </tr></thead>
                        <tbody className="divide-y divide-gray-700/40">
                          {invVariantReport.map((r, idx) => {
                            const isOut = r.currentStock === 0;
                            const isLow = r.currentStock > 0 && r.currentStock <= 5;
                            const statusColor = isOut ? "text-red-400" : isLow ? "text-orange-400" : "text-green-400";
                            const maxForSize = Math.max(...invVariantReport.filter((x) => x.size === r.size).map((x) => x.currentStock), 1);
                            return (
                              <tr key={idx} className={`hover:bg-gray-750 transition-colors ${isOut ? "bg-red-950/10" : ""}`}>
                                <td className="px-4 py-2.5 font-medium text-white"><span className="mr-1">{r.emoji}</span>{r.productName}</td>
                                <td className="px-4 py-2.5"><span className="px-2 py-0.5 rounded bg-gray-700 text-amber-300 font-bold">{r.size}</span></td>
                                <td className="px-4 py-2.5 text-gray-300">₹{r.price}</td>
                                <td className="px-4 py-2.5">
                                  <div className="flex items-center gap-2">
                                    <div className="w-16 h-1.5 bg-gray-700 rounded-full overflow-hidden">
                                      <div className={`h-full rounded-full ${isOut ? "bg-red-500" : isLow ? "bg-orange-500" : "bg-green-500"}`} style={{ width: `${Math.min(100, (r.currentStock / maxForSize) * 100)}%` }} />
                                    </div>
                                    <span className={`font-bold ${statusColor}`}>{r.currentStock}</span>
                                  </div>
                                </td>
                                <td className="px-4 py-2.5"><span className={`text-[10px] font-semibold ${statusColor}`}>{isOut ? "Out of Stock" : isLow ? "Low Stock" : "In Stock"}</span></td>
                                <td className="px-4 py-2.5 font-semibold text-white">{r.qtySold}</td>
                                <td className="px-4 py-2.5 text-amber-400 font-semibold">₹{r.revenue.toLocaleString("en-IN")}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {/* ══════════ VARIANT REPORT ══════════ */}
          {tab === "variant-report" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold text-white">Size Variant Report</h1>
                <button
                  onClick={() => { setVariantStats([]); setVariantMonthData([]); setVariantYearData([]); setVariantDateData([]); setVariantTopSeller(null); loadVariantReport(); }}
                  disabled={variantLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-600 text-gray-400 hover:text-white hover:border-gray-500 text-xs font-medium transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${variantLoading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>

              {variantLoading ? (
                <div className="grid grid-cols-4 gap-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="bg-gray-800 rounded-xl border border-gray-700 p-5 animate-pulse">
                      <div className="h-3 bg-gray-700 rounded w-1/3 mb-3" />
                      <div className="h-8 bg-gray-700 rounded w-2/3 mb-2" />
                      <div className="h-3 bg-gray-700 rounded w-full" />
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {variantTopSeller && variantTopSeller.totalQty > 0 && (
                    <div className="bg-amber-900/30 border border-amber-700/50 rounded-xl p-4 flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center text-2xl">🏆</div>
                      <div>
                        <p className="text-xs text-amber-400 font-semibold uppercase tracking-wide">Top Selling Variant</p>
                        <p className="text-white font-bold text-lg">{variantTopSeller.size}</p>
                        <p className="text-amber-300 text-sm">{variantTopSeller.totalQty} units sold · ₹{variantTopSeller.totalRevenue.toLocaleString()} revenue</p>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {variantStats.map((v) => {
                      const isTop = variantTopSeller?.size === v.size && v.totalQty > 0;
                      return (
                        <div key={v.size} className={`rounded-xl border p-5 space-y-3 ${isTop ? "bg-amber-900/20 border-amber-700/40" : "bg-gray-800 border-gray-700"}`}>
                          <div className="flex items-center justify-between">
                            <span className={`font-bold text-lg ${isTop ? "text-amber-400" : "text-white"}`}>{v.size}</span>
                            {isTop && <span className="text-[10px] bg-amber-500/20 text-amber-400 font-bold px-2 py-0.5 rounded-full">TOP</span>}
                          </div>
                          <div className="space-y-1.5">
                            <div className="flex justify-between text-xs">
                              <span className="text-gray-400">Units sold</span>
                              <span className="text-white font-semibold">{v.totalQty}</span>
                            </div>
                            <div className="flex justify-between text-xs">
                              <span className="text-gray-400">Revenue</span>
                              <span className="text-green-400 font-semibold">₹{v.totalRevenue.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between text-xs">
                              <span className="text-gray-400">Orders</span>
                              <span className="text-blue-400 font-semibold">{v.orderCount}</span>
                            </div>
                            <div className="flex justify-between text-xs">
                              <span className="text-gray-400">Remaining</span>
                              <span className={`font-semibold ${v.remainingStock === 0 ? "text-red-400" : v.remainingStock <= 20 ? "text-orange-400" : "text-gray-300"}`}>{v.remainingStock} units</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* ── All-time variant overview chart ── */}
                  {variantStats.some((v) => v.totalQty > 0) && (
                    <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                      <h3 className="text-sm font-semibold text-gray-300 mb-4">All-Time: Revenue & Units by Size Variant</h3>
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={variantStats} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                          <XAxis dataKey="size" tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false} />
                          <Tooltip
                            contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: 8, fontSize: 12 }}
                            labelStyle={{ color: "#f9fafb", fontWeight: 600 }}
                            formatter={(val: number, name: string) => [
                              name === "totalRevenue" ? `₹${val.toLocaleString()}` : val,
                              name === "totalRevenue" ? "Revenue" : name === "totalQty" ? "Units Sold" : "Remaining Stock",
                            ]}
                          />
                          <Legend wrapperStyle={{ fontSize: 11, color: "#9ca3af" }} />
                          <Bar dataKey="totalRevenue" name="Revenue (₹)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="totalQty" name="Units Sold" fill="#10b981" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="remainingStock" name="Remaining Stock" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {/* ── Month-wise bar chart ── */}
                  {variantMonthData.length > 0 && (
                    <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                      <h3 className="text-sm font-semibold text-gray-300 mb-4">Monthly Units Sold by Size</h3>
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={[...variantMonthData].reverse()} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                          <XAxis dataKey="label" tick={{ fill: "#9ca3af", fontSize: 10 }} axisLine={false} tickLine={false} interval={0} angle={-35} textAnchor="end" height={42} />
                          <YAxis tick={{ fill: "#9ca3af", fontSize: 10 }} axisLine={false} tickLine={false} />
                          <Tooltip
                            contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: 8, fontSize: 12 }}
                            labelStyle={{ color: "#f9fafb", fontWeight: 600 }}
                            formatter={(val: number, name: string) => [val, name]}
                          />
                          <Legend wrapperStyle={{ fontSize: 11, color: "#9ca3af" }} />
                          <Bar dataKey="100g_qty" name="100g" stackId="a" fill="#f59e0b" />
                          <Bar dataKey="200g_qty" name="200g" stackId="a" fill="#10b981" />
                          <Bar dataKey="500g_qty" name="500g" stackId="a" fill="#3b82f6" />
                          <Bar dataKey="1000g_qty" name="1000g" stackId="a" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {/* ── Year-wise totals table ── */}
                  {variantYearData.length > 0 && (
                    <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                      <h3 className="text-sm font-semibold text-gray-300 mb-4">Year-wise Totals</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-gray-700">
                              <th className="text-left text-gray-400 font-medium py-2 pr-4">Year</th>
                              {["100g","200g","500g","1000g"].map((sz) => (
                                <th key={sz} className="text-right text-gray-400 font-medium py-2 px-3">{sz} Qty</th>
                              ))}
                              {["100g","200g","500g","1000g"].map((sz) => (
                                <th key={sz+"-rev"} className="text-right text-gray-400 font-medium py-2 px-3">{sz} Rev</th>
                              ))}
                              <th className="text-right text-gray-400 font-medium py-2 pl-3">Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {variantYearData.map((row) => (
                              <tr key={String(row.year)} className="border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors">
                                <td className="py-2 pr-4 font-bold text-white">{String(row.year)}</td>
                                {["100g","200g","500g","1000g"].map((sz) => (
                                  <td key={sz} className="py-2 px-3 text-right text-gray-300">{String(row[`${sz}_qty`] ?? 0)}</td>
                                ))}
                                {["100g","200g","500g","1000g"].map((sz) => (
                                  <td key={sz+"-rev"} className="py-2 px-3 text-right text-green-400">₹{Number(row[`${sz}_revenue`] ?? 0).toLocaleString()}</td>
                                ))}
                                <td className="py-2 pl-3 text-right font-semibold text-amber-400">₹{Number(row.totalRevenue ?? 0).toLocaleString()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* ── Date-wise table (last 90 days) ── */}
                  {variantDateData.length > 0 && (
                    <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                      <h3 className="text-sm font-semibold text-gray-300 mb-4">Daily Breakdown — Last 90 Days</h3>
                      <div className="overflow-x-auto max-h-72 overflow-y-auto">
                        <table className="w-full text-xs">
                          <thead className="sticky top-0 bg-gray-800 z-10">
                            <tr className="border-b border-gray-700">
                              <th className="text-left text-gray-400 font-medium py-2 pr-4">Date</th>
                              {["100g","200g","500g","1000g"].map((sz) => (
                                <th key={sz} className="text-right text-gray-400 font-medium py-2 px-3">{sz}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {variantDateData.map((row) => (
                              <tr key={String(row.date)} className="border-b border-gray-700/40 hover:bg-gray-700/30 transition-colors">
                                <td className="py-1.5 pr-4 text-gray-400">{String(row.date)}</td>
                                {["100g","200g","500g","1000g"].map((sz) => {
                                  const qty = Number(row[`${sz}_qty`] ?? 0);
                                  return (
                                    <td key={sz} className={`py-1.5 px-3 text-right ${qty > 0 ? "text-white font-semibold" : "text-gray-600"}`}>
                                      {qty > 0 ? qty : "—"}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {variantStats.every((v) => v.totalQty === 0) && (
                    <div className="text-center py-16 text-gray-500">
                      <Layers className="w-10 h-10 mx-auto mb-3 opacity-30" />
                      <p className="text-sm">No paid orders yet — variant sales data will appear here once orders are placed.</p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ══════════ REVIEWS ══════════ */}
          {tab === "reviews" && (
            <div className="space-y-6">
              <h1 className="text-xl font-bold text-white">Reviews</h1>

              {/* Analytics */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                  <h3 className="font-semibold text-white mb-4 text-sm">Avg Rating by Product</h3>
                  {reviewProductRatings.length === 0 ? (
                    <p className="text-gray-500 text-sm text-center py-8">No review data yet</p>
                  ) : (
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart data={reviewProductRatings} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" horizontal={false} />
                        <XAxis type="number" domain={[0, 5]} tick={{ fill: "#9ca3af", fontSize: 10 }} tickCount={6} axisLine={false} tickLine={false} />
                        <YAxis dataKey="name" type="category" tick={{ fill: "#9ca3af", fontSize: 10 }} width={90} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: 8, color: "#fff", fontSize: 11 }} formatter={(v: number) => [`${v} ★`, "Avg Rating"]} />
                        <Bar dataKey="avgRating" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>

                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                  <h3 className="font-semibold text-white mb-4 text-sm">Reviews Over Time</h3>
                  {reviewsByDate.length === 0 ? (
                    <p className="text-gray-500 text-sm text-center py-8">No review data yet</p>
                  ) : (
                    <ResponsiveContainer width="100%" height={200}>
                      <AreaChart data={reviewsByDate}>
                        <defs>
                          <linearGradient id="revCount" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#a3e635" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#a3e635" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis dataKey="month" tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                        <Tooltip contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: 8, color: "#fff" }} formatter={(v: number) => [v, "Reviews"]} />
                        <Area type="monotone" dataKey="count" stroke="#a3e635" fill="url(#revCount)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                  <h3 className="font-semibold text-white mb-3 text-sm">Most Reviewed Products</h3>
                  {topReviewedProducts.most.length === 0 ? (
                    <p className="text-gray-500 text-sm">No data</p>
                  ) : topReviewedProducts.most.map((p, i) => (
                    <div key={p.name} className="flex items-center gap-3 py-2 border-b border-gray-700/40 last:border-0">
                      <span className="text-gray-500 text-xs w-4">{i + 1}</span>
                      <span className="flex-1 text-sm text-white truncate">{p.name}</span>
                      <span className="text-amber-400 text-xs font-semibold">{p.avgRating} ★</span>
                      <span className="text-gray-400 text-xs">{p.count} reviews</span>
                    </div>
                  ))}
                </div>
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                  <h3 className="font-semibold text-white mb-3 text-sm">Lowest Rated Products</h3>
                  {topReviewedProducts.lowest.length === 0 ? (
                    <p className="text-gray-500 text-sm">No data</p>
                  ) : topReviewedProducts.lowest.map((p, i) => (
                    <div key={`low-${p.name}`} className="flex items-center gap-3 py-2 border-b border-gray-700/40 last:border-0">
                      <span className="text-gray-500 text-xs w-4">{i + 1}</span>
                      <span className="flex-1 text-sm text-white truncate">{p.name}</span>
                      <span className={`text-xs font-semibold ${p.avgRating < 3 ? "text-red-400" : "text-orange-400"}`}>{p.avgRating} ★</span>
                      <span className="text-gray-400 text-xs">{p.count} reviews</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Filter + Search */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input value={reviewSearch} onChange={(e) => setReviewSearch(e.target.value)} placeholder="Search by reviewer, product, or content…" className="w-full pl-9 pr-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" />
                </div>
                <div className="flex gap-2 flex-wrap">
                  {["all", "pending", "approved", "rejected"].map((s) => (
                    <button
                      key={s}
                      onClick={() => setReviewStatusFilter(s)}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold capitalize transition-colors ${reviewStatusFilter === s ? "bg-amber-500 text-gray-900" : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white border border-gray-700"}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-750 border-b border-gray-700 text-gray-400 text-xs uppercase tracking-wide">
                      {["Reviewer", "Product", "Rating", "Title / Comment", "Status", "Date", "Actions"].map((h) => (
                        <th key={h} className="text-left px-4 py-3 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-700/50">
                    {reviewsLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 bg-gray-700 rounded animate-pulse" /></td></tr>
                      ))
                    ) : filteredReviews.length === 0 ? (
                      <tr><td colSpan={7} className="px-4 py-10 text-center text-gray-500">No reviews found</td></tr>
                    ) : filteredReviews.map((r: AdminReview) => (
                      <React.Fragment key={r.id}>
                        <tr className="hover:bg-gray-750 transition-colors">
                          <td className="px-4 py-3">
                            <div>
                              <p className="text-white font-medium text-xs">{r.userName}</p>
                              {r.verifiedPurchase && <span className="text-[10px] text-green-400">✓ Verified</span>}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-400 text-xs max-w-[120px] truncate">{r.productName ?? `#${r.productId}`}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                              <span className="text-white text-xs font-semibold">{r.rating}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 max-w-[180px]">
                            {r.title && <p className="text-white text-xs font-medium truncate">{r.title}</p>}
                            {r.comment && <p className="text-gray-400 text-xs truncate">{r.comment}</p>}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${{ approved: "bg-green-900/50 text-green-400", rejected: "bg-red-900/50 text-red-400", pending: "bg-yellow-900/50 text-yellow-400" }[r.status] ?? "bg-gray-700 text-gray-400"}`}>
                              {r.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-500 text-xs">{new Date(r.createdAt).toLocaleDateString("en-IN")}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {r.status !== "approved" && (
                                <button
                                  onClick={async () => {
                                    try {
                                      await updateReviewStatus.mutateAsync({ reviewId: r.id, status: "approved" });
                                      toast({ title: `Review #${r.id} approved ✓` });
                                    } catch {
                                      toast({ title: "Failed to approve review", variant: "destructive" });
                                    }
                                  }}
                                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-green-900/50 text-green-400 hover:bg-green-800 transition-colors"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" /> Approve
                                </button>
                              )}
                              {r.status !== "rejected" && (
                                <button
                                  onClick={async () => {
                                    try {
                                      await updateReviewStatus.mutateAsync({ reviewId: r.id, status: "rejected" });
                                      toast({ title: `Review #${r.id} rejected` });
                                    } catch {
                                      toast({ title: "Failed to reject review", variant: "destructive" });
                                    }
                                  }}
                                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-red-900/50 text-red-400 hover:bg-red-800 transition-colors"
                                >
                                  <XCircle className="w-3.5 h-3.5" /> Reject
                                </button>
                              )}
                              <button
                                onClick={() => setExpandedReplyId(expandedReplyId === r.id ? null : r.id)}
                                className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-blue-900/40 text-blue-400 hover:bg-blue-800/60 transition-colors"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                {r.replies?.length > 0 ? `Reply (${r.replies.length})` : "Reply"}
                                {expandedReplyId === r.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </button>
                              <button
                                onClick={async () => {
                                  if (!confirm("Delete this review permanently?")) return;
                                  try {
                                    await adminDeleteReview.mutateAsync(r.id);
                                    toast({ title: `Review #${r.id} deleted` });
                                  } catch {
                                    toast({ title: "Failed to delete review", variant: "destructive" });
                                  }
                                }}
                                className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-900/30 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {expandedReplyId === r.id && (
                          <tr key={`reply-${r.id}`}>
                            <td colSpan={7} className="px-4 py-4 bg-gray-900/40">
                              <div className="space-y-3">
                                {r.replies && r.replies.length > 0 && (
                                  <div className="space-y-2">
                                    {r.replies.map((rep) => (
                                      <div key={rep.id} className="bg-green-900/20 border border-green-700/30 rounded-lg px-3 py-2">
                                        <p className="text-[10px] text-green-400 font-semibold mb-1">{rep.adminName} · {new Date(rep.createdAt).toLocaleDateString("en-IN")}</p>
                                        <p className="text-xs text-gray-300">{rep.reply}</p>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                <div className="flex gap-2">
                                  <input
                                    value={replyTexts[r.id] ?? ""}
                                    onChange={(e) => setReplyTexts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                                    placeholder="Write a brand response…"
                                    className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                                  />
                                  <button
                                    onClick={async () => {
                                      const text = replyTexts[r.id]?.trim();
                                      if (!text) return;
                                      try {
                                        await replyToReview.mutateAsync({ reviewId: r.id, reply: text });
                                        setReplyTexts((prev) => ({ ...prev, [r.id]: "" }));
                                        toast({ title: "Reply posted!" });
                                      } catch {
                                        toast({ title: "Failed to post reply", variant: "destructive" });
                                      }
                                    }}
                                    disabled={!replyTexts[r.id]?.trim() || replyToReview.isPending}
                                    className="px-3 py-2 bg-amber-500 hover:bg-amber-400 text-gray-900 font-semibold text-xs rounded-lg disabled:opacity-50 transition-colors"
                                  >
                                    Post Reply
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ══════════ SETTINGS ══════════ */}
          {tab === "questions" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold text-white">Customer Questions</h1>
                <button onClick={loadAdminQuestions} className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-400 hover:text-white rounded-lg text-xs transition-colors">
                  Refresh
                </button>
              </div>

              {/* Stats row */}
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Total Questions", value: adminQuestions.length, color: "text-white" },
                  { label: "Unanswered", value: adminQuestions.filter((q) => q.answers.length === 0).length, color: "text-red-400" },
                  { label: "Answered", value: adminQuestions.filter((q) => q.answers.length > 0).length, color: "text-green-400" },
                ].map((s) => (
                  <div key={s.label} className="bg-gray-800 rounded-xl border border-gray-700 p-4 text-center">
                    <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                    <p className="text-gray-400 text-xs mt-1">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Search + Filter */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    value={questionSearch}
                    onChange={(e) => setQuestionSearch(e.target.value)}
                    placeholder="Search by question, customer, or product…"
                    className="w-full pl-9 pr-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-green-500"
                  />
                </div>
                <div className="flex gap-2">
                  {(["all", "unanswered", "answered"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setQuestionFilter(f)}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold capitalize transition-colors ${questionFilter === f ? "bg-green-600 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white border border-gray-700"}`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* Questions list */}
              {questionsLoading ? (
                <div className="flex items-center justify-center py-16 text-gray-500">
                  <div className="w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin mr-3" />
                  Loading questions…
                </div>
              ) : filteredQuestions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-gray-600">
                  <MessageSquare className="w-10 h-10 mb-3 opacity-30" />
                  <p className="text-sm">No questions found</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredQuestions.map((q) => {
                    const isExpanded = expandedQId === q.id;
                    const answered = q.answers.length > 0;
                    const adminAnswer = q.answers.find((a) => a.isAdmin);
                    return (
                      <div key={q.id} className={`bg-gray-800 rounded-xl border transition-colors ${answered ? "border-green-800/40" : "border-red-800/40"}`}>
                        {/* Header row */}
                        <button
                          onClick={() => setExpandedQId(isExpanded ? null : q.id)}
                          className="w-full flex items-start gap-3 p-4 text-left"
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-white mt-0.5 ${answered ? "bg-gradient-to-br from-green-500 to-emerald-600" : "bg-gradient-to-br from-gray-600 to-gray-700"}`}>
                            {q.userName[0]?.toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <span className="text-white text-sm font-semibold">{q.userName}</span>
                              {q.productName && (
                                <span className="text-[10px] bg-gray-700 text-gray-300 px-1.5 py-0.5 rounded-full">{q.productName}</span>
                              )}
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ml-auto flex-shrink-0 ${answered ? "bg-green-900/60 text-green-400" : "bg-red-900/50 text-red-400"}`}>
                                {answered ? "Answered" : "Needs reply"}
                              </span>
                            </div>
                            <p className="text-gray-300 text-sm leading-relaxed">{q.question}</p>
                            {adminAnswer && !isExpanded && (
                              <p className="text-green-400 text-xs mt-1.5 italic line-clamp-1">✓ "{adminAnswer.answer}"</p>
                            )}
                            <p className="text-gray-600 text-[10px] mt-1.5">
                              {new Date(q.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>
                          {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-500 flex-shrink-0 mt-1" /> : <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0 mt-1" />}
                        </button>

                        {/* Expanded: existing answers + reply form */}
                        {isExpanded && (
                          <div className="px-4 pb-4 space-y-3 border-t border-gray-700/50 pt-3">
                            {q.answers.length > 0 && (
                              <div className="space-y-2">
                                {q.answers.map((a) => (
                                  <div key={a.id} className={`rounded-lg px-3 py-2.5 ${a.isAdmin ? "bg-green-900/20 border border-green-800/40" : "bg-gray-700/50"}`}>
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="text-xs font-semibold text-white">{a.userName}</span>
                                      {a.isAdmin && <span className="text-[9px] bg-green-700 text-white px-1.5 py-0.5 rounded-full font-medium">Admin</span>}
                                      <span className="text-gray-500 text-[10px] ml-auto">
                                        {new Date(a.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                                      </span>
                                    </div>
                                    <p className="text-gray-300 text-sm leading-relaxed">{a.answer}</p>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Answer form */}
                            <div className="space-y-2">
                              <label className="text-xs text-gray-400 font-medium">
                                {adminAnswer ? "Post another answer" : "Post your answer"}
                              </label>
                              <textarea
                                rows={3}
                                value={answerTexts[q.id] ?? ""}
                                onChange={(e) => setAnswerTexts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                                placeholder="Write a helpful answer for the customer…"
                                className="w-full px-3 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-green-500 resize-none"
                              />
                              <div className="flex justify-end">
                                <button
                                  onClick={() => submitAnswer(q.id)}
                                  disabled={!answerTexts[q.id]?.trim() || answerSubmitting === q.id}
                                  className="px-4 py-2 bg-green-600 hover:bg-green-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold rounded-lg text-sm transition-colors flex items-center gap-2"
                                >
                                  {answerSubmitting === q.id ? (
                                    <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />Posting…</>
                                  ) : (
                                    <><CheckCircle className="w-3.5 h-3.5" />Post Answer</>
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ══════════ MESSAGES ══════════ */}
          {tab === "messages" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold text-white">Customer Messages</h1>
                <button onClick={loadAdminMessages} className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-400 hover:text-white rounded-lg text-xs transition-colors">
                  Refresh
                </button>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Total Messages", value: adminMessages.length, color: "text-white" },
                  { label: "Unread", value: adminMessages.filter((m) => !m.read).length, color: "text-amber-400" },
                  { label: "Read", value: adminMessages.filter((m) => m.read).length, color: "text-green-400" },
                ].map((s) => (
                  <div key={s.label} className="bg-gray-800 rounded-xl border border-gray-700 p-4 text-center">
                    <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                    <p className="text-gray-400 text-xs mt-1">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Search + Filter */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    value={messageSearch}
                    onChange={(e) => setMessageSearch(e.target.value)}
                    placeholder="Search by name, email, or message…"
                    className="w-full pl-9 pr-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="flex gap-2">
                  {(["all", "unread", "read"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setMessageFilter(f)}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold capitalize transition-colors ${messageFilter === f ? "bg-amber-500 text-gray-900" : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white border border-gray-700"}`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* Messages list */}
              {messagesLoading ? (
                <div className="flex items-center justify-center py-16 text-gray-500">
                  <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mr-3" />
                  Loading messages…
                </div>
              ) : filteredMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-gray-600">
                  <Mail className="w-10 h-10 mb-3 opacity-30" />
                  <p className="text-sm">No messages found</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredMessages.map((msg) => {
                    const isExpanded = expandedMsgId === msg.id;
                    return (
                      <div
                        key={msg.id}
                        id={`m${msg.id}`}
                        className={`bg-gray-800 rounded-xl border transition-colors ${msg.read ? "border-gray-700" : "border-amber-700/50"}`}
                      >
                        {/* Header row */}
                        <button
                          onClick={() => {
                            setExpandedMsgId(isExpanded ? null : msg.id);
                            if (!msg.read) markMessageRead(msg.id);
                          }}
                          className="w-full flex items-start gap-3 p-4 text-left"
                        >
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold text-white mt-0.5 ${msg.read ? "bg-gray-600" : "bg-gradient-to-br from-amber-500 to-orange-500"}`}>
                            {msg.name[0]?.toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span className="text-white text-sm font-semibold">{msg.name}</span>
                              <span className="text-gray-400 text-xs">{msg.email}</span>
                              {msg.phone && <span className="text-gray-500 text-xs">{msg.phone}</span>}
                              {!msg.read && (
                                <span className="text-[10px] bg-amber-900/60 text-amber-400 px-1.5 py-0.5 rounded-full font-medium ml-auto flex-shrink-0">New</span>
                              )}
                            </div>
                            <p className="text-gray-300 text-sm leading-relaxed line-clamp-2">{msg.message}</p>
                            <p className="text-gray-600 text-[10px] mt-1.5">
                              {new Date(msg.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>
                          {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-500 flex-shrink-0 mt-1" /> : <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0 mt-1" />}
                        </button>

                        {/* Expanded: full message + actions */}
                        {isExpanded && (
                          <div className="px-4 pb-4 border-t border-gray-700/50 pt-3 space-y-3">
                            <div className="bg-gray-700/40 rounded-lg p-3">
                              <p className="text-gray-200 text-sm leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <a
                                href={`mailto:${msg.email}?subject=Re: Your message to Farm By Gaavwala`}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-900/40 text-amber-400 hover:bg-amber-800/60 transition-colors"
                              >
                                <Mail className="w-3.5 h-3.5" /> Reply via Email
                              </a>
                              {msg.phone && (
                                <a
                                  href={`https://wa.me/${msg.phone.replace(/\D/g, "")}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-green-900/40 text-green-400 hover:bg-green-800/60 transition-colors"
                                >
                                  💬 Reply on WhatsApp
                                </a>
                              )}
                              <button
                                onClick={() => deleteMessage(msg.id)}
                                className="ml-auto p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-900/30 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ══════════ SALES REPORT ══════════ */}
          {tab === "sales" && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-white">Sales Report</h1>
                  <p className="text-xs text-gray-400 mt-0.5">Analyze your sales performance across different dimensions</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={exportSalesCSV}
                    disabled={reportRows.length === 0}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold rounded-lg text-sm transition-colors border border-gray-600"
                  >
                    <Download className="w-4 h-4" />
                    CSV
                  </button>
                  <button
                    onClick={exportSalesPDF}
                    disabled={reportRows.length === 0}
                    className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-gray-900 font-semibold rounded-lg text-sm transition-colors"
                  >
                    <FileDown className="w-4 h-4" />
                    Export PDF
                  </button>
                </div>
              </div>

              {/* Report Type Selector */}
              <div className="flex flex-wrap gap-2">
                {(["date", "month", "year", "product", "category"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      setReportType(t);
                      fetchSalesReport(t, reportStart, reportEnd);
                    }}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors capitalize ${
                      reportType === t
                        ? "bg-amber-500 text-gray-900"
                        : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white border border-gray-700"
                    }`}
                  >
                    {t === "date" ? "Date-wise" : t === "month" ? "Month-wise" : t === "year" ? "Year-wise" : t === "product" ? "Product-wise" : "Category-wise"}
                  </button>
                ))}
              </div>

              {/* Date Range Filter */}
              <div className="bg-gray-800/60 border border-gray-700 rounded-2xl p-5 space-y-4">
                {/* Quick preset chips */}
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: "Today",        s: () => { const d = new Date().toISOString().slice(0,10); return [d, d]; } },
                    { label: "This Month",   s: () => { const n = new Date(); return [`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-01`, n.toISOString().slice(0,10)]; } },
                    { label: "Last 3 Months",s: () => { const n = new Date(); const p = new Date(n); p.setMonth(p.getMonth()-3); return [p.toISOString().slice(0,10), n.toISOString().slice(0,10)]; } },
                    { label: "This Year",    s: () => [`${new Date().getFullYear()}-01-01`, new Date().toISOString().slice(0,10)] },
                    { label: "Last Year",    s: () => { const y = new Date().getFullYear()-1; return [`${y}-01-01`, `${y}-12-31`]; } },
                    { label: "All Time",     s: () => ["2025-01-01", new Date().toISOString().slice(0,10)] },
                  ].map(({ label, s }) => (
                    <button
                      key={label}
                      onClick={() => {
                        const [st, en] = s();
                        setReportStart(st); setReportEnd(en);
                        fetchSalesReport(reportType, st, en);
                      }}
                      className="px-3 py-1.5 rounded-full text-xs font-medium bg-gray-700 hover:bg-amber-500 hover:text-gray-900 text-gray-300 transition-all border border-gray-600 hover:border-amber-500"
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Custom date range row */}
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[140px]">
                    <label className="block text-[11px] font-medium text-gray-400 mb-1.5 uppercase tracking-wider">From</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-amber-400 pointer-events-none" />
                      <input
                        type="date"
                        value={reportStart}
                        onChange={(e) => setReportStart(e.target.value)}
                        className="w-full pl-8 pr-3 py-2.5 bg-gray-900 border border-gray-600 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 [color-scheme:dark]"
                      />
                    </div>
                  </div>
                  <div className="text-gray-500 mb-2.5 font-medium text-sm">→</div>
                  <div className="flex-1 min-w-[140px]">
                    <label className="block text-[11px] font-medium text-gray-400 mb-1.5 uppercase tracking-wider">To</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-amber-400 pointer-events-none" />
                      <input
                        type="date"
                        value={reportEnd}
                        onChange={(e) => setReportEnd(e.target.value)}
                        className="w-full pl-8 pr-3 py-2.5 bg-gray-900 border border-gray-600 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 [color-scheme:dark]"
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => fetchSalesReport(reportType, reportStart, reportEnd)}
                    className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-gray-900 font-semibold rounded-xl text-sm transition-colors flex items-center gap-2 shadow-lg shadow-amber-500/20"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    Apply
                  </button>
                </div>

                {/* Active range display */}
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block"></span>
                  Showing data from <span className="text-amber-400 font-medium mx-1">{reportStart}</span> to <span className="text-amber-400 font-medium mx-1">{reportEnd}</span>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: "Total Orders", value: reportSummary.totalOrders.toLocaleString("en-IN"), icon: ShoppingCart, color: "text-blue-400", bg: "bg-blue-900/20 border-blue-900/30" },
                  { label: "Qty Sold", value: reportSummary.totalQuantity.toLocaleString("en-IN"), icon: Package, color: "text-purple-400", bg: "bg-purple-900/20 border-purple-900/30" },
                  { label: "Total Sales", value: `₹${reportSummary.totalSales.toLocaleString("en-IN")}`, icon: TrendingUp, color: "text-amber-400", bg: "bg-amber-900/20 border-amber-900/30" },
                  { label: "Revenue (Paid)", value: `₹${reportSummary.revenue.toLocaleString("en-IN")}`, icon: FileBarChart2, color: "text-green-400", bg: "bg-green-900/20 border-green-900/30" },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div key={card.label} className={`rounded-xl p-4 border ${card.bg}`}>
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-gray-400 text-xs font-medium">{card.label}</p>
                        <Icon className={`w-4 h-4 ${card.color}`} />
                      </div>
                      <p className={`text-2xl font-bold ${card.color}`}>{card.value}</p>
                    </div>
                  );
                })}
              </div>

              {/* Bar Chart */}
              {reportRows.length > 0 && (
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700">
                  <h3 className="font-semibold text-white mb-4 text-sm">
                    {reportType === "product" ? "Sales by Product" : reportType === "category" ? "Sales by Category" : "Sales Over Time"}
                    <span className="text-gray-500 font-normal ml-2">— Total Sales (₹)</span>
                  </h3>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={reportRows.slice(0, 20).map((r) => ({ name: r.period.length > 16 ? r.period.slice(0, 14) + "…" : r.period, total: r.total, revenue: r.revenue }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="name" tick={{ fill: "#9ca3af", fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "#9ca3af", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: 8, color: "#fff", fontSize: 12 }}
                        formatter={(v: number, name: string) => [`₹${v.toLocaleString("en-IN")}`, name === "total" ? "Total Sales" : "Revenue (Paid)"]}
                      />
                      <Bar dataKey="total" fill="#f59e0b" radius={[4, 4, 0, 0]} name="total" />
                      <Bar dataKey="revenue" fill="#22c55e" radius={[4, 4, 0, 0]} name="revenue" />
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="flex gap-4 mt-2 justify-end">
                    <span className="flex items-center gap-1.5 text-xs text-gray-400"><span className="w-3 h-3 rounded-sm bg-amber-500 inline-block" />Total Sales</span>
                    <span className="flex items-center gap-1.5 text-xs text-gray-400"><span className="w-3 h-3 rounded-sm bg-green-500 inline-block" />Revenue (Paid)</span>
                  </div>
                </div>
              )}

              {/* ── Year-over-Year Comparison Chart ── */}
              {yoyData && yoyData.years.length >= 1 && (
                <div className="bg-gray-800 rounded-xl p-5 border border-gray-700 space-y-4">
                  {/* Header row */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-white text-sm">Year-over-Year Comparison</h3>
                      <p className="text-xs text-gray-500 mt-0.5">Monthly {yoyMetric === "revenue" ? "Revenue (Paid)" : "Total Sales"} — {yoyData.years.join(" vs ")}</p>
                    </div>
                    {/* Metric toggle */}
                    <div className="flex items-center gap-1 bg-gray-900 rounded-lg p-1">
                      {(["revenue", "total"] as const).map((m) => (
                        <button key={m} onClick={() => setYoyMetric(m)}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${yoyMetric === m ? "bg-amber-500 text-gray-900" : "text-gray-400 hover:text-white"}`}>
                          {m === "revenue" ? "Revenue (Paid)" : "Total Sales"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Year summary cards */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {yoyData.years.map((yr, idx) => {
                      const t = yoyData.yearTotals[yr];
                      const prevYr = yoyData.years[idx - 1];
                      const prev = prevYr ? yoyData.yearTotals[prevYr] : null;
                      const val = yoyMetric === "revenue" ? t.revenue : t.total;
                      const prevVal = prev ? (yoyMetric === "revenue" ? prev.revenue : prev.total) : null;
                      const growth = prevVal && prevVal > 0 ? ((val - prevVal) / prevVal) * 100 : null;
                      const YEAR_COLORS = ["#f59e0b", "#3b82f6", "#a855f7", "#22c55e"];
                      return (
                        <div key={yr} className="bg-gray-900/60 rounded-xl p-3 border border-gray-700">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs text-gray-400 font-medium">{yr}</span>
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: YEAR_COLORS[idx] }} />
                          </div>
                          <div className="text-base font-bold text-white">₹{val.toLocaleString("en-IN")}</div>
                          <div className="text-[11px] text-gray-500 mt-0.5">{t.orders} orders</div>
                          {growth !== null && (
                            <div className={`text-[11px] font-semibold mt-1 ${growth >= 0 ? "text-green-400" : "text-red-400"}`}>
                              {growth >= 0 ? "▲" : "▼"} {Math.abs(growth).toFixed(1)}% vs {prevYr}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Grouped bar chart */}
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                      data={yoyData.data}
                      barCategoryGap="20%"
                      barGap={3}
                      margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" vertical={false} />
                      <XAxis dataKey="month" tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "#9ca3af", fontSize: 10 }} axisLine={false} tickLine={false}
                        tickFormatter={(v) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: 10, fontSize: 12, color: "#fff" }}
                        formatter={(v: number, name: string) => [`₹${Number(v).toLocaleString("en-IN")}`, name]}
                        cursor={{ fill: "rgba(255,255,255,0.04)" }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
                        formatter={(value) => <span style={{ color: "#9ca3af" }}>{value}</span>}
                      />
                      {(() => {
                        const YEAR_COLORS = ["#f59e0b", "#3b82f6", "#a855f7", "#22c55e"];
                        return yoyData.years.map((yr, idx) => (
                          <Bar
                            key={yr}
                            dataKey={`${yr}_${yoyMetric}`}
                            name={String(yr)}
                            fill={YEAR_COLORS[idx]}
                            radius={[3, 3, 0, 0]}
                          />
                        ));
                      })()}
                    </BarChart>
                  </ResponsiveContainer>

                  {/* Month-by-month growth table */}
                  {yoyData.years.length >= 2 && (() => {
                    const [yr1, yr2] = yoyData.years.slice(-2);
                    const MONTHS_WITH_DATA = yoyData.data.filter((d) => (d[`${yr2}_${yoyMetric}`] as number) > 0 || (d[`${yr1}_${yoyMetric}`] as number) > 0);
                    if (MONTHS_WITH_DATA.length === 0) return null;
                    return (
                      <div className="border border-gray-700 rounded-xl overflow-hidden">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="bg-gray-900/70 border-b border-gray-700">
                              <th className="text-left px-4 py-2.5 text-gray-400 font-medium">Month</th>
                              <th className="text-right px-4 py-2.5 text-amber-400 font-medium">{yr1}</th>
                              <th className="text-right px-4 py-2.5 text-blue-400 font-medium">{yr2}</th>
                              <th className="text-right px-4 py-2.5 text-gray-400 font-medium">Change</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-700/50">
                            {MONTHS_WITH_DATA.map((d) => {
                              const v1 = d[`${yr1}_${yoyMetric}`] as number;
                              const v2 = d[`${yr2}_${yoyMetric}`] as number;
                              const pct = v1 > 0 ? ((v2 - v1) / v1) * 100 : null;
                              return (
                                <tr key={d.month as string} className="hover:bg-gray-700/20">
                                  <td className="px-4 py-2 text-gray-300 font-medium">{d.month as string}</td>
                                  <td className="px-4 py-2 text-right text-gray-400">₹{v1.toLocaleString("en-IN")}</td>
                                  <td className="px-4 py-2 text-right text-white font-medium">₹{v2.toLocaleString("en-IN")}</td>
                                  <td className="px-4 py-2 text-right">
                                    {v2 === 0 ? <span className="text-gray-600">—</span>
                                      : pct === null ? <span className="text-gray-500">New</span>
                                      : <span className={pct >= 0 ? "text-green-400 font-semibold" : "text-red-400 font-semibold"}>
                                          {pct >= 0 ? "▲" : "▼"} {Math.abs(pct).toFixed(1)}%
                                        </span>
                                    }
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Data Table */}
              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-700 flex items-center justify-between">
                  <h3 className="font-semibold text-white text-sm">
                    {reportType === "date" ? "Date-wise Breakdown" : reportType === "month" ? "Month-wise Breakdown" : reportType === "year" ? "Year-wise Breakdown" : reportType === "product" ? "Product-wise Breakdown" : "Category-wise Breakdown"}
                  </h3>
                  <span className="text-xs text-gray-500">{reportRows.length} {reportRows.length === 1 ? "row" : "rows"}</span>
                </div>

                {reportLoading ? (
                  <div className="flex items-center justify-center py-16 text-gray-500">
                    <div className="animate-spin w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full mr-3" />
                    Loading report…
                  </div>
                ) : reportRows.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-gray-600">
                    <FileBarChart2 className="w-10 h-10 mb-3 opacity-30" />
                    <p className="text-sm">No sales data for the selected period</p>
                    <p className="text-xs mt-1 opacity-60">Try adjusting the date range or report type</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-700">
                          <th className="text-left px-5 py-3 text-xs font-medium text-gray-400 uppercase tracking-wide">
                            {reportType === "product" || reportType === "category" ? "Name" : "Period"}
                          </th>
                          <th className="text-right px-5 py-3 text-xs font-medium text-gray-400 uppercase tracking-wide">Orders</th>
                          <th className="text-right px-5 py-3 text-xs font-medium text-gray-400 uppercase tracking-wide">Qty Sold</th>
                          <th className="text-right px-5 py-3 text-xs font-medium text-gray-400 uppercase tracking-wide">Total Sales</th>
                          <th className="text-right px-5 py-3 text-xs font-medium text-gray-400 uppercase tracking-wide">Revenue (Paid)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-700/60">
                        {reportRows.map((row, i) => (
                          <tr key={i} className="hover:bg-gray-700/30 transition-colors">
                            <td className="px-5 py-3.5 text-white font-medium">
                              <div className="flex items-center gap-2">
                                {row.emoji && <span className="text-base">{row.emoji}</span>}
                                <span>{row.period}</span>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right text-gray-300">{row.orders.toLocaleString("en-IN")}</td>
                            <td className="px-5 py-3.5 text-right text-gray-300">{row.quantity.toLocaleString("en-IN")}</td>
                            <td className="px-5 py-3.5 text-right text-amber-400 font-medium">₹{row.total.toLocaleString("en-IN")}</td>
                            <td className="px-5 py-3.5 text-right text-green-400 font-medium">₹{row.revenue.toLocaleString("en-IN")}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-gray-600 bg-gray-700/30">
                          <td className="px-5 py-3.5 text-white font-bold text-xs uppercase tracking-wide">Grand Total</td>
                          <td className="px-5 py-3.5 text-right text-white font-bold">{reportSummary.totalOrders.toLocaleString("en-IN")}</td>
                          <td className="px-5 py-3.5 text-right text-white font-bold">{reportSummary.totalQuantity.toLocaleString("en-IN")}</td>
                          <td className="px-5 py-3.5 text-right text-amber-400 font-bold">₹{reportSummary.totalSales.toLocaleString("en-IN")}</td>
                          <td className="px-5 py-3.5 text-right text-green-400 font-bold">₹{reportSummary.revenue.toLocaleString("en-IN")}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "coupons" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <h1 className="text-xl font-bold text-white">Coupon Management</h1>
                  <p className="text-green-300 text-sm mt-0.5">Create and manage discount coupons for your customers</p>
                </div>
                <button onClick={openCreateCoupon} className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-white font-bold px-5 py-2.5 rounded-xl transition-all shadow-lg shadow-amber-900/20 text-sm">
                  <Plus className="w-4 h-4" /> New Coupon
                </button>
              </div>

              {couponsLoading ? (
                <div className="text-center py-16"><div className="animate-spin rounded-full h-10 w-10 border-2 border-amber-500 border-t-transparent mx-auto" /></div>
              ) : coupons.length === 0 ? (
                <div className="bg-white/5 rounded-2xl border border-white/10 p-16 text-center">
                  <div className="text-5xl mb-4">🎟️</div>
                  <p className="text-white font-bold text-lg mb-1">No coupons yet</p>
                  <p className="text-green-300 text-sm mb-5">Create your first coupon to offer discounts to customers</p>
                  <button onClick={openCreateCoupon} className="bg-amber-500 hover:bg-amber-400 text-white font-bold px-6 py-2.5 rounded-xl text-sm">Create First Coupon</button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                      { label: "Total Coupons", value: coupons.length, color: "text-white" },
                      { label: "Active", value: coupons.filter((c) => c.active && !c.isExpired).length, color: "text-emerald-400" },
                      { label: "Expired / Inactive", value: coupons.filter((c) => !c.active || c.isExpired).length, color: "text-red-400" },
                      { label: "Total Discount Given", value: `₹${coupons.reduce((s, c) => s + (c.totalDiscountGiven ?? 0), 0).toLocaleString("en-IN")}`, color: "text-amber-400" },
                    ].map((s) => (
                      <div key={s.label} className="bg-white/5 border border-white/10 rounded-2xl p-4">
                        <p className="text-green-300 text-xs font-medium">{s.label}</p>
                        <p className={`font-bold text-2xl mt-1 ${s.color}`}>{s.value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-3">
                    {coupons.map((c) => (
                      <div key={c.id} className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-amber-900 text-sm tracking-widest bg-amber-400 px-3 py-1 rounded-lg border border-amber-300 shadow-sm select-all">{c.code}</span>
                            {c.active && !c.isExpired ? (
                              <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">Active</span>
                            ) : c.isExpired ? (
                              <span className="bg-red-500/20 text-red-400 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">Expired</span>
                            ) : (
                              <span className="bg-stone-500/20 text-stone-400 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">Inactive</span>
                            )}
                            <span className="bg-white/10 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                              {c.discountType === "percentage" ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                            </span>
                          </div>
                          <p className="text-white font-semibold text-sm mt-1">{c.name}</p>
                          {c.description && <p className="text-green-300 text-xs mt-0.5 truncate">{c.description}</p>}
                          <div className="flex flex-wrap gap-3 mt-2 text-xs text-green-400">
                            {c.minOrderAmount > 0 && <span>Min. ₹{c.minOrderAmount}</span>}
                            {c.maxDiscountAmount && <span>Max. ₹{c.maxDiscountAmount} off</span>}
                            <span>{c.usedCount} used{c.usageLimit ? ` / ${c.usageLimit}` : ""}</span>
                            {c.expiresAt && <span>Expires {new Date(c.expiresAt).toLocaleDateString("en-IN")}</span>}
                            {c.totalDiscountGiven > 0 && <span className="text-amber-400">₹{c.totalDiscountGiven} total discount</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap shrink-0">
                          <button
                            onClick={() => handleToggleCoupon(c.id)}
                            title={c.active ? "Deactivate" : "Activate"}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${c.active ? "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30" : "bg-stone-500/20 text-stone-400 hover:bg-stone-500/30"}`}
                          >
                            {c.active ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                            {c.active ? "Active" : "Inactive"}
                          </button>
                          <button onClick={() => openEditCoupon(c)} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-green-300 hover:text-white transition-all">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDeleteCoupon(c.id)} className="p-2 rounded-lg bg-white/5 hover:bg-red-500/20 text-green-300 hover:text-red-400 transition-all">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {couponModal !== "" && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setCouponModal("")}>
                  <div className="bg-[#1a2e1a] border border-white/10 rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                    <h2 className="text-lg font-bold text-white mb-5">{couponModal === "edit" ? "Edit Coupon" : "Create New Coupon"}</h2>
                    <form onSubmit={handleSaveCoupon} className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-green-300 block mb-1.5">Coupon Code *</label>
                          <input required value={couponForm.code} onChange={(e) => setCouponForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="SUMMER20" className="w-full h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-stone-500 text-sm font-mono focus:outline-none focus:border-amber-500/50" />
                        </div>
                        <div>
                          <label className="text-xs font-medium text-green-300 block mb-1.5">Name *</label>
                          <input required value={couponForm.name} onChange={(e) => setCouponForm((f) => ({ ...f, name: e.target.value }))} placeholder="Summer Sale 20%" className="w-full h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-stone-500 text-sm focus:outline-none focus:border-amber-500/50" />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-medium text-green-300 block mb-1.5">Description</label>
                        <input value={couponForm.description} onChange={(e) => setCouponForm((f) => ({ ...f, description: e.target.value }))} placeholder="Optional description" className="w-full h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-stone-500 text-sm focus:outline-none focus:border-amber-500/50" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-green-300 block mb-1.5">Discount Type *</label>
                          <select value={couponForm.discountType} onChange={(e) => setCouponForm((f) => ({ ...f, discountType: e.target.value as "percentage" | "fixed" }))} className="w-full h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500/50">
                            <option value="percentage" className="bg-[#1a2e1a]">Percentage (%)</option>
                            <option value="fixed" className="bg-[#1a2e1a]">Fixed Amount (₹)</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-medium text-green-300 block mb-1.5">Discount Value *</label>
                          <input required type="number" min="1" value={couponForm.discountValue} onChange={(e) => setCouponForm((f) => ({ ...f, discountValue: e.target.value }))} placeholder={couponForm.discountType === "percentage" ? "e.g. 20" : "e.g. 100"} className="w-full h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-stone-500 text-sm focus:outline-none focus:border-amber-500/50" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-green-300 block mb-1.5">Min. Order Amount (₹)</label>
                          <input type="number" min="0" value={couponForm.minOrderAmount} onChange={(e) => setCouponForm((f) => ({ ...f, minOrderAmount: e.target.value }))} placeholder="0" className="w-full h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-stone-500 text-sm focus:outline-none focus:border-amber-500/50" />
                        </div>
                        {couponForm.discountType === "percentage" && (
                          <div>
                            <label className="text-xs font-medium text-green-300 block mb-1.5">Max. Discount (₹)</label>
                            <input type="number" min="0" value={couponForm.maxDiscountAmount} onChange={(e) => setCouponForm((f) => ({ ...f, maxDiscountAmount: e.target.value }))} placeholder="No cap" className="w-full h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-stone-500 text-sm focus:outline-none focus:border-amber-500/50" />
                          </div>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-green-300 block mb-1.5">Total Usage Limit</label>
                          <input type="number" min="1" value={couponForm.usageLimit} onChange={(e) => setCouponForm((f) => ({ ...f, usageLimit: e.target.value }))} placeholder="Unlimited" className="w-full h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-stone-500 text-sm focus:outline-none focus:border-amber-500/50" />
                        </div>
                        <div>
                          <label className="text-xs font-medium text-green-300 block mb-1.5">Per-User Limit</label>
                          <input type="number" min="1" value={couponForm.perUserLimit} onChange={(e) => setCouponForm((f) => ({ ...f, perUserLimit: e.target.value }))} placeholder="1" className="w-full h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-stone-500 text-sm focus:outline-none focus:border-amber-500/50" />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-medium text-green-300 block mb-1.5">Expiry Date & Time</label>
                        <input type="datetime-local" value={couponForm.expiresAt} onChange={(e) => setCouponForm((f) => ({ ...f, expiresAt: e.target.value }))} className="w-full h-10 px-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500/50" />
                      </div>
                      <div className="flex items-center gap-3">
                        <button type="button" onClick={() => setCouponForm((f) => ({ ...f, active: !f.active }))} className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${couponForm.active ? "bg-emerald-500" : "bg-stone-600"}`}>
                          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${couponForm.active ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                        <span className="text-sm text-white font-medium">{couponForm.active ? "Active" : "Inactive"}</span>
                      </div>
                      <div className="flex gap-3 pt-2">
                        <button type="button" onClick={() => setCouponModal("")} className="flex-1 h-11 rounded-xl border border-white/10 text-green-300 text-sm font-semibold hover:bg-white/5 transition-all">Cancel</button>
                        <button type="submit" disabled={couponSaving} className="flex-1 h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-bold text-sm transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                          {couponSaving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                          {couponModal === "edit" ? "Update Coupon" : "Create Coupon"}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "bulk" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold text-white">Bulk Import / Export</h1>
                <p className="text-green-300 text-sm mt-0.5">Export any data table as Excel or CSV — or import Products, Coupons, Vendors and Raw Materials in bulk</p>
              </div>

              {/* Entity selector */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {(Object.entries(BULK_ENTITY_META) as [string, typeof BULK_ENTITY_META[string]][]).map(([key, meta]) => (
                  <button
                    key={key}
                    onClick={() => { setBulkEntity(key as typeof bulkEntity); setBulkFile(null); setBulkResult(null); }}
                    className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-semibold transition-all ${bulkEntity === key ? "bg-amber-500/20 border-amber-500/40 text-amber-300" : "bg-white/5 border-white/10 text-stone-400 hover:bg-white/10 hover:text-white"}`}
                  >
                    <span className="text-xl">{meta.emoji}</span>
                    <span className="text-center leading-tight">{meta.label}</span>
                    {meta.importable && <span className="text-[9px] text-green-400 font-bold">Import + Export</span>}
                    {!meta.importable && <span className="text-[9px] text-stone-500 font-bold">Export only</span>}
                  </button>
                ))}
              </div>

              {/* Selected entity info bar */}
              {(() => {
                const meta = BULK_ENTITY_META[bulkEntity];
                return (
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-start gap-3">
                    <span className="text-3xl mt-0.5">{meta.emoji}</span>
                    <div>
                      <h2 className="text-white font-bold text-base">{meta.label}</h2>
                      <p className="text-green-300 text-sm mt-0.5">{meta.description}</p>
                    </div>
                  </div>
                );
              })()}

              <div className="grid md:grid-cols-2 gap-5">
                {/* Export panel — always visible */}
                <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center"><Download className="w-5 h-5 text-emerald-400" /></div>
                    <div>
                      <h2 className="text-white font-bold">Export {BULK_ENTITY_META[bulkEntity].label}</h2>
                      <p className="text-green-300 text-xs">Download as Excel (.xlsx) or CSV</p>
                    </div>
                  </div>
                  <p className="text-green-400 text-sm">{BULK_ENTITY_META[bulkEntity].description} Opens in Excel or Google Sheets.</p>
                  <div className="flex gap-3">
                    <button onClick={() => handleBulkExport("xlsx")} className="flex-1 flex items-center justify-center gap-2 h-11 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 font-semibold rounded-xl text-sm transition-all border border-emerald-500/20">
                      <FileSpreadsheet className="w-4 h-4" /> Export Excel
                    </button>
                    <button onClick={() => handleBulkExport("csv")} className="flex-1 flex items-center justify-center gap-2 h-11 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 font-semibold rounded-xl text-sm transition-all border border-emerald-500/20">
                      <FileDown className="w-4 h-4" /> Export CSV
                    </button>
                  </div>
                </div>

                {/* Import panel — only for importable entities */}
                {BULK_ENTITY_META[bulkEntity].importable ? (
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center"><Upload className="w-5 h-5 text-amber-400" /></div>
                      <div>
                        <h2 className="text-white font-bold">Import {BULK_ENTITY_META[bulkEntity].label}</h2>
                        <p className="text-green-300 text-xs">Upload an Excel or CSV file to bulk-create records</p>
                      </div>
                    </div>

                    {BULK_ENTITY_META[bulkEntity].importNote && (
                      <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2.5">
                        <p className="text-amber-300 text-xs leading-relaxed">{BULK_ENTITY_META[bulkEntity].importNote}</p>
                      </div>
                    )}

                    <button onClick={handleBulkTemplate} className="flex items-center justify-center gap-2 h-10 w-full bg-white/5 hover:bg-white/10 text-green-300 font-semibold rounded-xl text-sm transition-all border border-white/10">
                      <Download className="w-3.5 h-3.5" /> Download Import Template (.xlsx)
                    </button>

                    <label className={`flex flex-col items-center justify-center gap-2 h-24 border-2 border-dashed rounded-xl cursor-pointer transition-all ${bulkFile ? "border-amber-500/50 bg-amber-500/10" : "border-white/10 hover:border-white/20 bg-white/5"}`}>
                      <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { setBulkFile(e.target.files?.[0] ?? null); setBulkResult(null); }} />
                      <Upload className={`w-5 h-5 ${bulkFile ? "text-amber-400" : "text-stone-500"}`} />
                      <span className={`text-xs font-semibold ${bulkFile ? "text-amber-300" : "text-stone-500"}`}>{bulkFile ? bulkFile.name : "Click to select .xlsx or .csv file"}</span>
                    </label>

                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setBulkUpdateExisting(!bulkUpdateExisting)} className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${bulkUpdateExisting ? "bg-amber-500" : "bg-stone-600"}`}>
                        <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${bulkUpdateExisting ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                      <span className="text-xs text-green-300 font-medium">Update existing records if name / code matches</span>
                    </div>

                    <button onClick={handleBulkImport} disabled={!bulkFile || bulkImporting} className="w-full h-11 bg-amber-500 hover:bg-amber-400 text-white font-bold rounded-xl text-sm transition-all disabled:opacity-40 flex items-center justify-center gap-2">
                      {bulkImporting ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Importing…</> : <><Upload className="w-3.5 h-3.5" /> Start Import</>}
                    </button>
                  </div>
                ) : (
                  <div className="bg-white/5 border border-dashed border-white/10 rounded-2xl p-6 flex flex-col items-center justify-center gap-3 text-center">
                    <div className="text-4xl opacity-40">{BULK_ENTITY_META[bulkEntity].emoji}</div>
                    <div>
                      <p className="text-stone-400 font-semibold text-sm">{BULK_ENTITY_META[bulkEntity].label} — Export Only</p>
                      <p className="text-stone-500 text-xs mt-1 leading-relaxed">Import is not available for this data type.<br/>Use the export to download a copy for your records.</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Import result */}
              {bulkResult && (
                <div className={`rounded-2xl border p-5 ${bulkResult.failed === 0 ? "bg-emerald-500/10 border-emerald-500/20" : "bg-amber-500/10 border-amber-500/20"}`}>
                  <h3 className="font-bold text-white mb-3">Import Results — {BULK_ENTITY_META[bulkEntity].label}</h3>
                  <div className="grid grid-cols-4 gap-3 mb-4">
                    {[
                      { label: "Total Rows", value: bulkResult.total, color: "text-white" },
                      { label: "Imported", value: bulkResult.imported, color: "text-emerald-400" },
                      { label: "Updated", value: bulkResult.updated, color: "text-amber-400" },
                      { label: "Failed", value: bulkResult.failed, color: "text-red-400" },
                    ].map((s) => (
                      <div key={s.label} className="text-center">
                        <p className={`font-bold text-2xl ${s.color}`}>{s.value}</p>
                        <p className="text-green-300 text-xs mt-0.5">{s.label}</p>
                      </div>
                    ))}
                  </div>
                  {bulkResult.errors.length > 0 && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 space-y-1.5">
                      <p className="text-red-400 text-xs font-bold mb-2">Errors ({bulkResult.errors.length} rows):</p>
                      {bulkResult.errors.map((err, i) => (
                        <div key={i} className="text-xs text-red-300"><span className="font-semibold">Row {err.row}:</span> {err.error}</div>
                      ))}
                    </div>
                  )}
                  {(bulkResult.imported > 0 || bulkResult.updated > 0) && (
                    <p className="text-emerald-400 text-xs font-semibold mt-3">✓ Saved successfully. Navigate to the relevant admin tab to verify.</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ══════════ VENDORS ══════════ */}
          {tab === "vendors" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h1 className="text-xl font-bold text-white">Vendors</h1>
                <div className="flex items-center gap-2">
                  <button onClick={() => {
                    const csv = ["Name,Company,Contact,Mobile,Email,GST,City,State,Total Purchases,Total Spent"].concat(
                      vendors.map((v) => `"${v.name}","${v.companyName ?? ""}","${v.contactPerson ?? ""}","${v.mobile ?? ""}","${v.email ?? ""}","${v.gstNumber ?? ""}","${v.city ?? ""}","${v.state ?? ""}",${v.purchaseCount},${v.totalSpent}`)
                    ).join("\n");
                    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "vendors.csv"; a.click();
                  }} className="flex items-center gap-1.5 px-3 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-xs font-medium transition-colors">
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                  <button onClick={() => { setVendorForm({ name: "", companyName: "", contactPerson: "", mobile: "", email: "", gstNumber: "", address: "", city: "", state: "", pincode: "", notes: "" }); setEditingVendor(null); setVendorModal("create"); }} className="flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-400 text-gray-900 rounded-lg text-xs font-bold transition-colors">
                    <Plus className="w-3.5 h-3.5" /> Add Vendor
                  </button>
                </div>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input value={vendorSearch} onChange={(e) => setVendorSearch(e.target.value)} placeholder="Search vendors…" className="w-full pl-9 pr-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" />
              </div>
              {vendorsLoading ? (
                <div className="flex items-center justify-center py-20"><RefreshCw className="w-5 h-5 animate-spin text-amber-500" /></div>
              ) : (
                <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b border-gray-700 text-left">{["Vendor", "Contact", "GST", "City/State", "Purchases", "Total Spent", "Actions"].map((h) => <th key={h} className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">{h}</th>)}</tr></thead>
                      <tbody className="divide-y divide-gray-700/50">
                        {vendors.filter((v) => !vendorSearch || v.name.toLowerCase().includes(vendorSearch.toLowerCase()) || (v.companyName ?? "").toLowerCase().includes(vendorSearch.toLowerCase()) || (v.mobile ?? "").includes(vendorSearch)).map((v) => (
                          <tr key={v.id} className="hover:bg-gray-750">
                            <td className="px-4 py-3">
                              <p className="font-medium text-white">{v.name}</p>
                              {v.companyName && <p className="text-xs text-gray-500">{v.companyName}</p>}
                            </td>
                            <td className="px-4 py-3">
                              {v.contactPerson && <p className="text-gray-300 text-xs">{v.contactPerson}</p>}
                              {v.mobile && <p className="text-gray-400 text-xs">{v.mobile}</p>}
                              {v.email && <p className="text-gray-400 text-xs">{v.email}</p>}
                            </td>
                            <td className="px-4 py-3 text-gray-400 text-xs">{v.gstNumber ?? "—"}</td>
                            <td className="px-4 py-3 text-gray-400 text-xs">{[v.city, v.state].filter(Boolean).join(", ") || "—"}</td>
                            <td className="px-4 py-3 text-gray-300 text-xs">{v.purchaseCount}</td>
                            <td className="px-4 py-3 text-amber-400 text-xs font-semibold">₹{v.totalSpent.toLocaleString("en-IN")}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1">
                                <button onClick={async () => { const res = await fetch(`/api/admin/vendors/${v.id}/purchases`, { headers: apiHeaders() }); if (res.ok) { setVendorPurchaseHistory(await res.json()); setVendorHistoryId(v.id); } }} className="p-1.5 text-gray-400 hover:text-sky-400 hover:bg-sky-900/20 rounded-lg transition-colors" title="Purchase History"><ChevronRight className="w-4 h-4" /></button>
                                <button onClick={() => { setVendorForm({ name: v.name, companyName: v.companyName ?? "", contactPerson: v.contactPerson ?? "", mobile: v.mobile ?? "", email: v.email ?? "", gstNumber: v.gstNumber ?? "", address: v.address ?? "", city: v.city ?? "", state: v.state ?? "", pincode: v.pincode ?? "", notes: v.notes ?? "" }); setEditingVendor(v); setVendorModal("edit"); }} className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-amber-900/20 rounded-lg transition-colors"><Pencil className="w-4 h-4" /></button>
                                <button onClick={async () => { if (!confirm("Delete this vendor?")) return; await fetch(`/api/admin/vendors/${v.id}`, { method: "DELETE", headers: apiHeaders() }); fetchVendors(); }} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {vendors.length === 0 && <tr><td colSpan={7} className="px-4 py-12 text-center text-gray-500">No vendors yet. Add your first supplier.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {vendorHistoryId !== null && (
                <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-white">Purchase History — {vendors.find((v) => v.id === vendorHistoryId)?.name}</h3>
                    <button onClick={() => setVendorHistoryId(null)} className="text-gray-500 hover:text-white"><X className="w-4 h-4" /></button>
                  </div>
                  {vendorPurchaseHistory.length === 0 ? <p className="text-gray-500 text-sm">No purchases from this vendor yet.</p> : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead><tr className="border-b border-gray-700">{["Date", "Material", "Invoice", "Qty", "Amount"].map((h) => <th key={h} className="px-3 py-2 text-left text-gray-400 font-semibold">{h}</th>)}</tr></thead>
                        <tbody className="divide-y divide-gray-700/50">
                          {vendorPurchaseHistory.map((p) => (
                            <tr key={p.id}>
                              <td className="px-3 py-2 text-gray-400">{new Date(p.purchaseDate).toLocaleDateString("en-IN")}</td>
                              <td className="px-3 py-2 text-gray-300">{p.materialName ?? "—"} {p.unit ? `(${p.unit})` : ""}</td>
                              <td className="px-3 py-2 text-gray-400">{p.invoiceNumber ?? "—"}</td>
                              <td className="px-3 py-2 text-gray-300">{p.quantityPurchased}</td>
                              <td className="px-3 py-2 text-amber-400 font-semibold">₹{p.finalAmount.toLocaleString("en-IN")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {vendorModal !== "" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={(e) => { if (e.target === e.currentTarget) setVendorModal(""); }}>
                  <div className="bg-gray-900 rounded-2xl border border-gray-700 p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="font-bold text-white text-lg">{vendorModal === "create" ? "Add Vendor" : "Edit Vendor"}</h2>
                      <button onClick={() => setVendorModal("")}><X className="w-5 h-5 text-gray-400" /></button>
                    </div>
                    <form onSubmit={async (e) => { e.preventDefault(); setVendorSaving(true); try { const url = vendorModal === "edit" && editingVendor ? `/api/admin/vendors/${editingVendor.id}` : "/api/admin/vendors"; const method = vendorModal === "edit" ? "PUT" : "POST"; const res = await fetch(url, { method, headers: apiHeaders(), body: JSON.stringify({ ...vendorForm, companyName: vendorForm.companyName || null, contactPerson: vendorForm.contactPerson || null, mobile: vendorForm.mobile || null, email: vendorForm.email || null, gstNumber: vendorForm.gstNumber || null, address: vendorForm.address || null, city: vendorForm.city || null, state: vendorForm.state || null, pincode: vendorForm.pincode || null, notes: vendorForm.notes || null }) }); if (res.ok) { setVendorModal(""); fetchVendors(); toast({ title: vendorModal === "edit" ? "Vendor updated" : "Vendor added" }); } else { const d = await res.json(); toast({ title: "Error", description: d.error, variant: "destructive" }); } } finally { setVendorSaving(false); } }} className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { label: "Vendor Name *", key: "name", required: true },
                          { label: "Company Name", key: "companyName" },
                          { label: "Contact Person", key: "contactPerson" },
                          { label: "Mobile", key: "mobile" },
                          { label: "Email", key: "email" },
                          { label: "GST Number", key: "gstNumber" },
                          { label: "City", key: "city" },
                          { label: "State", key: "state" },
                          { label: "Pincode", key: "pincode" },
                        ].map((f) => (
                          <div key={f.key} className={f.key === "name" ? "col-span-2" : ""}>
                            <label className="block text-xs text-gray-400 mb-1">{f.label}</label>
                            <input required={f.required} value={(vendorForm as Record<string, string>)[f.key]} onChange={(e) => setVendorForm((p) => ({ ...p, [f.key]: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" />
                          </div>
                        ))}
                        <div className="col-span-2">
                          <label className="block text-xs text-gray-400 mb-1">Address</label>
                          <input value={vendorForm.address} onChange={(e) => setVendorForm((p) => ({ ...p, address: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-xs text-gray-400 mb-1">Notes</label>
                          <textarea value={vendorForm.notes} onChange={(e) => setVendorForm((p) => ({ ...p, notes: e.target.value }))} rows={2} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500 resize-none" />
                        </div>
                      </div>
                      <button type="submit" disabled={vendorSaving} className="w-full h-11 bg-amber-500 hover:bg-amber-400 text-gray-900 font-bold rounded-xl text-sm transition-all disabled:opacity-40 flex items-center justify-center gap-2">
                        {vendorSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} {vendorModal === "edit" ? "Save Changes" : "Add Vendor"}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ══════════ RAW MATERIALS ══════════ */}
          {tab === "raw-materials" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h1 className="text-xl font-bold text-white">Raw Materials</h1>
                <div className="flex items-center gap-2">
                  <button onClick={() => {
                    const csv = ["Name,Category,Unit,Stock,Min Stock,Vendor,Cost Price,Status"].concat(
                      rawMaterials.map((m) => `"${m.name}","${m.category ?? ""}","${m.unit}",${m.currentStock},${m.minStockLevel},"${m.vendorName ?? ""}",${m.costPrice},"${m.stockStatus}"`)
                    ).join("\n");
                    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "raw-materials.csv"; a.click();
                  }} className="flex items-center gap-1.5 px-3 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-xs font-medium transition-colors">
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                  <button onClick={() => { setRawMatForm({ name: "", category: "", unit: "kg", currentStock: "0", minStockLevel: "0", vendorId: "", costPrice: "0", notes: "" }); setEditingRawMat(null); setRawMatModal("create"); }} className="flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-400 text-gray-900 rounded-lg text-xs font-bold transition-colors">
                    <Plus className="w-3.5 h-3.5" /> Add Material
                  </button>
                </div>
              </div>

              {/* Stock alerts */}
              {rawMaterials.filter((m) => m.stockStatus !== "ok").length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {rawMaterials.filter((m) => m.stockStatus === "out").length > 0 && (
                    <div className="flex items-center gap-3 bg-red-900/20 border border-red-900/30 rounded-xl p-4">
                      <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
                      <div><p className="text-red-400 font-semibold text-sm">Out of Stock</p><p className="text-gray-400 text-xs">{rawMaterials.filter((m) => m.stockStatus === "out").map((m) => m.name).join(", ")}</p></div>
                    </div>
                  )}
                  {rawMaterials.filter((m) => m.stockStatus === "low").length > 0 && (
                    <div className="flex items-center gap-3 bg-amber-900/20 border border-amber-900/30 rounded-xl p-4">
                      <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
                      <div><p className="text-amber-400 font-semibold text-sm">Low Stock</p><p className="text-gray-400 text-xs">{rawMaterials.filter((m) => m.stockStatus === "low").map((m) => m.name).join(", ")}</p></div>
                    </div>
                  )}
                </div>
              )}

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input value={rawMatSearch} onChange={(e) => setRawMatSearch(e.target.value)} placeholder="Search materials…" className="w-full pl-9 pr-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" />
              </div>

              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-gray-700">{["Material", "Category", "Unit", "Stock", "Min Stock", "Vendor", "Cost/Unit", "Status", "Actions"].map((h) => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-gray-700/50">
                      {rawMaterials.filter((m) => !rawMatSearch || m.name.toLowerCase().includes(rawMatSearch.toLowerCase()) || (m.category ?? "").toLowerCase().includes(rawMatSearch.toLowerCase())).map((m) => (
                        <tr key={m.id} className="hover:bg-gray-750">
                          <td className="px-4 py-3 font-medium text-white">{m.name}</td>
                          <td className="px-4 py-3 text-gray-400 text-xs">{m.category ?? "—"}</td>
                          <td className="px-4 py-3 text-gray-400 text-xs">{m.unit}</td>
                          <td className="px-4 py-3"><span className={`font-semibold ${m.stockStatus === "out" ? "text-red-400" : m.stockStatus === "low" ? "text-amber-400" : "text-green-400"}`}>{m.currentStock}</span></td>
                          <td className="px-4 py-3 text-gray-400 text-xs">{m.minStockLevel}</td>
                          <td className="px-4 py-3 text-gray-400 text-xs">{m.vendorName ?? "—"}</td>
                          <td className="px-4 py-3 text-gray-300 text-xs">₹{m.costPrice}</td>
                          <td className="px-4 py-3">
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${m.stockStatus === "out" ? "bg-red-900/50 text-red-400" : m.stockStatus === "low" ? "bg-amber-900/50 text-amber-400" : "bg-green-900/50 text-green-400"}`}>
                              {m.stockStatus === "out" ? "OUT" : m.stockStatus === "low" ? "LOW" : "OK"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <button onClick={() => { setPurchaseForm((p) => ({ ...p, materialId: String(m.id), vendorId: m.vendorId ? String(m.vendorId) : "" })); setRawMatModal("purchase"); }} className="p-1.5 text-gray-400 hover:text-sky-400 hover:bg-sky-900/20 rounded-lg transition-colors" title="Add Purchase"><Truck className="w-4 h-4" /></button>
                              <button onClick={() => { setRawMatForm({ name: m.name, category: m.category ?? "", unit: m.unit, currentStock: String(m.currentStock), minStockLevel: String(m.minStockLevel), vendorId: m.vendorId ? String(m.vendorId) : "", costPrice: String(m.costPrice), notes: m.notes ?? "" }); setEditingRawMat(m); setRawMatModal("edit"); }} className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-amber-900/20 rounded-lg transition-colors"><Pencil className="w-4 h-4" /></button>
                              <button onClick={async () => { if (!confirm("Delete this material?")) return; await fetch(`/api/admin/raw-materials/${m.id}`, { method: "DELETE", headers: apiHeaders() }); fetchRawMaterials(); }} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {rawMaterials.length === 0 && <tr><td colSpan={9} className="px-4 py-12 text-center text-gray-500">No raw materials yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Purchases table */}
              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-700 flex items-center justify-between">
                  <h3 className="font-semibold text-white">Purchase History</h3>
                  <div className="flex items-center gap-2">
                    <button onClick={() => {
                      const csv = ["Date,Material,Vendor,Invoice,Qty,Unit Price,GST,Total"].concat(
                        purchases.map((p) => `"${new Date(p.purchaseDate).toLocaleDateString("en-IN")}","${p.materialName ?? ""}","${p.vendorName ?? ""}","${p.invoiceNumber ?? ""}",${p.quantityPurchased},${p.unitPrice},${p.gstAmount},${p.finalAmount}`)
                      ).join("\n");
                      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "purchases.csv"; a.click();
                    }} className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-xs transition-colors">
                      <Download className="w-3 h-3" /> CSV
                    </button>
                  </div>
                </div>
                {purchasesLoading ? <div className="flex items-center justify-center py-10"><RefreshCw className="w-4 h-4 animate-spin text-amber-500" /></div> : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b border-gray-700">{["Date", "Material", "Vendor", "Invoice", "Qty", "Unit Price", "GST", "Total", "Actions"].map((h) => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">{h}</th>)}</tr></thead>
                      <tbody className="divide-y divide-gray-700/50">
                        {purchases.map((p) => (
                          <tr key={p.id} className="hover:bg-gray-750">
                            <td className="px-4 py-3 text-gray-400 text-xs">{new Date(p.purchaseDate).toLocaleDateString("en-IN")}</td>
                            <td className="px-4 py-3 text-white text-xs font-medium">{p.materialName ?? "—"} {p.unit ? `(${p.unit})` : ""}</td>
                            <td className="px-4 py-3 text-gray-400 text-xs">{p.vendorName ?? "—"}</td>
                            <td className="px-4 py-3 text-gray-400 text-xs">{p.invoiceNumber ?? "—"}</td>
                            <td className="px-4 py-3 text-gray-300 text-xs">{p.quantityPurchased}</td>
                            <td className="px-4 py-3 text-gray-300 text-xs">₹{p.unitPrice}</td>
                            <td className="px-4 py-3 text-gray-400 text-xs">₹{p.gstAmount}</td>
                            <td className="px-4 py-3 text-amber-400 text-xs font-semibold">₹{p.finalAmount.toLocaleString("en-IN")}</td>
                            <td className="px-4 py-3"><button onClick={async () => { if (!confirm("Delete this purchase? This will reverse the stock.")) return; await fetch(`/api/admin/raw-material-purchases/${p.id}`, { method: "DELETE", headers: apiHeaders() }); fetchPurchases(); fetchRawMaterials(); toast({ title: "Purchase deleted, stock reversed" }); }} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button></td>
                          </tr>
                        ))}
                        {purchases.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-gray-500 text-sm">No purchases recorded yet.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Add Material Modal */}
              {(rawMatModal === "create" || rawMatModal === "edit") && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={(e) => { if (e.target === e.currentTarget) setRawMatModal(""); }}>
                  <div className="bg-gray-900 rounded-2xl border border-gray-700 p-6 w-full max-w-md">
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="font-bold text-white text-lg">{rawMatModal === "create" ? "Add Raw Material" : "Edit Material"}</h2>
                      <button onClick={() => setRawMatModal("")}><X className="w-5 h-5 text-gray-400" /></button>
                    </div>
                    <form onSubmit={async (e) => { e.preventDefault(); setRawMatSaving(true); try { const payload = { name: rawMatForm.name, category: rawMatForm.category || null, unit: rawMatForm.unit, currentStock: parseInt(rawMatForm.currentStock) || 0, minStockLevel: parseInt(rawMatForm.minStockLevel) || 0, vendorId: rawMatForm.vendorId ? parseInt(rawMatForm.vendorId) : null, costPrice: parseInt(rawMatForm.costPrice) || 0, notes: rawMatForm.notes || null }; const url = rawMatModal === "edit" && editingRawMat ? `/api/admin/raw-materials/${editingRawMat.id}` : "/api/admin/raw-materials"; const res = await fetch(url, { method: rawMatModal === "edit" ? "PUT" : "POST", headers: apiHeaders(), body: JSON.stringify(payload) }); if (res.ok) { setRawMatModal(""); fetchRawMaterials(); toast({ title: rawMatModal === "edit" ? "Material updated" : "Material added" }); } } finally { setRawMatSaving(false); } }} className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="col-span-2"><label className="block text-xs text-gray-400 mb-1">Material Name *</label><input required value={rawMatForm.name} onChange={(e) => setRawMatForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Category</label><input value={rawMatForm.category} onChange={(e) => setRawMatForm((p) => ({ ...p, category: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Unit</label><select value={rawMatForm.unit} onChange={(e) => setRawMatForm((p) => ({ ...p, unit: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"><option>kg</option><option>gram</option><option>liter</option><option>ml</option><option>packet</option><option>piece</option><option>box</option></select></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Current Stock</label><input type="number" min="0" value={rawMatForm.currentStock} onChange={(e) => setRawMatForm((p) => ({ ...p, currentStock: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Min Stock Level</label><input type="number" min="0" value={rawMatForm.minStockLevel} onChange={(e) => setRawMatForm((p) => ({ ...p, minStockLevel: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Vendor</label><select value={rawMatForm.vendorId} onChange={(e) => setRawMatForm((p) => ({ ...p, vendorId: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"><option value="">— None —</option>{vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Cost Price (₹/unit)</label><input type="number" min="0" value={rawMatForm.costPrice} onChange={(e) => setRawMatForm((p) => ({ ...p, costPrice: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div className="col-span-2"><label className="block text-xs text-gray-400 mb-1">Notes</label><input value={rawMatForm.notes} onChange={(e) => setRawMatForm((p) => ({ ...p, notes: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                      </div>
                      <button type="submit" disabled={rawMatSaving} className="w-full h-11 bg-amber-500 hover:bg-amber-400 text-gray-900 font-bold rounded-xl text-sm transition-all disabled:opacity-40">{rawMatSaving ? "Saving…" : rawMatModal === "edit" ? "Save Changes" : "Add Material"}</button>
                    </form>
                  </div>
                </div>
              )}

              {/* Add Purchase Modal */}
              {rawMatModal === "purchase" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={(e) => { if (e.target === e.currentTarget) setRawMatModal(""); }}>
                  <div className="bg-gray-900 rounded-2xl border border-gray-700 p-6 w-full max-w-md">
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="font-bold text-white text-lg">Record Purchase</h2>
                      <button onClick={() => setRawMatModal("")}><X className="w-5 h-5 text-gray-400" /></button>
                    </div>
                    <form onSubmit={async (e) => { e.preventDefault(); setPurchaseSaving(true); try { const qty = parseInt(purchaseForm.quantityPurchased) || 0; const unitPrice = parseInt(purchaseForm.unitPrice) || 0; const gst = parseInt(purchaseForm.gstAmount) || 0; const total = qty * unitPrice; const final = total + gst; const payload = { materialId: parseInt(purchaseForm.materialId), vendorId: purchaseForm.vendorId ? parseInt(purchaseForm.vendorId) : null, invoiceNumber: purchaseForm.invoiceNumber || null, purchaseDate: new Date(purchaseForm.purchaseDate).toISOString(), quantityPurchased: qty, unitPrice, totalAmount: total, gstAmount: gst, finalAmount: final, notes: purchaseForm.notes || null }; const res = await fetch("/api/admin/raw-material-purchases", { method: "POST", headers: apiHeaders(), body: JSON.stringify(payload) }); if (res.ok) { setRawMatModal(""); fetchPurchases(); fetchRawMaterials(); toast({ title: "Purchase recorded", description: `Stock updated for ${rawMaterials.find((m) => m.id === parseInt(purchaseForm.materialId))?.name}` }); } } finally { setPurchaseSaving(false); } }} className="space-y-3">
                      <div><label className="block text-xs text-gray-400 mb-1">Material *</label><select required value={purchaseForm.materialId} onChange={(e) => setPurchaseForm((p) => ({ ...p, materialId: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"><option value="">Select…</option>{rawMaterials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}</select></div>
                      <div><label className="block text-xs text-gray-400 mb-1">Vendor</label><select value={purchaseForm.vendorId} onChange={(e) => setPurchaseForm((p) => ({ ...p, vendorId: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"><option value="">— None —</option>{vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></div>
                      <div className="grid grid-cols-2 gap-3">
                        <div><label className="block text-xs text-gray-400 mb-1">Invoice #</label><input value={purchaseForm.invoiceNumber} onChange={(e) => setPurchaseForm((p) => ({ ...p, invoiceNumber: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Purchase Date</label><input type="date" value={purchaseForm.purchaseDate} onChange={(e) => setPurchaseForm((p) => ({ ...p, purchaseDate: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Quantity *</label><input required type="number" min="1" value={purchaseForm.quantityPurchased} onChange={(e) => setPurchaseForm((p) => ({ ...p, quantityPurchased: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Unit Price (₹) *</label><input required type="number" min="0" value={purchaseForm.unitPrice} onChange={(e) => setPurchaseForm((p) => ({ ...p, unitPrice: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">GST Amount (₹)</label><input type="number" min="0" value={purchaseForm.gstAmount} onChange={(e) => setPurchaseForm((p) => ({ ...p, gstAmount: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div className="flex items-end"><div className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm w-full"><span className="text-gray-400 text-xs">Total: </span><span className="text-amber-400 font-bold">₹{((parseInt(purchaseForm.quantityPurchased) || 0) * (parseInt(purchaseForm.unitPrice) || 0) + (parseInt(purchaseForm.gstAmount) || 0)).toLocaleString("en-IN")}</span></div></div>
                      </div>
                      <button type="submit" disabled={purchaseSaving} className="w-full h-11 bg-amber-500 hover:bg-amber-400 text-gray-900 font-bold rounded-xl text-sm transition-all disabled:opacity-40">{purchaseSaving ? "Saving…" : "Record Purchase"}</button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ══════════ BATCHES ══════════ */}
          {tab === "batches" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h1 className="text-xl font-bold text-white">Inventory Batches</h1>
                <div className="flex items-center gap-2">
                  <button onClick={() => {
                    const csv = ["Batch #,Product,Mfg Date,Expiry Date,Quantity,Current Stock,Flavor,Age (Days),Days Until Expiry,Status"].concat(
                      batches.map((b) => `"${b.batchNumber}","${b.productName ?? ""}","${b.manufacturingDate.slice(0,10)}","${b.expiryDate?.slice(0,10) ?? ""}",${b.quantity},${b.currentStock},"${b.flavor ?? ""}",${b.batchAgeDays},${b.daysUntilExpiry ?? ""},"${b.expiryStatus}"`)
                    ).join("\n");
                    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "batches.csv"; a.click();
                  }} className="flex items-center gap-1.5 px-3 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-xs font-medium transition-colors">
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                  <button onClick={async () => { await fetchNextBatchNumber(); setBatchForm({ batchNumber: nextBatchNumber, productId: "", manufacturingDate: new Date().toISOString().slice(0, 10), expiryDate: "", quantity: "", flavor: "", notes: "" }); setEditingBatch(null); setBatchModal("create"); }} className="flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-400 text-gray-900 rounded-lg text-xs font-bold transition-colors">
                    <Plus className="w-3.5 h-3.5" /> New Batch
                  </button>
                </div>
              </div>

              {batches.filter((b) => b.expiryStatus !== "ok").length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {batches.filter((b) => b.expiryStatus === "expired" && b.currentStock > 0).length > 0 && (
                    <div className="flex items-center gap-3 bg-red-900/20 border border-red-900/30 rounded-xl p-4">
                      <Archive className="w-5 h-5 text-red-400 flex-shrink-0" />
                      <div><p className="text-red-400 font-semibold text-sm">Expired Batches with Stock</p><p className="text-gray-400 text-xs">{batches.filter((b) => b.expiryStatus === "expired" && b.currentStock > 0).map((b) => b.batchNumber).join(", ")}</p></div>
                    </div>
                  )}
                  {batches.filter((b) => b.expiryStatus === "expiring_soon").length > 0 && (
                    <div className="flex items-center gap-3 bg-amber-900/20 border border-amber-900/30 rounded-xl p-4">
                      <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0" />
                      <div><p className="text-amber-400 font-semibold text-sm">Expiring Within 30 Days</p><p className="text-gray-400 text-xs">{batches.filter((b) => b.expiryStatus === "expiring_soon").map((b) => `${b.batchNumber} (${b.daysUntilExpiry}d)`).join(", ")}</p></div>
                    </div>
                  )}
                </div>
              )}

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input value={batchSearch} onChange={(e) => setBatchSearch(e.target.value)} placeholder="Search batch number…" className="w-full pl-9 pr-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" />
              </div>

              {batchesLoading ? (
                <div className="flex items-center justify-center py-20"><RefreshCw className="w-5 h-5 animate-spin text-amber-500" /></div>
              ) : (
                <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b border-gray-700">{["Batch #", "Product", "Mfg Date", "Expiry Date", "Qty", "Stock", "Age", "Expiry Status", "Actions"].map((h) => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">{h}</th>)}</tr></thead>
                      <tbody className="divide-y divide-gray-700/50">
                        {batches.filter((b) => !batchSearch || b.batchNumber.toLowerCase().includes(batchSearch.toLowerCase()) || (b.productName ?? "").toLowerCase().includes(batchSearch.toLowerCase())).map((b) => (
                          <tr key={b.id} className={`hover:bg-gray-750 ${b.expiryStatus === "expired" ? "bg-red-950/10" : b.expiryStatus === "expiring_soon" ? "bg-amber-950/10" : ""}`}>
                            <td className="px-4 py-3 font-mono text-amber-400 text-xs font-bold">{b.batchNumber}</td>
                            <td className="px-4 py-3">
                              <p className="text-white text-xs font-medium">{b.productEmoji} {b.productName ?? "—"}</p>
                              {b.flavor && <p className="text-gray-500 text-[10px]">{b.flavor}</p>}
                            </td>
                            <td className="px-4 py-3 text-gray-400 text-xs">{new Date(b.manufacturingDate).toLocaleDateString("en-IN")}</td>
                            <td className="px-4 py-3 text-xs">{b.expiryDate ? <span className={b.expiryStatus === "expired" ? "text-red-400" : b.expiryStatus === "expiring_soon" ? "text-amber-400" : "text-gray-400"}>{new Date(b.expiryDate).toLocaleDateString("en-IN")}</span> : <span className="text-gray-600">—</span>}</td>
                            <td className="px-4 py-3 text-gray-300 text-xs">{b.quantity}</td>
                            <td className="px-4 py-3 text-xs"><span className={`font-semibold ${b.currentStock === 0 ? "text-gray-500" : "text-green-400"}`}>{b.currentStock}</span></td>
                            <td className="px-4 py-3 text-gray-500 text-xs">{b.batchAgeDays}d</td>
                            <td className="px-4 py-3">
                              {b.expiryStatus === "expired" ? (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-red-900/50 text-red-400">EXPIRED</span>
                              ) : b.expiryStatus === "expiring_soon" ? (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-900/50 text-amber-400">{b.daysUntilExpiry}d left</span>
                              ) : b.expiryDate ? (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-green-900/50 text-green-400">OK</span>
                              ) : (
                                <span className="text-[10px] text-gray-600">No expiry</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1">
                                <button onClick={() => { setBatchForm({ batchNumber: b.batchNumber, productId: String(b.productId), manufacturingDate: b.manufacturingDate.slice(0, 10), expiryDate: b.expiryDate?.slice(0, 10) ?? "", quantity: String(b.quantity), flavor: b.flavor ?? "", notes: b.notes ?? "" }); setEditingBatch(b); setBatchModal("edit"); }} className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-amber-900/20 rounded-lg transition-colors"><Pencil className="w-4 h-4" /></button>
                                <button onClick={async () => { if (!confirm(`Delete batch ${b.batchNumber}? This will reduce product stock.`)) return; await fetch(`/api/admin/inventory-batches/${b.id}`, { method: "DELETE", headers: apiHeaders() }); fetchBatches(); toast({ title: "Batch deleted" }); }} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {batches.length === 0 && <tr><td colSpan={9} className="px-4 py-12 text-center text-gray-500">No batches yet. Create your first production batch.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {batchModal !== "" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={(e) => { if (e.target === e.currentTarget) setBatchModal(""); }}>
                  <div className="bg-gray-900 rounded-2xl border border-gray-700 p-6 w-full max-w-lg">
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="font-bold text-white text-lg">{batchModal === "create" ? "Create Batch" : "Edit Batch"}</h2>
                      <button onClick={() => setBatchModal("")}><X className="w-5 h-5 text-gray-400" /></button>
                    </div>
                    <form onSubmit={async (e) => { e.preventDefault(); setBatchSaving(true); try { const payload = { batchNumber: batchForm.batchNumber, productId: parseInt(batchForm.productId), size: batchForm.size, manufacturingDate: batchForm.manufacturingDate, expiryDate: batchForm.expiryDate || null, quantity: parseInt(batchForm.quantity), flavor: batchForm.flavor || null, notes: batchForm.notes || null }; const url = batchModal === "edit" && editingBatch ? `/api/admin/inventory-batches/${editingBatch.id}` : "/api/admin/inventory-batches"; const res = await fetch(url, { method: batchModal === "edit" ? "PUT" : "POST", headers: apiHeaders(), body: JSON.stringify(payload) }); if (res.ok) { setBatchModal(""); fetchBatches(); toast({ title: batchModal === "edit" ? "Batch updated" : "Batch created", description: "Product stock synced automatically." }); } else { const d = await res.json(); toast({ title: "Error", description: d.error, variant: "destructive" }); } } finally { setBatchSaving(false); } }} className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div><label className="block text-xs text-gray-400 mb-1">Batch Number *</label><input required value={batchForm.batchNumber} onChange={(e) => setBatchForm((p) => ({ ...p, batchNumber: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white font-mono focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Product *</label><select required value={batchForm.productId} onChange={(e) => setBatchForm((p) => ({ ...p, productId: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"><option value="">Select…</option>{products.map((p) => <option key={p.id} value={p.id}>{p.emoji} {p.name}</option>)}</select></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Pack Size *</label><select required value={batchForm.size} onChange={(e) => setBatchForm((p) => ({ ...p, size: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"><option value="100g">100g</option><option value="200g">200g</option><option value="500g">500g</option><option value="1000g">1000g</option></select></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Manufacturing Date *</label><input required type="date" value={batchForm.manufacturingDate} onChange={(e) => setBatchForm((p) => ({ ...p, manufacturingDate: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Expiry Date</label><input type="date" value={batchForm.expiryDate} onChange={(e) => setBatchForm((p) => ({ ...p, expiryDate: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Quantity *</label><input required type="number" min="1" value={batchForm.quantity} onChange={(e) => setBatchForm((p) => ({ ...p, quantity: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Flavor/Variant</label><input value={batchForm.flavor} onChange={(e) => setBatchForm((p) => ({ ...p, flavor: e.target.value }))} placeholder="e.g. Mango, Classic…" className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div className="col-span-2"><label className="block text-xs text-gray-400 mb-1">Notes</label><textarea value={batchForm.notes} onChange={(e) => setBatchForm((p) => ({ ...p, notes: e.target.value }))} rows={2} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500 resize-none" /></div>
                      </div>
                      {batchModal === "create" && <p className="text-xs text-gray-500">⚡ Creating this batch will automatically update the product's stock level to the sum of all its batches.</p>}
                      <button type="submit" disabled={batchSaving} className="w-full h-11 bg-amber-500 hover:bg-amber-400 text-gray-900 font-bold rounded-xl text-sm transition-all disabled:opacity-40">{batchSaving ? "Saving…" : batchModal === "edit" ? "Save Changes" : "Create Batch"}</button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "offers" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold text-white flex items-center gap-2"><Sparkles className="w-5 h-5 text-amber-400" />Offers & Combos</h1>
                <button onClick={() => { setOfferForm({ ...defaultOfferForm, startsAt: nowLocalString() }); setOfferProductSelections([{ productId: "", quantity: "1", role: "included" }]); setEditingOffer(null); setOfferModal("create"); }} className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-gray-900 font-semibold rounded-lg text-sm transition-colors">
                  <Plus className="w-4 h-4" /> New Offer
                </button>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Total Offers", value: offerStats.totalOffers, icon: Sparkles, color: "text-amber-400" },
                  { label: "Active Offers", value: offerStats.activeOffers, icon: CheckCircle, color: "text-green-400" },
                  { label: "Featured", value: offerStats.featuredOffers, icon: Star, color: "text-yellow-400" },
                ].map((s) => (
                  <div key={s.label} className="bg-gray-800 rounded-xl border border-gray-700 p-4 flex items-center gap-3">
                    <s.icon className={`w-5 h-5 ${s.color}`} />
                    <div><p className="text-2xl font-bold text-white">{s.value}</p><p className="text-xs text-gray-400">{s.label}</p></div>
                  </div>
                ))}
              </div>

              {/* ── Announcements ─── */}
              <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold text-white flex items-center gap-2"><Megaphone className="w-4 h-4 text-amber-400" />Marquee Announcements</h2>
                  <button onClick={() => { setAnnouncementForm({ message: "", emoji: "🌿", link: "", active: true, sortOrder: "0", startsAt: "", endsAt: "" }); setEditingAnnouncement(null); setAnnouncementModal("create"); }} className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-200 font-medium rounded-lg text-xs transition-colors">
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
                {announcementsLoading ? (
                  <div className="text-center py-6 text-gray-500 text-sm">Loading…</div>
                ) : announcements.length === 0 ? (
                  <div className="text-center py-6 text-gray-500 text-sm">No announcements yet.</div>
                ) : (
                  <div className="space-y-2">
                    {announcements.map((a) => (
                      <div key={a.id} className="flex items-center gap-3 p-3 bg-gray-750 rounded-lg border border-gray-700 hover:border-gray-600 transition-colors">
                        <span className="text-xl">{a.emoji ?? "📢"}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-200 truncate">{a.message}</p>
                          {a.link && <p className="text-xs text-blue-400 truncate">{a.link}</p>}
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${a.active ? "bg-green-900/50 text-green-400" : "bg-gray-700 text-gray-500"}`}>{a.active ? "Active" : "Off"}</span>
                        <div className="flex gap-1">
                          <button onClick={() => { setAnnouncementForm({ message: a.message, emoji: a.emoji ?? "🌿", link: a.link ?? "", active: a.active, sortOrder: String(a.sortOrder), startsAt: a.startsAt?.slice(0, 16) ?? "", endsAt: a.endsAt?.slice(0, 16) ?? "" }); setEditingAnnouncement(a); setAnnouncementModal("edit"); }} className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-amber-900/20 rounded-lg transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                          <button onClick={async () => { if (!confirm("Delete this announcement?")) return; await fetch(`/api/admin/announcements/${a.id}`, { method: "DELETE", headers: apiHeaders() }); fetchAnnouncements(); toast({ title: "Deleted" }); }} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ── Offers List ─── */}
              <div className="bg-gray-800 rounded-xl border border-gray-700">
                <div className="p-4 border-b border-gray-700 flex items-center gap-3">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input value={offerSearch} onChange={(e) => setOfferSearch(e.target.value)} placeholder="Search offers…" className="w-full pl-9 pr-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" />
                  </div>
                </div>
                {offersLoading ? (
                  <div className="text-center py-12 text-gray-500 text-sm">Loading offers…</div>
                ) : offers.filter((o) => o.name.toLowerCase().includes(offerSearch.toLowerCase())).length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <Sparkles className="w-10 h-10 mx-auto mb-3 opacity-20" />
                    <p className="text-sm">No offers yet. Create your first combo, BXGY, or mix & match offer.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-700">
                    {offers.filter((o) => o.name.toLowerCase().includes(offerSearch.toLowerCase())).map((offer) => {
                      const typeLabels: Record<string, { label: string; color: string }> = {
                        combo: { label: "Combo", color: "bg-amber-900/50 text-amber-400" },
                        bxgy: { label: "Buy X Get Y", color: "bg-green-900/50 text-green-400" },
                        mix_match: { label: "Mix & Match", color: "bg-violet-900/50 text-violet-400" },
                        fixed_bundle: { label: "Bundle", color: "bg-rose-900/50 text-rose-400" },
                        category: { label: "Category", color: "bg-sky-900/50 text-sky-400" },
                      };
                      const tl = typeLabels[offer.offerType] ?? { label: offer.offerType, color: "bg-gray-700 text-gray-400" };
                      return (
                        <div key={offer.id} className="p-4 flex items-center gap-4 hover:bg-gray-750 transition-colors">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${tl.color}`}>{tl.label}</span>
                              {offer.featured && <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-yellow-900/50 text-yellow-400">⭐ Featured</span>}
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${offer.live ? "bg-green-900/50 text-green-400" : "bg-gray-700 text-gray-500"}`}>{offer.live ? "Live" : "Inactive"}</span>
                            </div>
                            <p className="text-sm font-semibold text-white truncate">{offer.name}</p>
                            <p className="text-xs text-gray-400 mt-0.5 truncate">{offer.description ?? ""}</p>
                            <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                              {offer.offerPrice && <span>₹{offer.offerPrice.toLocaleString("en-IN")}</span>}
                              {offer.originalPrice && <span className="line-through">₹{offer.originalPrice.toLocaleString("en-IN")}</span>}
                              {offer.discountPercent && <span className="text-green-400">{offer.discountPercent}% OFF</span>}
                              <span>{offer.products.length} product{offer.products.length !== 1 ? "s" : ""}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button onClick={() => { setOfferProductSelections(offer.products.length > 0 ? offer.products.map((p) => ({ productId: String(p.productId), quantity: String(p.quantity), role: p.role })) : [{ productId: "", quantity: "1", role: "included" }]); setEditingOffer(offer); setOfferModal("products"); }} className="p-1.5 text-gray-400 hover:text-blue-400 hover:bg-blue-900/20 rounded-lg transition-colors" title="Manage Products"><Package className="w-4 h-4" /></button>
                            <button onClick={() => { setOfferForm({ name: offer.name, description: offer.description ?? "", offerType: offer.offerType, offerPrice: offer.offerPrice ? String(offer.offerPrice) : "", originalPrice: offer.originalPrice ? String(offer.originalPrice) : "", discountPercent: offer.discountPercent ? String(offer.discountPercent) : "", minQty: offer.minQty ? String(offer.minQty) : "1", bundleSize: offer.bundleSize ? String(offer.bundleSize) : "", buyQty: offer.buyQty ? String(offer.buyQty) : "", getQty: offer.getQty ? String(offer.getQty) : "", announcementText: offer.announcementText ?? "", active: offer.active, featured: offer.featured, sortOrder: String(offer.sortOrder), startsAt: offer.startsAt?.slice(0, 16) ?? "", endsAt: offer.endsAt?.slice(0, 16) ?? "" }); setEditingOffer(offer); setOfferModal("edit"); }} className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-amber-900/20 rounded-lg transition-colors"><Pencil className="w-4 h-4" /></button>
                            <button onClick={async () => { if (!confirm(`Delete "${offer.name}"?`)) return; await fetch(`/api/admin/offers/${offer.id}`, { method: "DELETE", headers: apiHeaders() }); fetchOffers(); toast({ title: "Offer deleted" }); }} className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ── Create/Edit Offer Modal ─── */}
              {(offerModal === "create" || offerModal === "edit") && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={(e) => { if (e.target === e.currentTarget) setOfferModal(""); }}>
                  <div className="bg-gray-900 rounded-2xl border border-gray-700 p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="font-bold text-white text-lg">{offerModal === "create" ? "Create Offer" : "Edit Offer"}</h2>
                      <button onClick={() => setOfferModal("")}><X className="w-5 h-5 text-gray-400" /></button>
                    </div>
                    <form onSubmit={async (e) => {
                      e.preventDefault(); setOfferSaving(true);
                      try {
                        const payload = {
                          name: offerForm.name, description: offerForm.description || null,
                          offerType: offerForm.offerType,
                          offerPrice: offerForm.offerPrice ? parseInt(offerForm.offerPrice) : null,
                          originalPrice: offerForm.originalPrice ? parseInt(offerForm.originalPrice) : null,
                          discountPercent: offerForm.discountPercent ? parseInt(offerForm.discountPercent) : null,
                          minQty: offerForm.minQty ? parseInt(offerForm.minQty) : 1,
                          bundleSize: offerForm.bundleSize ? parseInt(offerForm.bundleSize) : null,
                          buyQty: offerForm.buyQty ? parseInt(offerForm.buyQty) : null,
                          getQty: offerForm.getQty ? parseInt(offerForm.getQty) : null,
                          announcementText: offerForm.announcementText || null,
                          active: offerForm.active, featured: offerForm.featured,
                          sortOrder: parseInt(offerForm.sortOrder) || 0,
                          startsAt: offerForm.startsAt || null, endsAt: offerForm.endsAt || null,
                        };
                        const url = offerModal === "edit" && editingOffer ? `/api/admin/offers/${editingOffer.id}` : "/api/admin/offers";
                        const res = await fetch(url, { method: offerModal === "edit" ? "PUT" : "POST", headers: apiHeaders(), body: JSON.stringify(payload) });
                        if (res.ok) {
                          setOfferModal(""); fetchOffers();
                          toast({ title: offerModal === "edit" ? "Offer updated" : "Offer created" });
                        } else { const d = await res.json(); toast({ title: "Error", description: d.error, variant: "destructive" }); }
                      } finally { setOfferSaving(false); }
                    }} className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="col-span-2"><label className="block text-xs text-gray-400 mb-1">Offer Name *</label><input required value={offerForm.name} onChange={(e) => setOfferForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div className="col-span-2"><label className="block text-xs text-gray-400 mb-1">Description</label><textarea value={offerForm.description} onChange={(e) => setOfferForm((p) => ({ ...p, description: e.target.value }))} rows={2} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500 resize-none" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Offer Type *</label>
                          <select value={offerForm.offerType} onChange={(e) => setOfferForm((p) => ({ ...p, offerType: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500">
                            <option value="combo">🎁 Combo Bundle</option>
                            <option value="bxgy">🎉 Buy X Get Y Free</option>
                            <option value="mix_match">🛒 Mix & Match</option>
                            <option value="fixed_bundle">📦 Fixed Bundle</option>
                            <option value="category">🏷️ Category Offer</option>
                          </select>
                        </div>
                        <div><label className="block text-xs text-gray-400 mb-1">Sort Order</label><input type="number" value={offerForm.sortOrder} onChange={(e) => setOfferForm((p) => ({ ...p, sortOrder: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Offer Price (₹)</label><input type="number" value={offerForm.offerPrice} onChange={(e) => setOfferForm((p) => ({ ...p, offerPrice: e.target.value }))} placeholder="Bundle price" className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Original Price (₹)</label><input type="number" value={offerForm.originalPrice} onChange={(e) => setOfferForm((p) => ({ ...p, originalPrice: e.target.value }))} placeholder="Before discount" className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Discount %</label><input type="number" min="0" max="100" value={offerForm.discountPercent} onChange={(e) => setOfferForm((p) => ({ ...p, discountPercent: e.target.value }))} placeholder="e.g. 25" className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        {offerForm.offerType === "bxgy" && (<>
                          <div><label className="block text-xs text-gray-400 mb-1">Buy Qty</label><input type="number" min="1" value={offerForm.buyQty} onChange={(e) => setOfferForm((p) => ({ ...p, buyQty: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                          <div><label className="block text-xs text-gray-400 mb-1">Get Qty Free</label><input type="number" min="1" value={offerForm.getQty} onChange={(e) => setOfferForm((p) => ({ ...p, getQty: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        </>)}
                        {(offerForm.offerType === "mix_match") && (
                          <div><label className="block text-xs text-gray-400 mb-1">Min Qty to Qualify</label><input type="number" min="1" value={offerForm.minQty} onChange={(e) => setOfferForm((p) => ({ ...p, minQty: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        )}
                        <div>
                          <label className="block text-xs text-gray-400 mb-1">Starts At <span className="text-amber-500/70">(leave blank = live immediately)</span></label>
                          <input type="datetime-local" value={offerForm.startsAt} onChange={(e) => setOfferForm((p) => ({ ...p, startsAt: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" />
                          <p className="text-[10px] text-gray-500 mt-1">Defaults to now — clear it to publish immediately.</p>
                        </div>
                        <div>
                          <label className="block text-xs text-gray-400 mb-1">Ends At <span className="text-gray-500">(optional)</span></label>
                          <input type="datetime-local" value={offerForm.endsAt} onChange={(e) => setOfferForm((p) => ({ ...p, endsAt: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" />
                          <p className="text-[10px] text-gray-500 mt-1">Leave blank for no expiry.</p>
                        </div>
                        <div className="col-span-2"><label className="block text-xs text-gray-400 mb-1">Announcement Text (shown in marquee bar)</label><input value={offerForm.announcementText} onChange={(e) => setOfferForm((p) => ({ ...p, announcementText: e.target.value }))} placeholder="e.g. 🎉 Buy 2 Get 1 FREE on all spices!" className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div className="flex items-center gap-6">
                          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={offerForm.active} onChange={(e) => setOfferForm((p) => ({ ...p, active: e.target.checked }))} className="w-4 h-4 rounded accent-amber-500" /><span className="text-sm text-gray-300">Active</span></label>
                          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={offerForm.featured} onChange={(e) => setOfferForm((p) => ({ ...p, featured: e.target.checked }))} className="w-4 h-4 rounded accent-amber-500" /><span className="text-sm text-gray-300">Featured (show on homepage)</span></label>
                        </div>
                      </div>
                      <button type="submit" disabled={offerSaving} className="w-full h-11 bg-amber-500 hover:bg-amber-400 text-gray-900 font-bold rounded-xl text-sm transition-all disabled:opacity-40">{offerSaving ? "Saving…" : offerModal === "edit" ? "Save Changes" : "Create Offer"}</button>
                    </form>
                  </div>
                </div>
              )}

              {/* ── Offer Products Modal ─── */}
              {offerModal === "products" && editingOffer && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={(e) => { if (e.target === e.currentTarget) setOfferModal(""); }}>
                  <div className="bg-gray-900 rounded-2xl border border-gray-700 p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="font-bold text-white text-lg">Manage Products — {editingOffer.name}</h2>
                      <button onClick={() => setOfferModal("")}><X className="w-5 h-5 text-gray-400" /></button>
                    </div>
                    <p className="text-xs text-gray-500 mb-4">
                      {editingOffer.offerType === "bxgy" ? "Set roles: 'buy' for required products, 'free' for the free item." : "Set role to 'included' for products in this offer."}
                    </p>
                    <div className="space-y-3">
                      {offerProductSelections.map((sel, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <select value={sel.productId} onChange={(e) => setOfferProductSelections((p) => { const n = [...p]; n[idx] = { ...n[idx], productId: e.target.value }; return n; })} className="flex-1 px-2 py-1.5 bg-gray-800 border border-gray-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500">
                            <option value="">Select product…</option>
                            {products.map((p) => <option key={p.id} value={p.id}>{p.emoji} {p.name}</option>)}
                          </select>
                          <input type="number" min="1" value={sel.quantity} onChange={(e) => setOfferProductSelections((p) => { const n = [...p]; n[idx] = { ...n[idx], quantity: e.target.value }; return n; })} className="w-14 px-2 py-1.5 bg-gray-800 border border-gray-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500" placeholder="Qty" />
                          <select value={sel.role} onChange={(e) => setOfferProductSelections((p) => { const n = [...p]; n[idx] = { ...n[idx], role: e.target.value }; return n; })} className="w-28 px-2 py-1.5 bg-gray-800 border border-gray-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500">
                            <option value="included">Included</option>
                            <option value="buy">Buy</option>
                            <option value="free">Free</option>
                          </select>
                          <button onClick={() => setOfferProductSelections((p) => p.filter((_, i) => i !== idx))} className="p-1.5 text-gray-400 hover:text-red-400 rounded-lg transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      ))}
                    </div>
                    <button onClick={() => setOfferProductSelections((p) => [...p, { productId: "", quantity: "1", role: "included" }])} className="mt-3 flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 font-medium transition-colors">
                      <Plus className="w-3.5 h-3.5" /> Add Product
                    </button>
                    <button onClick={async () => {
                      setOfferSaving(true);
                      try {
                        const validSelections = offerProductSelections.filter((s) => s.productId);
                        const res = await fetch(`/api/admin/offers/${editingOffer.id}/products`, {
                          method: "PUT", headers: apiHeaders(),
                          body: JSON.stringify(validSelections.map((s, i) => ({ productId: parseInt(s.productId), quantity: parseInt(s.quantity) || 1, role: s.role, sortOrder: i }))),
                        });
                        if (res.ok) { setOfferModal(""); fetchOffers(); toast({ title: "Products updated" }); }
                        else { const d = await res.json(); toast({ title: "Error", description: d.error, variant: "destructive" }); }
                      } finally { setOfferSaving(false); }
                    }} disabled={offerSaving} className="mt-5 w-full h-10 bg-amber-500 hover:bg-amber-400 text-gray-900 font-bold rounded-xl text-sm transition-all disabled:opacity-40">
                      {offerSaving ? "Saving…" : "Save Products"}
                    </button>
                  </div>
                </div>
              )}

              {/* ── Announcement Modal ─── */}
              {(announcementModal === "create" || announcementModal === "edit") && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={(e) => { if (e.target === e.currentTarget) setAnnouncementModal(""); }}>
                  <div className="bg-gray-900 rounded-2xl border border-gray-700 p-6 w-full max-w-md">
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="font-bold text-white text-lg">{announcementModal === "create" ? "Add Announcement" : "Edit Announcement"}</h2>
                      <button onClick={() => setAnnouncementModal("")}><X className="w-5 h-5 text-gray-400" /></button>
                    </div>
                    <form onSubmit={async (e) => {
                      e.preventDefault(); setAnnouncementSaving(true);
                      try {
                        const payload = { message: announcementForm.message, emoji: announcementForm.emoji || null, link: announcementForm.link || null, active: announcementForm.active, sortOrder: parseInt(announcementForm.sortOrder) || 0, startsAt: announcementForm.startsAt || null, endsAt: announcementForm.endsAt || null };
                        const url = announcementModal === "edit" && editingAnnouncement ? `/api/admin/announcements/${editingAnnouncement.id}` : "/api/admin/announcements";
                        const res = await fetch(url, { method: announcementModal === "edit" ? "PUT" : "POST", headers: apiHeaders(), body: JSON.stringify(payload) });
                        if (res.ok) { setAnnouncementModal(""); fetchAnnouncements(); toast({ title: announcementModal === "edit" ? "Updated" : "Announcement added" }); }
                        else { const d = await res.json(); toast({ title: "Error", description: d.error, variant: "destructive" }); }
                      } finally { setAnnouncementSaving(false); }
                    }} className="space-y-3">
                      <div><label className="block text-xs text-gray-400 mb-1">Emoji</label><input value={announcementForm.emoji} onChange={(e) => setAnnouncementForm((p) => ({ ...p, emoji: e.target.value }))} placeholder="🌿" className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                      <div><label className="block text-xs text-gray-400 mb-1">Message *</label><input required value={announcementForm.message} onChange={(e) => setAnnouncementForm((p) => ({ ...p, message: e.target.value }))} placeholder="e.g. Free delivery on all orders above ₹499" className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                      <div><label className="block text-xs text-gray-400 mb-1">Link (optional)</label><input value={announcementForm.link} onChange={(e) => setAnnouncementForm((p) => ({ ...p, link: e.target.value }))} placeholder="/products" className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                      <div className="grid grid-cols-2 gap-3">
                        <div><label className="block text-xs text-gray-400 mb-1">Starts At</label><input type="datetime-local" value={announcementForm.startsAt} onChange={(e) => setAnnouncementForm((p) => ({ ...p, startsAt: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                        <div><label className="block text-xs text-gray-400 mb-1">Ends At</label><input type="datetime-local" value={announcementForm.endsAt} onChange={(e) => setAnnouncementForm((p) => ({ ...p, endsAt: e.target.value }))} className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500" /></div>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={announcementForm.active} onChange={(e) => setAnnouncementForm((p) => ({ ...p, active: e.target.checked }))} className="w-4 h-4 rounded accent-amber-500" /><span className="text-sm text-gray-300">Active</span></label>
                      <button type="submit" disabled={announcementSaving} className="w-full h-11 bg-amber-500 hover:bg-amber-400 text-gray-900 font-bold rounded-xl text-sm transition-all disabled:opacity-40">{announcementSaving ? "Saving…" : announcementModal === "edit" ? "Save Changes" : "Add Announcement"}</button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "settings" && (
            <div className="space-y-6 max-w-2xl">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold text-white">Settings</h1>
                {!settingsLoaded && <span className="text-xs text-gray-500 flex items-center gap-1.5"><RefreshCw className="w-3 h-3 animate-spin" /> Loading…</span>}
              </div>

              {/* ── Store Information ── */}
              <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                <h3 className="font-semibold text-white mb-4 flex items-center gap-2"><ShoppingBag className="w-4 h-4 text-amber-400" /> Store Information</h3>
                <div className="space-y-3">
                  {([
                    { label: "Store Name", key: "store_name" as SettingsKey, type: "text", placeholder: "Farm By Gaavwala" },
                    { label: "Store Email", key: "store_email" as SettingsKey, type: "email", placeholder: "hello@example.com" },
                    { label: "WhatsApp Number", key: "whatsapp_number" as SettingsKey, type: "text", placeholder: "+91 98765 43210" },
                    { label: "Store Address", key: "store_address" as SettingsKey, type: "text", placeholder: "Street, City, State" },
                  ] as const).map(({ label, key, type, placeholder }) => (
                    <div key={key}>
                      <label className="block text-xs text-gray-400 mb-1">{label}</label>
                      <input
                        type={type} value={storeSettings[key]}
                        onChange={(e) => setStoreSettings((p) => ({ ...p, [key]: e.target.value }))}
                        placeholder={placeholder}
                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500 transition-colors"
                      />
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => saveSettings("Store Information", ["store_name", "store_email", "whatsapp_number", "store_address"])}
                  disabled={settingsSaving === "Store Information"}
                  className="mt-4 flex items-center gap-2 px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-gray-900 font-semibold rounded-lg text-sm transition-colors"
                >
                  {settingsSaving === "Store Information" ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving…</> : <><Check className="w-3.5 h-3.5" /> Save Store Info</>}
                </button>
              </div>

              {/* ── Contact Information ── */}
              <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                <h3 className="font-semibold text-white mb-1 flex items-center gap-2"><Phone className="w-4 h-4 text-amber-400" /> Contact Information</h3>
                <p className="text-xs text-gray-500 mb-4">Shown in the Footer, Contact page, and Get In Touch section across the website.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {([
                    { label: "Phone Number", key: "phone_number" as SettingsKey, type: "tel", placeholder: "+91 98765 43210", full: false },
                    { label: "WhatsApp Number", key: "whatsapp_number" as SettingsKey, type: "tel", placeholder: "+91 98765 43210", full: false },
                    { label: "Primary Email", key: "store_email" as SettingsKey, type: "email", placeholder: "hello@example.com", full: false },
                    { label: "Support Email", key: "support_email" as SettingsKey, type: "email", placeholder: "support@example.com", full: false },
                    { label: "Full Address", key: "store_address" as SettingsKey, type: "text", placeholder: "Street, Area", full: true },
                    { label: "City", key: "city" as SettingsKey, type: "text", placeholder: "Mumbai", full: false },
                    { label: "State", key: "state" as SettingsKey, type: "text", placeholder: "Maharashtra", full: false },
                    { label: "Pincode", key: "pincode" as SettingsKey, type: "text", placeholder: "400001", full: false },
                    { label: "Google Maps Link", key: "google_maps_url" as SettingsKey, type: "url", placeholder: "https://maps.google.com/...", full: true },
                  ] as const).map(({ label, key, type, placeholder, full }) => (
                    <div key={key} className={full ? "sm:col-span-2" : ""}>
                      <label className="block text-xs text-gray-400 mb-1">{label}</label>
                      <input
                        type={type} value={storeSettings[key]}
                        onChange={(e) => setStoreSettings((p) => ({ ...p, [key]: e.target.value }))}
                        placeholder={placeholder}
                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500 transition-colors"
                      />
                    </div>
                  ))}
                </div>
                {/* Visibility Toggles */}
                <div className="mt-4 pt-4 border-t border-gray-700">
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider mb-3">Show / Hide on Website</p>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { label: "Phone Number", key: "show_phone" as SettingsKey },
                      { label: "WhatsApp", key: "show_whatsapp" as SettingsKey },
                      { label: "Email", key: "show_email" as SettingsKey },
                      { label: "Address", key: "show_address" as SettingsKey },
                    ] as const).map(({ label, key }) => (
                      <div key={key} className="flex items-center justify-between p-2.5 bg-gray-700/50 rounded-lg">
                        <span className="text-sm text-gray-300">{label}</span>
                        <button
                          onClick={() => setStoreSettings((p) => ({ ...p, [key]: p[key] === "true" ? "false" : "true" }))}
                          className={`w-10 h-5 rounded-full transition-colors relative flex-shrink-0 ${storeSettings[key] === "true" ? "bg-amber-500" : "bg-gray-600"}`}
                        >
                          <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${storeSettings[key] === "true" ? "translate-x-5" : "translate-x-0.5"}`} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => saveSettings("Contact Information", ["phone_number", "whatsapp_number", "store_email", "support_email", "store_address", "city", "state", "pincode", "google_maps_url", "show_phone", "show_whatsapp", "show_email", "show_address"])}
                  disabled={settingsSaving === "Contact Information"}
                  className="mt-4 flex items-center gap-2 px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-gray-900 font-semibold rounded-lg text-sm transition-colors"
                >
                  {settingsSaving === "Contact Information" ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving…</> : <><Check className="w-3.5 h-3.5" /> Save Contact Info</>}
                </button>
              </div>

              {/* ── Social Media Links ── */}
              <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                <h3 className="font-semibold text-white mb-1 flex items-center gap-2"><Globe className="w-4 h-4 text-amber-400" /> Social Media Links</h3>
                <p className="text-xs text-gray-500 mb-4">These URLs appear in the website footer. Leave blank to hide a platform.</p>
                <div className="space-y-3">
                  {([
                    { label: "Facebook URL", key: "facebook_url" as SettingsKey, placeholder: "https://facebook.com/yourpage" },
                    { label: "Instagram URL", key: "instagram_url" as SettingsKey, placeholder: "https://instagram.com/yourhandle" },
                    { label: "YouTube URL", key: "youtube_url" as SettingsKey, placeholder: "https://youtube.com/@yourchannel" },
                    { label: "X (Twitter) URL", key: "twitter_url" as SettingsKey, placeholder: "https://x.com/yourhandle" },
                    { label: "LinkedIn URL", key: "linkedin_url" as SettingsKey, placeholder: "https://linkedin.com/company/yourcompany" },
                    { label: "WhatsApp Chat Link", key: "whatsapp_chat_url" as SettingsKey, placeholder: "https://wa.me/919876543210" },
                  ] as const).map(({ label, key, placeholder }) => (
                    <div key={key}>
                      <label className="block text-xs text-gray-400 mb-1">{label}</label>
                      <input
                        type="url" value={storeSettings[key]}
                        onChange={(e) => setStoreSettings((p) => ({ ...p, [key]: e.target.value }))}
                        placeholder={placeholder}
                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500 transition-colors"
                      />
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => saveSettings("Social Media", ["facebook_url", "instagram_url", "youtube_url", "twitter_url", "linkedin_url", "whatsapp_chat_url"])}
                  disabled={settingsSaving === "Social Media"}
                  className="mt-4 flex items-center gap-2 px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-gray-900 font-semibold rounded-lg text-sm transition-colors"
                >
                  {settingsSaving === "Social Media" ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving…</> : <><Check className="w-3.5 h-3.5" /> Save Social Links</>}
                </button>
              </div>

              {/* ── Delivery Settings ── */}
              <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                <h3 className="font-semibold text-white mb-1 flex items-center gap-2"><Truck className="w-4 h-4 text-amber-400" /> Delivery Settings</h3>
                <p className="text-xs text-gray-500 mb-4">These values are used at checkout to calculate delivery charges in real time.</p>
                <div className="space-y-3">
                  {([
                    { label: "Free Delivery Above (₹)", key: "free_delivery_above" as SettingsKey, help: "Set 0 to always charge. Orders at or above this amount get free delivery." },
                    { label: "Standard Delivery Charge (₹)", key: "standard_delivery_charge" as SettingsKey, help: "Charged when order total is below the free delivery threshold." },
                    { label: "Express Delivery Charge (₹)", key: "express_delivery_charge" as SettingsKey, help: "For express / same-day delivery option." },
                  ] as const).map(({ label, key, help }) => (
                    <div key={key}>
                      <label className="block text-xs text-gray-400 mb-1">{label}</label>
                      <input
                        type="number" min={0} value={storeSettings[key]}
                        onChange={(e) => setStoreSettings((p) => ({ ...p, [key]: e.target.value }))}
                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500 transition-colors"
                      />
                      <p className="text-[11px] text-gray-600 mt-1">{help}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 p-3 bg-gray-700/50 rounded-lg text-xs text-gray-400">
                  <span className="font-semibold text-gray-300">Preview:</span>{" "}
                  {parseFloat(storeSettings.free_delivery_above) > 0
                    ? `Free delivery on orders ₹${storeSettings.free_delivery_above}+, else ₹${storeSettings.standard_delivery_charge} charge`
                    : `Standard delivery: ₹${storeSettings.standard_delivery_charge} on all orders`}
                </div>
                <button
                  onClick={() => saveSettings("Delivery Settings", ["free_delivery_above", "standard_delivery_charge", "express_delivery_charge"])}
                  disabled={settingsSaving === "Delivery Settings"}
                  className="mt-4 flex items-center gap-2 px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-gray-900 font-semibold rounded-lg text-sm transition-colors"
                >
                  {settingsSaving === "Delivery Settings" ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving…</> : <><Check className="w-3.5 h-3.5" /> Save Delivery Settings</>}
                </button>
              </div>

              {/* ── Payment Settings ── */}
              <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                <h3 className="font-semibold text-white mb-1 flex items-center gap-2"><CreditCard className="w-4 h-4 text-amber-400" /> Payment Settings</h3>
                <p className="text-xs text-gray-500 mb-4">Control which payment methods appear at checkout.</p>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-gray-700/50 rounded-lg">
                    <div>
                      <p className="text-sm font-medium text-white">Cash on Delivery (COD)</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">Allow customers to pay cash when order is delivered</p>
                    </div>
                    <button
                      onClick={() => setStoreSettings((p) => ({ ...p, cod_enabled: p.cod_enabled === "true" ? "false" : "true" }))}
                      className={`w-12 h-6 rounded-full transition-colors relative ${storeSettings.cod_enabled === "true" ? "bg-amber-500" : "bg-gray-600"}`}
                    >
                      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${storeSettings.cod_enabled === "true" ? "translate-x-6" : "translate-x-0.5"}`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-gray-700/50 rounded-lg">
                    <div>
                      <p className="text-sm font-medium text-white">Online Payment (Razorpay)</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">UPI, cards, net banking via Razorpay</p>
                    </div>
                    <button
                      onClick={() => setStoreSettings((p) => ({ ...p, razorpay_enabled: p.razorpay_enabled === "true" ? "false" : "true" }))}
                      className={`w-12 h-6 rounded-full transition-colors relative ${storeSettings.razorpay_enabled === "true" ? "bg-amber-500" : "bg-gray-600"}`}
                    >
                      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${storeSettings.razorpay_enabled === "true" ? "translate-x-6" : "translate-x-0.5"}`} />
                    </button>
                  </div>
                </div>
                <button
                  onClick={() => saveSettings("Payment Settings", ["cod_enabled", "razorpay_enabled"])}
                  disabled={settingsSaving === "Payment Settings"}
                  className="mt-4 flex items-center gap-2 px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-gray-900 font-semibold rounded-lg text-sm transition-colors"
                >
                  {settingsSaving === "Payment Settings" ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving…</> : <><Check className="w-3.5 h-3.5" /> Save Payment Settings</>}
                </button>
              </div>

              {/* ── Order Notification Sound ── */}
              <div className="bg-gray-800 rounded-xl border border-gray-700 p-5">
                <h3 className="font-semibold text-white mb-1 flex items-center gap-2">{audioEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-gray-500" />} Order Notification Sound</h3>
                <p className="text-xs text-gray-500 mb-4">A chime plays when a new customer order is detected. Only you (admin) hear this.</p>
                <div className="flex items-center justify-between p-3 bg-gray-700/50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-white">{audioEnabled ? "Sound Enabled" : "Sound Muted"}</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">Plays a 4-note chime like Zomato/Swiggy when a new order arrives</p>
                  </div>
                  <button
                    onClick={toggleSound}
                    className={`w-12 h-6 rounded-full transition-colors relative ${audioEnabled ? "bg-amber-500" : "bg-gray-600"}`}
                  >
                    <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${audioEnabled ? "translate-x-6" : "translate-x-0.5"}`} />
                  </button>
                </div>
                <button
                  onClick={() => { playOrderSound(); toast({ title: "Test chime played!", description: "This is what the new-order notification sounds like." }); }}
                  className="mt-3 flex items-center gap-2 px-4 py-2 border border-gray-600 hover:border-amber-500/60 text-gray-300 hover:text-white rounded-lg text-sm transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Test Sound
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
