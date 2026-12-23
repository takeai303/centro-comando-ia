import type { Metadata } from "next";
import { UltimaChanceView } from "@/components/offer/UltimaChanceView";

export const metadata: Metadata = { title: "Última chance · Scala AI", robots: { index: false } };

// Downsell do funil da Ticto
export default function UltimaChanceTicto() { return <UltimaChanceView gw="ticto" />; }
