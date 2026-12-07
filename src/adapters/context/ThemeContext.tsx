import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ThemeMode } from "../../domain/entities/Courier";
import { AppThemeColors, DARK_THEME_COLORS, getThemeColors } from "../../ui/theme/colors";

const LOCAL_THEME_KEY = "roatsync_theme_mode";

export interface ThemeContextData {
  themeMode: ThemeMode;
  colors: AppThemeColors;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleThemeMode: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextData>({
  themeMode: "dark",
  colors: DARK_THEME_COLORS,
  setThemeMode: async () => undefined,
  toggleThemeMode: async () => undefined,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Modo Escuro (Dark Mode) como padrão inicial obrigatório (SPEC 2)
  const [themeMode, setThemeModeState] = useState<ThemeMode>("dark");

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(LOCAL_THEME_KEY)
      .then((saved) => {
        if (mounted && (saved === "dark" || saved === "light")) {
          setThemeModeState(saved);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    setThemeModeState(mode);
    await AsyncStorage.setItem(LOCAL_THEME_KEY, mode).catch(() => undefined);
  }, []);

  const toggleThemeMode = useCallback(async () => {
    const next: ThemeMode = themeMode === "dark" ? "light" : "dark";
    await setThemeMode(next);
  }, [themeMode, setThemeMode]);

  const colors = useMemo(() => getThemeColors(themeMode), [themeMode]);

  const value = useMemo<ThemeContextData>(
    () => ({
      themeMode,
      colors,
      setThemeMode,
      toggleThemeMode,
    }),
    [themeMode, colors, setThemeMode, toggleThemeMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextData {
  return useContext(ThemeContext);
}
