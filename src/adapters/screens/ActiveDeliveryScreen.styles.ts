import { StyleSheet } from "react-native";

export const activeDeliveryStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  mapArea: {
    flex: 1,
    position: "relative",
  },
  floatingMetricsPill: {
    position: "absolute",
    top: 10,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    elevation: 4,
  },
  metricsText: {
    fontSize: 12,
    fontWeight: "800",
  },
  floatingThemeBtn: {
    position: "absolute",
    top: 10,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
  },
  bottomPanel: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: 1.5,
    gap: 10,
  },
  gpsRow: {
    flexDirection: "row",
    gap: 10,
  },
  primaryGpsBtn: {
    flex: 1,
  },
  altGpsBtn: {
    minWidth: 112,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  altGpsTitle: {
    fontSize: 13,
    fontWeight: "900",
  },
  altGpsSub: {
    fontSize: 10,
    fontWeight: "700",
  },
  completedContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 16,
  },
  completedTitle: {
    fontSize: 24,
    fontWeight: "900",
    textAlign: "center",
  },
  completedDesc: {
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 22,
  },
});
