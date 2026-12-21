import { createFileRoute } from "@tanstack/react-router";
import { HOME_CARE_LD, breadcrumbs, seo } from "@/lib/seo";
import { HomePage } from "@/components/home/home-page";

export const Route = createFileRoute("/care")({
  component: HomePage,
  head: () =>
    seo({
      title: "Home Care Services in Assin Foso — JonnyBee Son and Daughter",
      description:
        "Your Family, Our Care! Trusted home care in Assin Foso, Central Region, Ghana: personal care, elderly care, child care, housekeeping, meal preparation, companionship and health monitoring. Call or WhatsApp 024 222 5090.",
      path: "/care",
      jsonLd: [HOME_CARE_LD, breadcrumbs([{ name: "JonnyBee", path: "/" }, { name: "Home Care", path: "/care" }])],
    }),
});
