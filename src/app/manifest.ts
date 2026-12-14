import type { MetadataRoute } from "next";

// PWA do painel: "Adicionar à tela de início" abre direto no /admin e recebe notificações.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Camarote Savaris · Admin",
    short_name: "Camarote",
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    background_color: "#0a060e",
    theme_color: "#0a060e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
