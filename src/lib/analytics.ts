/**
 * Reporting queries. Run directly on the orders table; fine up to millions of
 * orders with the indexes in place. Past that, add a nightly daily_store_stats
 * roll-up table and read from it instead (same return shapes).
 */
import { sql, type SQL } from "drizzle-orm";
import { dbReady } from "@/db";

async function rows<T>(query: SQL): Promise<T[]> {
  const db = await dbReady();
  const res = (await db.execute(query)) as unknown as { rows: T[] };
  return res.rows;
}

/** An order counts once it reached the kitchen or was paid, and wasn't cancelled. */
const VALID = sql`o.status <> 'cancelled' and (o.payment_status = 'paid' or o.status in ('placed','preparing','ready','completed'))`;

export type RangeKey = "today" | "7d" | "30d";
export const RANGE_DAYS: Record<RangeKey, number> = { today: 1, "7d": 7, "30d": 30 };

export async function storeAnalytics(storeId: string, tz: string, range: RangeKey) {
  const days = RANGE_DAYS[range];
  const start = sql`((date_trunc('day', now() at time zone ${tz}) - make_interval(days => ${days - 1})) at time zone ${tz})`;
  const prevStart = sql`((date_trunc('day', now() at time zone ${tz}) - make_interval(days => ${2 * days - 1})) at time zone ${tz})`;

  const [kpi] = await rows<{
    orders: number;
    revenue: number;
    paid_orders: number;
    avg_prep: number | null;
    cancelled: number;
    prev_orders: number;
    prev_revenue: number;
  }>(sql`
    select
      count(*) filter (where o.created_at >= ${start} and ${VALID})::int as orders,
      coalesce(sum(o.total) filter (where o.created_at >= ${start} and o.payment_status = 'paid' and o.status <> 'cancelled'), 0)::int as revenue,
      count(*) filter (where o.created_at >= ${start} and o.payment_status = 'paid' and o.status <> 'cancelled')::int as paid_orders,
      round(avg(extract(epoch from (o.ready_at - coalesce(o.queued_at, o.created_at))) / 60)
        filter (where o.created_at >= ${start} and o.ready_at is not null))::int as avg_prep,
      count(*) filter (where o.created_at >= ${start} and o.status = 'cancelled')::int as cancelled,
      count(*) filter (where o.created_at >= ${prevStart} and o.created_at < ${start} and ${VALID})::int as prev_orders,
      coalesce(sum(o.total) filter (where o.created_at >= ${prevStart} and o.created_at < ${start} and o.payment_status = 'paid' and o.status <> 'cancelled'), 0)::int as prev_revenue
    from orders o
    where o.store_id = ${storeId} and o.created_at >= ${prevStart}
  `);

  const series =
    days === 1
      ? await rows<{ label: string; orders: number; revenue: number }>(sql`
          select lpad(h::text, 2, '0') as label,
            count(o.id)::int as orders,
            coalesce(sum(o.total) filter (where o.payment_status = 'paid'), 0)::int as revenue
          from generate_series(0, 23) h
          left join orders o on o.store_id = ${storeId} and o.created_at >= ${start} and ${VALID}
            and extract(hour from o.created_at at time zone ${tz}) = h
          group by h order by h`)
      : await rows<{ label: string; orders: number; revenue: number }>(sql`
          select to_char(d, 'YYYY-MM-DD') as label,
            count(o.id)::int as orders,
            coalesce(sum(o.total) filter (where o.payment_status = 'paid'), 0)::int as revenue
          from generate_series(
            (now() at time zone ${tz})::date - ${days - 1}::int,
            (now() at time zone ${tz})::date, interval '1 day') d
          left join orders o on o.store_id = ${storeId} and ${VALID}
            and (o.created_at at time zone ${tz})::date = d::date
          group by d order by d`);

  const topItems = await rows<{ name: string; qty: number; revenue: number }>(sql`
    select oi.name, sum(oi.quantity)::int as qty, sum(oi.line_total)::int as revenue
    from order_items oi join orders o on o.id = oi.order_id
    where o.store_id = ${storeId} and o.created_at >= ${start} and ${VALID}
    group by oi.name order by qty desc, revenue desc limit 8`);

  const payments = await rows<{ method: string; orders: number; revenue: number }>(sql`
    select o.payment_method as method, count(*)::int as orders, coalesce(sum(o.total), 0)::int as revenue
    from orders o
    where o.store_id = ${storeId} and o.created_at >= ${start} and o.payment_status = 'paid' and o.status <> 'cancelled'
    group by o.payment_method order by revenue desc`);

  const hours =
    days === 1
      ? []
      : await rows<{ hour: number; orders: number }>(sql`
          select extract(hour from o.created_at at time zone ${tz})::int as hour, count(*)::int as orders
          from orders o where o.store_id = ${storeId} and o.created_at >= ${start} and ${VALID}
          group by 1 order by 2 desc limit 3`);

  return {
    range,
    kpi: {
      orders: kpi?.orders ?? 0,
      revenue: kpi?.revenue ?? 0,
      avgOrderValue: kpi && kpi.paid_orders ? Math.round(kpi.revenue / kpi.paid_orders) : 0,
      avgPrepMinutes: kpi?.avg_prep ?? null,
      cancelled: kpi?.cancelled ?? 0,
      prevOrders: kpi?.prev_orders ?? 0,
      prevRevenue: kpi?.prev_revenue ?? 0,
    },
    series,
    topItems,
    payments,
    busiestHours: hours,
  };
}
export type StoreAnalytics = Awaited<ReturnType<typeof storeAnalytics>>;

