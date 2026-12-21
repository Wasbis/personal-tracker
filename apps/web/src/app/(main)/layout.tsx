import { redirect } from "next/navigation";
import { BottomNav } from "@/components/nav/bottom-nav";
import { ToastProvider } from "@/components/ui/toast";
import { getCurrentUser } from "@/lib/auth/current-user";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  // Real session check (the proxy only checks that a cookie exists).
  if (!(await getCurrentUser())) redirect("/login");

  // No top padding here: HeroHeader and PageHeader add the safe area themselves.
  return (
    <ToastProvider>
      <div className="mx-auto w-full max-w-md px-4 pb-32">
        {children}
        <BottomNav />
      </div>
    </ToastProvider>
  );
}
