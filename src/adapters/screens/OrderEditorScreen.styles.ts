import { StyleSheet } from "react-native";

export const orderEditorStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "900",
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    padding: 16,
    gap: 15,
    paddingBottom: 40,
  },
  photoPreviewCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  photoThumb: {
    width: 68,
    height: 86,
    borderRadius: 10,
  },
  photoInfo: {
    flex: 1,
    gap: 4,
  },
  photoBadge: {
    fontSize: 12,
    fontWeight: "900",
  },
  photoSub: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  quickToolsRow: {
    flexDirection: "row",
    gap: 8,
  },
  pasteBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  fieldGroup: {
    gap: 6,
  },
  twoCols: {
    flexDirection: "row",
    gap: 10,
  },
  label: {
    fontSize: 14,
    fontWeight: "800",
  },
  helper: {
    fontSize: 12,
    fontWeight: "600",
  },
  input: {
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 52,
    fontSize: 16,
    fontWeight: "600",
  },
  multilineInput: {
    minHeight: 96,
    textAlignVertical: "top",
  },
  paymentToggleRow: {
    flexDirection: "row",
    gap: 10,
  },
  payStatusCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 2,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minHeight: 74,
  },
  payStatusTitle: {
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
  },
  methodRow: {
    flexDirection: "row",
    gap: 8,
  },
  methodChip: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  methodChipText: {
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  errorBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
