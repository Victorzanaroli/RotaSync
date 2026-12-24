import React, { useEffect, useMemo, useRef } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import WebView from "react-native-webview";
import { CompanyBaseInfo } from "../domain/entities/Company";
import { ThemeMode } from "../domain/entities/Courier";
import { CourierLiveStatus } from "../domain/entities/CourierTelemetry";
import { AppThemeColors } from "./theme/colors";

export interface AdminLiveMapProps {
  themeMode: ThemeMode;
  colors: AppThemeColors;
  companyBase: CompanyBaseInfo;
  liveCouriers: readonly CourierLiveStatus[];
}

type TypedWebView = WebView<Record<string, unknown>>;
const SafeWebView = WebView as unknown as React.ComponentType<
  React.ComponentProps<typeof WebView<Record<string, unknown>>> & {
    ref?: React.Ref<TypedWebView>;
  }
>;

/**
 * Mapa em Tempo Real do Painel Administrativo:
 * Exibe a Base da Empresa e os motoboys que estão atualmente em rota ativa (LGPD).
 */
export function AdminLiveMap({
  themeMode,
  colors,
  companyBase,
  liveCouriers,
}: AdminLiveMapProps) {
  const webViewRef = useRef<TypedWebView | null>(null);

  const payload = useMemo(
    () => ({
      tileUrl: colors.mapTileUrl,
      themeMode,
      base: {
        lat: companyBase.baseCoordinates.latitude,
        lng: companyBase.baseCoordinates.longitude,
        name: companyBase.name,
        address: companyBase.baseAddress.raw,
      },
      couriers: liveCouriers
        .filter((c) => c.latitude !== null && c.longitude !== null)
        .map((c) => ({
          id: c.courierId,
          name: c.username,
          lat: c.latitude!,
          lng: c.longitude!,
          progress: c.activeProgressLabel,
          dest: c.currentDestinationAddress,
        })),
    }),
    [colors.mapTileUrl, themeMode, companyBase, liveCouriers]
  );

  const initialHtml = useMemo(() => {
    const serialized = JSON.stringify(payload);
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #090D16; }
    .base-pin {
      width: 38px; height: 38px; border-radius: 12px; background: #0284C7; color: #FFFFFF;
      border: 2.5px solid #FFFFFF; display: flex; align-items: center; justify-content: center;
      font-family: -apple-system, sans-serif; font-weight: 900; font-size: 10px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.45);
    }
    .moto-chip {
      background: #10B981; color: #042016; border: 2px solid #FFFFFF; border-radius: 999px;
      padding: 4px 10px; font-family: -apple-system, sans-serif; font-weight: 900; font-size: 11px;
      white-space: nowrap; box-shadow: 0 0 0 5px rgba(16, 185, 129, 0.30), 0 4px 10px rgba(0,0,0,0.5);
    }
    .leaflet-control-attribution { font-size: 9px !important; opacity: 0.7; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const initial = ${serialized};
    const map = L.map('map', { zoomControl: false }).setView([initial.base.lat, initial.base.lng], 14);
    let tileLayer = L.tileLayer(initial.tileUrl, { maxZoom: 19, attribution: '&copy; OSM &bull; &copy; CARTO' }).addTo(map);
    let currentTileUrl = initial.tileUrl;
    const layerGroup = L.layerGroup().addTo(map);

    window.updateAdminMap = function(data) {
      document.body.style.background = data.themeMode === 'light' ? '#F4F7FB' : '#090D16';
      if (data.tileUrl !== currentTileUrl) {
        currentTileUrl = data.tileUrl;
        tileLayer.setUrl(data.tileUrl);
      }

      layerGroup.clearLayers();
      const pts = [[data.base.lat, data.base.lng]];

      const baseIcon = L.divIcon({
        className: '',
        html: '<div class="base-pin">BASE</div>',
        iconSize: [38, 38],
        iconAnchor: [19, 19]
      });
      L.marker([data.base.lat, data.base.lng], { icon: baseIcon })
        .bindPopup('<b>' + data.base.name + '</b><br/>' + data.base.address)
        .addTo(layerGroup);

      data.couriers.forEach(c => {
        const icon = L.divIcon({
          className: '',
          html: '<div class="moto-chip">🛵 ' + c.name + '</div>',
          iconSize: [96, 28],
          iconAnchor: [48, 14]
        });
        L.marker([c.lat, c.lng], { icon })
          .bindPopup('<b>' + c.name + '</b><br/>' + c.progress + '<br/>' + c.dest)
          .addTo(layerGroup);
        pts.push([c.lat, c.lng]);
      });

      if (pts.length > 1) {
        map.fitBounds(pts, { padding: [44, 44], maxZoom: 15 });
      } else {
        map.setView([data.base.lat, data.base.lng], 14);
      }
    };

    window.updateAdminMap(initial);
  </script>
</body>
</html>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (Platform.OS === "web" || !webViewRef.current) return;
    webViewRef.current.injectJavaScript(
      `window.updateAdminMap && window.updateAdminMap(${JSON.stringify(payload)}); true;`
    );
  }, [payload]);

  if (Platform.OS === "web") {
    return (
      <View style={[styles.webFallback, { backgroundColor: colors.surfaceElevated }]}>
        <Text style={[styles.webTitle, { color: colors.textPrimary }]}>
          Mapa Ao Vivo — {companyBase.name}
        </Text>
        <Text style={[styles.webSub, { color: colors.textSecondary }]}>
          {liveCouriers.length} motoboy(s) em rota ativa agora.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SafeWebView
        ref={webViewRef}
        originWhitelist={["*"]}
        source={{ html: initialHtml }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
    borderRadius: 18,
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
  webFallback: {
    flex: 1,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 6,
  },
  webTitle: {
    fontSize: 15,
    fontWeight: "900",
  },
  webSub: {
    fontSize: 13,
    fontWeight: "600",
  },
});
