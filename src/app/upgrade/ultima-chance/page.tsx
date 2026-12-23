import type { Metadata } from "next";
import { UltimaChanceView } from "@/components/offer/UltimaChanceView";

export const metadata: Metadata = { title: "Última chance · Scala AI", robots: { index: false } };

export default function UltimaChance() { return <UltimaChanceView />; }
