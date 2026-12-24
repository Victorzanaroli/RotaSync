import { ThemeMode } from "../../domain/entities/UserAccount";

export interface AppThemeColors {
  mode: ThemeMode;
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  // Identidade RotaSync (SaaS Logístico Profissional — Moldável / White-Label)
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  accentSoft: string;
  // Status Semânticos de Alto Contraste (Moto / Sol / Chuva / Painel ADM)
  paidBg: string;
  paidBorder: string;
  paidText: string;
  chargeBg: string;
  chargeBorder: string;
  chargeText: string;
  warningBg: string;
  warningBorder: string;
  warningText: string;
  // GPS Apps
  googleMapsBg: string;
  googleMapsText: string;
  wazeBg: string;
  wazeText: string;
  // Ações destrutivas e mapas
  danger: string;
  dangerSoft: string;
  mapTileUrl: string;
  mapAttribution: string;
  statusBarStyle: "light" | "dark";
}

export const DARK_THEME_COLORS: AppThemeColors = {
  mode: "dark",
  background: "#090D16",
  surface: "#111827",
  surfaceElevated: "#1A2438",
  border: "#23304A",
  borderStrong: "#334568",
  textPrimary: "#F8FAFC",
  textSecondary: "#CBD5E1",
  textMuted: "#8494AD",
  primary: "#10B981",
  primaryPressed: "#059669",
  primarySoft: "rgba(16, 185, 129, 0.16)",
  onPrimary: "#042016",
  accent: "#38BDF8",
  accentSoft: "rgba(56, 189, 248, 0.16)",
  paidBg: "#052E1B",
  paidBorder: "#22C55E",
  paidText: "#4ADE80",
  chargeBg: "#451A03",
  chargeBorder: "#F59E0B",
  chargeText: "#FCD34D",
  warningBg: "#3B1C06",
  warningBorder: "#F59E0B",
  warningText: "#FDE68A",
  googleMapsBg: "#2563EB",
  googleMapsText: "#FFFFFF",
  wazeBg: "#06B6D4",
  wazeText: "#042F2E",
  danger: "#EF4444",
  dangerSoft: "rgba(239, 68, 68, 0.16)",
  // CartoDB Dark Matter (100% gratuito)
  mapTileUrl: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
  mapAttribution: "© OpenStreetMap • © CARTO",
  statusBarStyle: "light",
};

export const LIGHT_THEME_COLORS: AppThemeColors = {
  mode: "light",
  background: "#F4F7FB",
  surface: "#FFFFFF",
  surfaceElevated: "#EDF2F7",
  border: "#D8E1EE",
  borderStrong: "#B6C5DA",
  textPrimary: "#0F172A",
  textSecondary: "#334155",
  textMuted: "#64748B",
  primary: "#059669",
  primaryPressed: "#047857",
  primarySoft: "#D1FAE5",
  onPrimary: "#FFFFFF",
  accent: "#0284C7",
  accentSoft: "#E0F2FE",
  paidBg: "#DCFCE7",
  paidBorder: "#16A34A",
  paidText: "#14532D",
  chargeBg: "#FEF3C7",
  chargeBorder: "#D97706",
  chargeText: "#78350F",
  warningBg: "#FEF3C7",
  warningBorder: "#D97706",
  warningText: "#92400E",
  googleMapsBg: "#1D4ED8",
  googleMapsText: "#FFFFFF",
  wazeBg: "#0891B2",
  wazeText: "#FFFFFF",
  danger: "#DC2626",
  dangerSoft: "#FEE2E2",
  // CartoDB Positron (100% gratuito e legível sob sol forte)
  mapTileUrl: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
  mapAttribution: "© OpenStreetMap • © CARTO",
  statusBarStyle: "dark",
};

export function getThemeColors(mode: ThemeMode): AppThemeColors {
  return mode === "light" ? LIGHT_THEME_COLORS : DARK_THEME_COLORS;
}
