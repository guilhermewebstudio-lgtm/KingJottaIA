import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Notice";
import { requireActive } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireActive();
  return (
    <>
      <AppHeader user={user} />
      {children}
      <Footer />
    </>
  );
}
