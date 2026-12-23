import type { Metadata } from "next";
import { UpgradeView } from "@/components/offer/UpgradeView";

export const metadata: Metadata = { title: "Oferta especial · Scala AI", robots: { index: false } };

// Upsell do funil da Ticto
export default function UpgradeTicto() { return <UpgradeView gw="ticto" />; }
