import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";
import { getDriverSafetyStatus } from "@/lib/safetyStatus";
import { Header } from "@/components/home/Header";
import { Hero } from "@/components/home/Hero";
import { Features } from "@/components/home/Features";
import { ContactForm } from "@/components/home/ContactForm";
import { Footer } from "@/components/home/Footer";

export const metadata = {
    title: "CivicRide — Scheduling, Dispatch and Drive for County Volunteer Programs",
  description:
    "Transportation scheduling, dispatch, and drive system for counties with volunteer driving programs. Coordinate ride requests, volunteer drivers, routes, and reporting in one place.",
  openGraph: {
    title: "CivicRide — Scheduling, Dispatch and Drive for County Volunteer Programs",
    description:
      "Transportation scheduling, dispatch, and drive system for counties with volunteer driving programs. Coordinate ride requests, volunteer drivers, routes, and reporting in one place.",
    type: "website",
  },
};

// Session-aware: must run per request so logged-in users are redirected.
export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getCurrentUser();

  // Redirect authenticated users to their own workspace. Platform admins go
  // to the platform console, not the agency dispatch board.
  if (user) {
    if (user.role.name === "driver") {
      const safety = await getDriverSafetyStatus();
      if (safety?.blocked) redirect("/driver/safety");
    }
    redirect(roleHome(user));
  }

  // Show marketing page for non-authenticated users
  return (
    <>
      <Header />
      <main id="main">
        <Hero />
        <Features />
        <ContactForm />
      </main>
      <Footer />
    </>
  );
}