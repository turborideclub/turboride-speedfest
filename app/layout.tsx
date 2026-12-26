import type { Metadata, Viewport } from "next"
import { Barlow, Barlow_Condensed } from "next/font/google"
import { GoogleTagManager } from "@/components/analytics/google-tag-manager"
import "./globals.css"

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-barlow" })
const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700", "800"],
  style: ["normal", "italic"],
  variable: "--font-barlow-condensed",
})

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://speedfest.turboridesupercars.com"),
  title: "Turboride Speedfest: Drive Porsche, Lamborghini, Ferrari, McLaren & Mustang Supercars",
  description:
    "Turboride Speedfest is coming to 10 cities. Pick 1 to 5 supercars: Porsche 911, Lamborghini Huracán, Ferrari 488, McLaren GT and Mustang GT, 5 km behind the wheel of each. The first city to fill 250 entries goes first. Pre-register for ₹1,000 per car.",
  icons: {
    icon: [
      { url: "/icon-light-32x32.png", media: "(prefers-color-scheme: light)" },
      { url: "/icon-dark-32x32.png", media: "(prefers-color-scheme: dark)" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-icon.png",
  },
}

export const viewport: Viewport = { themeColor: "#fbfcfd" }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable}`}>
      <body className="font-sans">
        <GoogleTagManager />
        {children}
      </body>
    </html>
  )
}
