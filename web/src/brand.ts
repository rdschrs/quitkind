export const brand = {
  appName: "QuitKind",
  productLabel: "QuitKind",
  tagline: "Clean air, one small move at a time.",
  supportEmail: import.meta.env.VITE_SUPPORT_EMAIL || "",
  description: "QuitKind helps people reduce or quit smoking and vaping through tiny wins, craving rescue, private circles, and shame-free progress."
} as const;

export function supportLabel() {
  return brand.supportEmail || "Support email will be published before public launch.";
}
