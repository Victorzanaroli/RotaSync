import React, { useEffect, useMemo, useRef } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import WebView from "react-native-webview";
import { APP_PLATFORM } from "../domain/constants/defaults";
import { CompanyBaseInfo } from "../domain/entities/Company";
import { ThemeMode } from "../domain/entities/Courier";
import { DeliveryStop } from "../domain/entities/DeliveryStop";
import { Coordinates } from "../domain/value-objects/Coordinates";
import { AppThemeColors } from "./theme/colors";

export interface LeafletRouteMapProps {
  themeMode: ThemeMode;
  colors: AppThemeColors;
  companyBase?: CompanyBaseInfo | null;
  stops: readonly DeliveryStop[];
  activeStopId: string | null;
  polyline: readonly [number, number][];
  courierLocation: Coordinates | null;
}

type TypedWebView = WebView<Record<string, unknown>>;
const SafeWebView = WebView as unknown as React.ComponentType<
  React.ComponentProps<typeof WebView<Record<string, unknown>>> & {
    ref?: React.Ref<TypedWebView>;
  }
>;

export function LeafletRouteMap({
  themeMode,
  colors,
  companyBase,
  stops,
  activeStopId,
  polyline,
  courierLocation,
}: LeafletRouteMapProps) {
  const webViewRef = useRef<TypedWebView | null>(null);

  const mapPayload = useMemo(() => {
    const baseCoords = companyBase?.baseCoordinates ?? APP_PLATFORM.fallbackMapCenter;
    const baseName = companyBase?.name ?? "Base da Empresa";
    const baseAddress = companyBase?.baseAddress.raw ?? "Endereço Base";

    const markers = stops
      .filter((s) => s.coordinates !== null)
      .map((s, idx) => ({
        id: s.id,
        lat: s.coordinates!.latitude,
        lng: s.coordinates!.longitude,
        label: s.isStoreReturn ? "BASE" : String(idx + 1),
        title: s.isStoreReturn ? baseName : s.address.raw,
        isStore: s.isStoreReturn,
        isActive: s.id === activeStopId,
        isCompleted: s.status === "COMPLETED",
      }));

    return {
      tileUrl: colors.mapTileUrl,
      themeMode,
      base: {
        lat: baseCoords.latitude,
        lng: baseCoords.longitude,
        name: baseName,
        address: baseAddress,
      },
      courier: courierLocation
        ? { lat: courierLocation.latitude, lng: courierLocation.longitude }
        : null,
      markers,
      polyline,
    };
  }, [colors.mapTileUrl, themeMode, companyBase, stops, activeStopId, polyline, courierLocation]);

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
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #090D16; }
    .marker-pin {
      display: flex; align-items: center; justify-content: center;
      border-radius: 999px; font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      font-weight: 900; font-size: 13px; box-shadow: 0 3px 10px rgba(0,0,0,0.45);
      border: 2.5px solid #FFFFFF;
    }
    .pin-active {
      width: 36px; height: 36px; background: #10B981; color: #042016; font-size: 15px;
      box-shadow: 0 0 0 6px rgba(16, 185, 129, 0.34), 0 4px 12px rgba(0,0,0,0.55);
    }
    .pin-pending { width: 28px; height: 28px; background: #1E293B; color: #F8FAFC; }
    .pin-completed { width: 24px; height: 24px; background: #16A34A; color: #FFFFFF; opacity: 0.65; }
    .pin-store { width: 38px; height: 38px; background: #0284C7; color: #FFFFFF; font-size: 10px; }
    .pin-courier {
      width: 20px; height: 20px; border-radius: 999px; background: #38BDF8;
      border: 3px solid #FFFFFF; box-shadow: 0 0 0 6px rgba(56, 189, 248, 0.35);
    }
    .leaflet-control-attribution { font-size: 9px !important; opacity: 0.7; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const initial = ${serialized};
    const map = L.map('map', { zoomControl: false }).setView([initial.base.lat, initial.base.lng], 14);
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    let tileLayer = L.tileLayer(initial.tileUrl, {
      maxZoom: 19,
      attribution: '&copy; OSM &bull; &copy; CARTO'
    }).addTo(map);
    let currentTileUrl = initial.tileUrl;
    const layerGroup = L.layerGroup().addTo(map);
    let hasFittedOnce = false;

    window.updateRotaSyncMap = function(data) {
      document.body.style.background = data.themeMode === 'light' ? '#F4F7FB' : '#090D16';
      if (data.tileUrl !== currentTileUrl) {
        currentTileUrl = data.tileUrl;
        tileLayer.setUrl(data.tileUrl);
      }

      layerGroup.clearLayers();
      const boundsPoints = [];

      if (Array.isArray(data.polyline) && data.polyline.length > 1) {
        L.polyline(data.polyline, {
          color: '#10B981',
          weight: 5,
          opacity: 0.92
        }).addTo(layerGroup);
        data.polyline.forEach(p => boundsPoints.push(p));
      }

      const hasBaseStop = data.markers.some(m => m.isStore);
      if (!hasBaseStop) {
        const baseIcon = L.divIcon({
          className: '',
          html: '<div class="marker-pin pin-store">BASE</div>',
          iconSize: [38, 38],
          iconAnchor: [19, 19]
        });
        L.marker([data.base.lat, data.base.lng], { icon: baseIcon })
          .bindPopup('<b>' + data.base.name + '</b><br/>' + data.base.address)
          .addTo(layerGroup);
        boundsPoints.push([data.base.lat, data.base.lng]);
      }

      data.markers.forEach(m => {
        const cls = m.isActive
          ? 'marker-pin pin-active'
          : m.isStore
            ? 'marker-pin pin-store'
            : m.isCompleted
              ? 'marker-pin pin-completed'
              : 'marker-pin pin-pending';
        const sz = m.isActive ? 36 : (m.isStore ? 38 : 28);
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

    window.updateRotaSyncMap(initial);
  </script>
</body>
</html>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (Platform.OS === "web" || !webViewRef.current) return;
    const js = `window.updateRotaSyncMap && window.updateRotaSyncMap(${JSON.stringify(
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
