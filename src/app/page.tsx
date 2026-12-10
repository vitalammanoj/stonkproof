import { Suspense } from "react";
import { ScannerClient } from "@/components/ScannerClient";
import { ScanResultsSkeleton } from "@/components/Skeletons";

export default function HomePage() {
  return (
    <Suspense fallback={<ScanResultsSkeleton />}>
      <ScannerClient />
    </Suspense>
  );
}
