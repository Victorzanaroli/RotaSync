import { StyleSheet } from "react-native";

export const signInStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingVertical: 20,
    justifyContent: "center",
    gap: 20,
  },
  topActionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  themePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  themePillText: {
    fontSize: 13,
    fontWeight: "700",
  },
  brandHeader: {
    alignItems: "center",
    gap: 10,
  },
  logoImage: {
    width: 128,
    height: 128,
    borderRadius: 26,
  },
  appTitle: {
    fontSize: 25,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 0.3,
  },
  appSubtitle: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 20,
  },
  biometricCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    gap: 10,
  },
  biometricHint: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  formCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: "800",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    minHeight: 54,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    paddingVertical: 12,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
  },
  footerText: {
    fontSize: 15,
    fontWeight: "600",
  },
  footerLink: {
    fontSize: 15,
    fontWeight: "900",
  },
});
