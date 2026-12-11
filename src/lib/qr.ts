import { headers } from "next/headers";
import QRCode from "qrcode";

/**
 * The public address printed in QR codes. Set APP_URL in production
 * (e.g. https://order.tokri.in). Otherwise uses the address this page was
 * opened on, so opening the dashboard via your laptop's Wi-Fi IP produces QR
 * codes that phones on the same Wi-Fi can scan.
 */
export async function publicBaseUrl(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || /^\d/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

export function qrSvg(url: string) {
  return QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1c1410", light: "#ffffff" } });
}
