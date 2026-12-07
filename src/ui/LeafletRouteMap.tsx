import React, { useEffect, useMemo, useRef } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import WebView from "react-native-webview";
import { DIVINO_SABOR_STORE } from "../domain/constants/store";
import { ThemeMode } from "../domain/entities/Courier";
import { DeliveryStop } from "../domain/entities/DeliveryStop";
import { Coordinates } from "../domain/value-objects/Coordinates";
import { AppThemeColors } from "./theme/colors";

export interface LeafletRouteMapProps {
  themeMode: ThemeMode;
  colors: AppThemeColors;
  stops: readonly DeliveryStop[];
  activeStopId: string | null;
  polyline: readonly [number, number][];
  courierLocation: Coordinates | null;
}

/**
 * Mapa Interno 100% Gratuito via Leaflet + CartoDB (SPEC 2 e 4.4.2):
 * - Tema Escuro: CartoDB Dark Matter
 * - Tema Claro: CartoDB Positron
 * Troca os tiles e marcadores dinamicamente via injectJavaScript sem piscar a tela!
 */
type TypedWebView = WebView<Record<string, unknown>>;
const SafeWebView = WebView as unknown as React.ComponentType<
  React.ComponentProps<typeof WebView<Record<string, unknown>>> & {
    ref?: React.Ref<TypedWebView>;
  }
>;

