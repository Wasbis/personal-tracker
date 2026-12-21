import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { UploadForm } from "./upload-form";

export const metadata: Metadata = { title: "Scan" };

export default function Page() {
  return (
    <>
      <PageHeader title="Scan" subtitle="Baca struk dan screenshot" />
      <UploadForm />
    </>
  );
}
