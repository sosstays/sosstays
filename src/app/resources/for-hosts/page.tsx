import type { Metadata } from "next";
import { GuidePage, guideMetadata } from "@/components/resources/GuidePage";

export const revalidate = 60;

export function generateMetadata(): Promise<Metadata> {
  return guideMetadata("hosting");
}

export default function Page() {
  return <GuidePage stage="hosting" />;
}