/* ---------- Platform (admin) ---------- */

const IST = "Asia/Kolkata";

export async function platformOverview() {
  const today = sql`(date_trunc('day', now() at time zone ${IST}) at time zone ${IST})`;
  const [s] = await rows<{
    stores: number;
    active: number;
    suspended: number;
    new_7d: number;
    live_today: number;
    orders_today: number;
    gmv_today: number;
    orders_30d: number;
    gmv_30d: number;
  }>(sql`
    select
      (select count(*)::int from stores) as stores,
      (select count(*)::int from stores where status = 'active') as active,
      (select count(*)::int from stores where status = 'suspended') as suspended,
      (select count(*)::int from stores where created_at > now() - interval '7 days') as new_7d,
      (select count(distinct o.store_id)::int from orders o where o.created_at >= ${today} and ${VALID}) as live_today,
      (select count(*)::int from orders o where o.created_at >= ${today} and ${VALID}) as orders_today,
      (select coalesce(sum(total), 0)::bigint from orders o where o.created_at >= ${today} and o.payment_status = 'paid' and o.status <> 'cancelled') as gmv_today,
      (select count(*)::int from orders o where o.created_at > now() - interval '30 days' and ${VALID}) as orders_30d,
      (select coalesce(sum(total), 0)::bigint from orders o where o.created_at > now() - interval '30 days' and o.payment_status = 'paid' and o.status <> 'cancelled') as gmv_30d
  `);

  const series = await rows<{ label: string; orders: number; revenue: number }>(sql`
    select to_char(d, 'YYYY-MM-DD') as label, count(o.id)::int as orders,
      coalesce(sum(o.total) filter (where o.payment_status = 'paid'), 0)::bigint as revenue
    from generate_series((now() at time zone ${IST})::date - 29, (now() at time zone ${IST})::date, interval '1 day') d
    left join orders o on (o.created_at at time zone ${IST})::date = d::date and ${VALID}
    group by d order by d`);

  return {
    stats: {
      stores: s.stores,
      active: s.active,
      suspended: s.suspended,
      new7d: s.new_7d,
      liveToday: s.live_today,
      ordersToday: s.orders_today,
      gmvToday: Number(s.gmv_today),
      orders30d: s.orders_30d,
      gmv30d: Number(s.gmv_30d),
    },
    series: series.map((r) => ({ ...r, revenue: Number(r.revenue) })),
  };
}

export type AdminStoreRow = {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  status: "active" | "suspended";
  plan: string;
  created_at: string;
  owner_email: string | null;
  orders_today: number;
  orders_30d: number;
  gmv_30d: number;
  last_order_at: string | null;
  items: number;
};

export async function adminStoreRows(search?: string): Promise<AdminStoreRow[]> {
  const today = sql`(date_trunc('day', now() at time zone ${IST}) at time zone ${IST})`;
  const filter = search ? sql`where s.name ilike ${"%" + search + "%"} or s.city ilike ${"%" + search + "%"}` : sql``;
  const list = await rows<AdminStoreRow>(sql`
    select s.id, s.name, s.slug, s.city, s.status, s.plan, s.created_at,
      (select u.email from store_members m join users u on u.id = m.user_id
        where m.store_id = s.id and m.role = 'owner' order by m.created_at limit 1) as owner_email,
      (select count(*)::int from orders o where o.store_id = s.id and o.created_at >= ${today} and ${VALID}) as orders_today,
      (select count(*)::int from orders o where o.store_id = s.id and o.created_at > now() - interval '30 days' and ${VALID}) as orders_30d,
      (select coalesce(sum(total), 0)::bigint from orders o where o.store_id = s.id and o.created_at > now() - interval '30 days'
        and o.payment_status = 'paid' and o.status <> 'cancelled') as gmv_30d,
      (select max(created_at) from orders o where o.store_id = s.id) as last_order_at,
      (select count(*)::int from menu_items mi where mi.store_id = s.id and mi.deleted_at is null) as items
    from stores s ${filter}
    order by s.created_at desc limit 500`);
  return list.map((r) => ({ ...r, gmv_30d: Number(r.gmv_30d) }));
}
