import { StyleSheet } from "react-native";

export const profileStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scroll: {
    padding: 18,
    gap: 18,
    paddingBottom: 36,
  },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 14,
  },
  logoAvatar: {
    width: 62,
    height: 62,
    borderRadius: 16,
  },
  userInfo: {
    flex: 1,
    gap: 3,
  },
  username: {
    fontSize: 20,
    fontWeight: "900",
  },
  email: {
    fontSize: 14,
    fontWeight: "600",
  },
  storeTag: {
    fontSize: 12,
    fontWeight: "800",
    marginTop: 2,
  },
  sectionCard: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  sectionDesc: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
  },
  optionGrid: {
    flexDirection: "row",
    gap: 10,
  },
  optionCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 2,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 78,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
  },
  optionSub: {
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
  },
  passwordConfirmBox: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  passwordInput: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    minHeight: 48,
    fontSize: 15,
    fontWeight: "600",
  },
  confirmButtonsRow: {
    flexDirection: "row",
    gap: 10,
  },
  feedbackBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
