import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "QCU F.A.S.S — Faculty Academic Scheduling System",
    short_name: "QCU F.A.S.S",
    description: "The official class schedule board of Quezon City University.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f2eee3",
    theme_color: "#13294b",
    icons: [
      {
        src: "/images/qcu.jpg",
        sizes: "any",
        type: "image/jpeg",
        purpose: "any",
      },
    ],
  };
}
