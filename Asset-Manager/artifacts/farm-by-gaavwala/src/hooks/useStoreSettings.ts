import { useState, useEffect } from "react";

export const SETTING_DEFAULTS: Record<string, string> = {
  store_name: "Farm By Gaavwala",
  store_email: "hello@farmgaavwala.com",
  whatsapp_number: "+91 98765 43210",
  store_address: "123 Farm Road, Rural India",
  free_delivery_above: "999",
  standard_delivery_charge: "49",
  express_delivery_charge: "99",
  cod_enabled: "true",
  razorpay_enabled: "true",
  phone_number: "",
  support_email: "",
  city: "",
  state: "",
  pincode: "",
  google_maps_url: "",
  facebook_url: "",
  instagram_url: "",
  youtube_url: "",
  twitter_url: "",
  linkedin_url: "",
  whatsapp_chat_url: "",
  show_phone: "true",
  show_whatsapp: "true",
  show_email: "true",
  show_address: "true",
};

export type StoreSettings = typeof SETTING_DEFAULTS;

let _cached: StoreSettings | null = null;
let _promise: Promise<StoreSettings> | null = null;

async function fetchSettings(): Promise<StoreSettings> {
  if (_cached) return _cached;
  if (_promise) return _promise;
  _promise = fetch("/api/settings")
    .then((r) => r.ok ? r.json() : {})
    .then((raw: Record<string, string>) => {
      _cached = { ...SETTING_DEFAULTS, ...raw };
      return _cached!;
    })
    .catch(() => {
      _cached = { ...SETTING_DEFAULTS };
      return _cached!;
    });
  return _promise;
}

export function invalidateSettingsCache() {
  _cached = null;
  _promise = null;
}

export function useStoreSettings() {
  const [settings, setSettings] = useState<StoreSettings>({ ...SETTING_DEFAULTS });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSettings().then((s) => { setSettings(s); setLoading(false); });
  }, []);

  return { settings, loading };
}

export function getDeliveryCharge(subtotal: number, settings: StoreSettings): number {
  const threshold = parseFloat(settings.free_delivery_above) || 0;
  const charge = parseFloat(settings.standard_delivery_charge) || 0;
  if (threshold > 0 && subtotal >= threshold) return 0;
  return charge;
}
