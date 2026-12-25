import "server-only";
import type { Address, NotificationPreferences } from "@/types";
import { createClient } from "@/utils/supabase/server";
import { must } from "./db";

export async function myAddresses(userId: string): Promise<Address[]> {
  const rows = must(await (await createClient()).from("user_addresses").select("id, label, full_name, phone, line1, line2, city, state, pincode, is_default").eq("user_id", userId).order("created_at"), "addresses");
  return rows.map((a) => ({ id: a.id, label: a.label, fullName: a.full_name, phone: a.phone, line1: a.line1, line2: a.line2, city: a.city, state: a.state, pincode: a.pincode, isDefault: a.is_default }));
}

export async function myPreferences(userId: string): Promise<NotificationPreferences> {
  const { data, error } = await (await createClient()).from("user_preferences").select("order_updates, new_drops, restock_alerts").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`preferences: ${error.message}`);
  return { orderUpdates: data?.order_updates ?? true, newDrops: data?.new_drops ?? false, restockAlerts: data?.restock_alerts ?? false };
}
