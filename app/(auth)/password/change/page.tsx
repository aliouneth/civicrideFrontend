import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";
import { AuthFooterLink, AuthShell } from "../../_components/AuthLayout";
import { ChangePasswordForm } from "./ChangePasswordForm";

export const metadata: Metadata = { title: "Change password" };

export default async function ChangePasswordPage(): Promise<React.JSX.Element> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const forced = user.must_change_password === true;
  const homeHref = roleHome(user);

  return (
    <AuthShell
      title="Change password"
      subtitle={forced
        ? "Choose a new password to unlock your account."
        : "Update the password for your CivicRide account."}
      footer={forced
        ? "You will return to your workspace after saving."
        : <AuthFooterLink prefix="Back to" href={homeHref} linkLabel="workspace" />}
    >
      <ChangePasswordForm homeHref={homeHref} />
    </AuthShell>
  );
}
