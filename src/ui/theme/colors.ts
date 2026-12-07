import { ThemeMode } from "../../domain/entities/Courier";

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
  // Identidade Divino Sabor (Auréola e contorno dourado/âmbar da logo)
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  // Status Semânticos de Alto Contraste (Moto / Sol / Chuva)
  paidBg: string;
  paidBorder: string;
  paidText: string;
  chargeBg: string;
  chargeBorder: string;
  chargeText: string;
  // GPS Apps
  googleMapsBg: string;
  googleMapsText: string;
  wazeBg: string;
  wazeText: string;
  // Outros
  danger: string;
  dangerSoft: string;
  mapTileUrl: string;
  mapAttribution: string;
  statusBarStyle: "light" | "dark";
}

export const DARK_THEME_COLORS: AppThemeColors = {
  mode: "dark",
  background: "#0B0B0F",
  surface: "#15151C",
  surfaceElevated: "#1F1F29",
  border: "#2B2B38",
  borderStrong: "#3E3E52",
  textPrimary: "#FAFAFC",
  textSecondary: "#C4C4D4",
  textMuted: "#85859B",
  primary: "#F59E0B",
  primaryPressed: "#D97706",
  primarySoft: "rgba(245, 158, 11, 0.16)",
  onPrimary: "#09090B",
  paidBg: "#06371B",
  paidBorder: "#22C55E",
  paidText: "#4ADE80",
  chargeBg: "#470D0D",
  chargeBorder: "#EF4444",
  chargeText: "#FCA5A5",
  googleMapsBg: "#2563EB",
  googleMapsText: "#FFFFFF",
  wazeBg: "#06B6D4",
  wazeText: "#042F2E",
  danger: "#EF4444",
  dangerSoft: "rgba(239, 68, 68, 0.16)",
  // CartoDB Dark Matter (100% gratuito, SPEC 2)
  mapTileUrl: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
  mapAttribution: "© OpenStreetMap • © CARTO",
  statusBarStyle: "light",
};

export const LIGHT_THEME_COLORS: AppThemeColors = {
  mode: "light",
  background: "#F4F6F9",
  surface: "#FFFFFF",
  surfaceElevated: "#F8FAFC",
  border: "#DCE2EC",
  borderStrong: "#B8C4D6",
  textPrimary: "#0F172A",
  textSecondary: "#334155",
  textMuted: "#64748B",
  primary: "#D97706",
  primaryPressed: "#B45309",
  primarySoft: "#FEF3C7",
  onPrimary: "#FFFFFF",
  paidBg: "#DCFCE7",
  paidBorder: "#16A34A",
  paidText: "#14532D",
  chargeBg: "#FEE2E2",
  chargeBorder: "#DC2626",
  chargeText: "#7F1D1D",
  googleMapsBg: "#1D4ED8",
  googleMapsText: "#FFFFFF",
  wazeBg: "#0891B2",
  wazeText: "#FFFFFF",
  danger: "#DC2626",
  dangerSoft: "#FEE2E2",
  // CartoDB Positron (100% gratuito e legível sob sol forte, SPEC 2)
  mapTileUrl: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
  mapAttribution: "© OpenStreetMap • © CARTO",
  statusBarStyle: "dark",
};

export function getThemeColors(mode: ThemeMode): AppThemeColors {
  return mode === "light" ? LIGHT_THEME_COLORS : DARK_THEME_COLORS;
}
