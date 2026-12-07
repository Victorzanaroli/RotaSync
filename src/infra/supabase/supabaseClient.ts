import { AppState } from "react-native";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { LargeSecureStore } from "./LargeSecureStore";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_KEY?.trim() ?? "";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl.startsWith("https://") &&
      supabaseAnonKey.length > 20 &&
      !supabaseUrl.includes("seu-projeto")
  );
}

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!clientInstance) {
    clientInstance = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: new LargeSecureStore(),
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false, // Obrigatório false no React Native (agent-mobile.md 5.3)
      },
    });

    AppState.addEventListener("change", (state) => {
      if (state === "active") {
        clientInstance?.auth.startAutoRefresh();
      } else {
        clientInstance?.auth.stopAutoRefresh();
      }
    });
  }
  return clientInstance;
}
