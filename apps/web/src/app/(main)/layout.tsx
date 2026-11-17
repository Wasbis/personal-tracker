import { redirect } from "next/navigation";
import { BottomNav } from "@/components/nav/bottom-nav";
import { getCurrentUser } from "@/lib/auth/current-user";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  // Real session check (the proxy only checks that a cookie exists).
  if (!(await getCurrentUser())) redirect("/login");

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-32 pt-[env(safe-area-inset-top)]">
      {children}
      <BottomNav />
    </div>
  );
}
