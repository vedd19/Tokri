/**
 * Makes a "scan to try it" QR page for demos: demo-qr/index.html (+ PNGs to print or share).
 *
 *   npm run demo:qr                         uses this laptop's Wi-Fi address (phone must be on the same Wi-Fi/hotspot)
 *   npm run demo:qr -- https://your.site    uses a public address instead (works on any phone)
 *
 * Re-run it whenever the laptop joins a different Wi-Fi.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import path from "node:path";
import QRCode from "qrcode";

function wifiAddress(): string | null {
  const skip = /vethernet|wsl|virtual|vmware|vbox|docker|hyper-v|loopback|bluetooth/i;
  const candidates: { name: string; address: string }[] = [];
  for (const [name, list] of Object.entries(networkInterfaces())) {
    if (skip.test(name)) continue;
    for (const a of list ?? []) {
      if (a.family === "IPv4" && !a.internal) candidates.push({ name, address: a.address });
    }
  }
  const pref = candidates.find((c) => /wi-?fi|wlan|wireless/i.test(c.name)) ?? candidates[0];
  return pref?.address ?? null;
}

async function main() {
  const arg = process.argv[2]?.replace(/\/+$/, "");
  const ip = arg ? null : wifiAddress();
  if (!arg && !ip) {
    console.error("Couldn't find a Wi-Fi address. Connect to Wi-Fi (or your phone's hotspot) and try again.");
    process.exit(1);
  }
  const base = arg ?? `http://${ip}:3000`;
  const codes = [
    { file: "customer-menu", title: "Scan to order", sub: "Brew & Bite Café · Table 1", url: `${base}/t/demo0002` },
    { file: "cafe-dashboard", title: "Café dashboard", sub: "Live orders board (sign in)", url: `${base}/login` },
  ];

  const out = path.join(process.cwd(), "demo-qr");
  mkdirSync(out, { recursive: true });

  const cards: string[] = [];
  for (const c of codes) {
    await QRCode.toFile(path.join(out, `${c.file}.png`), c.url, { width: 900, margin: 2, errorCorrectionLevel: "M" });
    const svg = await QRCode.toString(c.url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1c1410", light: "#ffffff" } });
    cards.push(`
      <section class="card">
        <p class="eyebrow">${c.sub}</p>
        <h2>${c.title}</h2>
        <div class="qr">${svg}</div>
        <p class="url">${c.url}</p>
      </section>`);
  }

  const lan = !arg;
  writeFileSync(
    path.join(out, "index.html"),
    `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tokri demo: scan to try</title>
<style>
  *{box-sizing:border-box} body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#fff8f1;color:#1c1410}
  header{text-align:center;padding:32px 16px 8px} h1{font-family:Georgia,serif;font-size:40px;margin:0}
  header p{color:#5c5048;font-size:18px;margin:8px 0 0}
  main{display:flex;flex-wrap:wrap;gap:24px;justify-content:center;padding:24px}
  .card{background:#fff;border:1px solid #eadfd3;border-radius:24px;padding:28px;width:min(420px,100%);text-align:center;box-shadow:0 8px 30px rgba(60,30,10,.08)}
  .eyebrow{margin:0;color:#c2410c;font-weight:700;font-size:14px;letter-spacing:.04em;text-transform:uppercase}
  h2{font-family:Georgia,serif;font-size:32px;margin:6px 0 16px}
  .qr svg{width:100%;height:auto;display:block}
  .url{font-family:ui-monospace,Consolas,monospace;font-size:13px;color:#75685e;word-break:break-all;margin:14px 0 0}
  .note{max-width:760px;margin:0 auto 32px;padding:14px 18px;border-radius:14px;background:#fef3c7;color:#713f12;font-size:15px;text-align:center}
  @media print{.note{display:none} body{background:#fff} .card{box-shadow:none}}
</style></head>
<body>
<header><h1>Tokri</h1><p>Scan with your phone camera. No app, no login.</p></header>
<main>${cards.join("")}</main>
${lan ? `<p class="note">Works only for phones on the same Wi-Fi or hotspot as this laptop, while the app is running (npm start).</p>` : ""}
</body></html>`,
  );

  console.log(`\nDemo QR codes ready for ${base}`);
  console.log(`  Open:  ${path.join(out, "index.html")}`);
  console.log(`  PNGs:  ${path.join(out, "customer-menu.png")}, ${path.join(out, "cafe-dashboard.png")}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
