import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { currentUser } from "@/integrations/firebase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const user = await currentUser();
    if (!user) {
      throw redirect({ to: "/auth" });
    }
    return { user: { id: user.uid, email: user.email } };
  },
  component: () => <Outlet />,
});
