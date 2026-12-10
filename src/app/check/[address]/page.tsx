import { Suspense } from "react";
import { CheckDetailClient } from "@/components/CheckDetailClient";
import { CheckDetailSkeleton } from "@/components/Skeletons";

async function CheckDetailLoader({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  return <CheckDetailClient address={address} />;
}

export default function CheckAddressPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  return (
    <Suspense fallback={<CheckDetailSkeleton />}>
      <CheckDetailLoader params={params} />
    </Suspense>
  );
}
