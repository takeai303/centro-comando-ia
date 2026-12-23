import type { Metadata } from "next";
import { UpgradeView } from "@/components/offer/UpgradeView";

export const metadata: Metadata = { title: "Oferta especial · Scala AI", robots: { index: false } };

export default function Upgrade() { return <UpgradeView />; }
