import type { Metadata } from "next";
import { StorefrontApp } from "@/components/storefront/storefront-app";

export const metadata: Metadata = { title: "Order delivery | UrbanBite", robots: { index: false, follow: true }, manifest: null };

export default async function StorefrontPage({ params, searchParams }: {
  params: Promise<{ branchId: string }>;
  searchParams: Promise<{ order?: string; signIn?: string }>;
}) {
  const [{ branchId }, { order, signIn }] = await Promise.all([params, searchParams]);
  return <StorefrontApp key={branchId} branchId={branchId} initialOrder={typeof order === "string" ? order : null} initialSignIn={signIn === "1"} />;
}