export function LeafletRouteMap({
  themeMode,
  colors,
  stops,
  activeStopId,
  polyline,
  courierLocation,
}: LeafletRouteMapProps) {
  const webViewRef = useRef<TypedWebView | null>(null);

  const mapPayload = useMemo(() => {
    const markers = stops
      .filter((s) => s.coordinates !== null)
      .map((s, idx) => ({
        id: s.id,
        lat: s.coordinates!.latitude,
        lng: s.coordinates!.longitude,
        label: s.isStoreReturn ? "LOJA" : String(idx + 1),
        title: s.isStoreReturn ? DIVINO_SABOR_STORE.shortName : s.address.raw,
        isStore: s.isStoreReturn,
        isActive: s.id === activeStopId,
        isCompleted: s.status === "COMPLETED",
      }));

    return {
      tileUrl: colors.mapTileUrl,
      themeMode,
      store: {
        lat: DIVINO_SABOR_STORE.coordinates.latitude,
        lng: DIVINO_SABOR_STORE.coordinates.longitude,
      },
      courier: courierLocation
        ? { lat: courierLocation.latitude, lng: courierLocation.longitude }
        : null,
      markers,
      polyline,
    };
  }, [colors.mapTileUrl, themeMode, stops, activeStopId, polyline, courierLocation]);

  // HTML inicial carregado apenas uma vez; atualizações posteriores entram via window.updateDivinoMap()
  const initialHtml = useMemo(() => {
    const serialized = JSON.stringify(mapPayload);
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #0B0B0F; }
    .marker-pin {
      display: flex; align-items: center; justify-content: center;
      border-radius: 999px; font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      font-weight: 900; font-size: 13px; box-shadow: 0 3px 10px rgba(0,0,0,0.45);
      border: 2.5px solid #FFFFFF;
    }
    .pin-active {
      width: 36px; height: 36px; background: #F59E0B; color: #09090B; font-size: 15px;
      box-shadow: 0 0 0 6px rgba(245, 158, 11, 0.32), 0 4px 12px rgba(0,0,0,0.55);
    }
    .pin-pending { width: 28px; height: 28px; background: #1E293B; color: #F8FAFC; }
    .pin-completed { width: 24px; height: 24px; background: #16A34A; color: #FFFFFF; opacity: 0.65; }
    .pin-store { width: 34px; height: 34px; background: #DC2626; color: #FFFFFF; font-size: 11px; }
    .pin-courier {
      width: 20px; height: 20px; border-radius: 999px; background: #3B82F6;
      border: 3px solid #FFFFFF; box-shadow: 0 0 0 6px rgba(59, 130, 246, 0.35);
    }
    .leaflet-control-attribution { font-size: 9px !important; opacity: 0.7; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const initial = ${serialized};
    const map = L.map('map', { zoomControl: false }).setView([initial.store.lat, initial.store.lng], 14);
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    let tileLayer = L.tileLayer(initial.tileUrl, {
      maxZoom: 19,
      attribution: '&copy; OSM &bull; &copy; CARTO'
    }).addTo(map);
    let currentTileUrl = initial.tileUrl;
    const layerGroup = L.layerGroup().addTo(map);
    let hasFittedOnce = false;

    window.updateDivinoMap = function(data) {
      document.body.style.background = data.themeMode === 'light' ? '#F4F6F9' : '#0B0B0F';
      if (data.tileUrl !== currentTileUrl) {
        currentTileUrl = data.tileUrl;
        tileLayer.setUrl(data.tileUrl);
      }

      layerGroup.clearLayers();
      const boundsPoints = [];

      if (Array.isArray(data.polyline) && data.polyline.length > 1) {
        L.polyline(data.polyline, {
          color: '#F59E0B',
          weight: 5,
          opacity: 0.9
        }).addTo(layerGroup);
        data.polyline.forEach(p => boundsPoints.push(p));
      }

      // Marcador fixo da Loja Divino Sabor caso não esteja nos stops
      const hasStoreStop = data.markers.some(m => m.isStore);
      if (!hasStoreStop) {
        const storeIcon = L.divIcon({
          className: '',
          html: '<div class="marker-pin pin-store">LOJA</div>',
          iconSize: [34, 34],
          iconAnchor: [17, 17]
        });
        L.marker([data.store.lat, data.store.lng], { icon: storeIcon })
          .bindPopup('<b>Divino Sabor</b><br/>Rua Noruega, 310 - Jd. Andere')
          .addTo(layerGroup);
        boundsPoints.push([data.store.lat, data.store.lng]);
      }

      data.markers.forEach(m => {
        const cls = m.isActive
          ? 'marker-pin pin-active'
          : m.isStore
            ? 'marker-pin pin-store'
            : m.isCompleted
              ? 'marker-pin pin-completed'
              : 'marker-pin pin-pending';
        const sz = m.isActive ? 36 : (m.isStore ? 34 : 28);
        const icon = L.divIcon({
          className: '',
          html: '<div class="' + cls + '">' + m.label + '</div>',
          iconSize: [sz, sz],
          iconAnchor: [sz / 2, sz / 2]
        });
        L.marker([m.lat, m.lng], { icon })
          .bindPopup('<b>' + m.label + '</b>: ' + m.title)
          .addTo(layerGroup);
        boundsPoints.push([m.lat, m.lng]);
      });

      if (data.courier) {
        const courierIcon = L.divIcon({
          className: '',
          html: '<div class="pin-courier"></div>',
          iconSize: [20, 20],
          iconAnchor: [10, 10]
        });
        L.marker([data.courier.lat, data.courier.lng], { icon: courierIcon })
          .bindPopup('Sua posição atual')
          .addTo(layerGroup);
        boundsPoints.push([data.courier.lat, data.courier.lng]);
      }

      const activeMarker = data.markers.find(m => m.isActive);
      if (activeMarker && data.courier) {
        map.fitBounds([[data.courier.lat, data.courier.lng], [activeMarker.lat, activeMarker.lng]], {
          padding: [48, 48],
          maxZoom: 16
        });
      } else if (!hasFittedOnce && boundsPoints.length > 1) {
        map.fitBounds(boundsPoints, { padding: [42, 42], maxZoom: 16 });
        hasFittedOnce = true;
      } else if (activeMarker) {
        map.panTo([activeMarker.lat, activeMarker.lng]);
      }
    };

    window.updateDivinoMap(initial);
  </script>
</body>
</html>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (Platform.OS === "web" || !webViewRef.current) return;
    const js = `window.updateDivinoMap && window.updateDivinoMap(${JSON.stringify(
      mapPayload
    )}); true;`;
    webViewRef.current.injectJavaScript(js);
  }, [mapPayload]);

  if (Platform.OS === "web") {
    return (
      <View style={[styles.webFallback, { backgroundColor: colors.surfaceElevated }]}>
        <Text style={[styles.webFallbackTitle, { color: colors.textPrimary }]}>
          Mapa Otimizado RotaSync ({themeMode === "dark" ? "CartoDB Dark" : "CartoDB Light"})
        </Text>
        <Text style={[styles.webFallbackSub, { color: colors.textSecondary }]}>
          {stops.length} paradas programadas • Abra no Expo Go / APK para visualizar o Leaflet interativo.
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
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
  webFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 8,
  },
  webFallbackTitle: {
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },
  webFallbackSub: {
    fontSize: 13,
    textAlign: "center",
  },
});
