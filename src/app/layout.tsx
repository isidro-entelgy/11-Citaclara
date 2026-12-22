import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "CitaClara",
  description: "Agenda para clínicas y consultas pequeñas",
};

export default function Estructura({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-ES" className={geist.variable}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
