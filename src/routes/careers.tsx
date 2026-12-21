import { createFileRoute } from "@tanstack/react-router";
import { seo } from "@/lib/seo";
import { CareersPortal } from "@/components/careers-portal";

export const Route = createFileRoute("/careers")({
  component: CareersPortal,
  head: () =>
    seo({
      title: "Caregiver Jobs in Assin Foso — JonnyBee Home Care Careers",
      description: "Build a career around making lives better. Join the JonnyBee home-care team in Assin Foso, Ghana: browse open roles and apply in two short steps.",
      path: "/careers",
    }),
});
