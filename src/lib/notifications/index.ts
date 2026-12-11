/**
 * "Your order is ready" — delivered through every channel that is switched on.
 *
 * 1. In-page alert: the customer's tracking page checks every few seconds and
 *    plays a sound + vibrates. Always on, needs nothing.
 * 2. Web push: a system notification even if the tab is in the background.
 *    Needs VAPID keys (npm run setup creates them) and HTTPS (or localhost).
 * 3. Voice call: placeholder for later (Exotel / Twilio). See callCustomer().
 */
import { sendNotification, setVapidDetails } from "web-push";
import { eq } from "drizzle-orm";
import { dbReady } from "@/db";
import { orders, pushSubscriptions, stores } from "@/db/schema";
import { formatToken } from "@/lib/format";

let vapidConfigured: boolean | null = null;
function pushReady() {
  if (vapidConfigured !== null) return vapidConfigured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  vapidConfigured = !!(pub && priv);
  if (vapidConfigured) setVapidDetails(process.env.VAPID_SUBJECT || "mailto:support@example.com", pub!, priv!);
  return vapidConfigured;
}

export function pushEnabled() {
  return pushReady();
}

export async function savePushSubscription(
  orderId: string,
  sub: { endpoint: string; keys: { p256dh: string; auth: string } },
) {
  const db = await dbReady();
  await db
    .insert(pushSubscriptions)
    .values({ orderId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth })
    .onConflictDoNothing();
}

async function sendPush(orderId: string, payload: { title: string; body: string; url: string }) {
  if (!pushReady()) return;
  const db = await dbReady();
  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.orderId, orderId));
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 30, urgency: "high" },
        );
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id));
        else console.error("[push] failed", code ?? err);
      }
    }),
  );
}

/** Future: automated voice call. Plug a provider in here; nothing else changes. */
async function callCustomer(phone: string, message: string) {
  if (!process.env.VOICE_PROVIDER) return;
  console.info(`[voice] would call ${phone.slice(0, 2)}******${phone.slice(-2)}: "${message}"`);
}

export async function notifyOrderReady(orderId: string) {
  const db = await dbReady();
  const [row] = await db
    .select({ token: orders.token, phone: orders.customerPhone, storeName: stores.name })
    .from(orders)
    .innerJoin(stores, eq(stores.id, orders.storeId))
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!row) return;
  const message = `Your order ${formatToken(row.token)} is ready. Please collect it from the counter.`;
  await Promise.allSettled([
    sendPush(orderId, { title: `${row.storeName}: order ready`, body: message, url: `/o/${orderId}` }),
    row.phone ? callCustomer(row.phone, message) : Promise.resolve(),
  ]);
}
