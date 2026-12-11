# Tokri: going to market

## Who to sell to first

**Busy self-service cafés and quick-service spots** where people queue at a counter to order:
cafés near colleges and offices, juice and shake bars, chai/momo/roll spots with seating, food trucks, and canteens.
They feel the pain at rush hour (queues, wrong orders, a cashier who is also the barista) and decide quickly, often the owner alone.

Not first: fine dining (waiters are part of the experience), chains (long sales cycles, existing POS contracts), delivery-only kitchens.

**Beachhead:** win one dense area first (one college street, one office cluster). Ten cafés in one area beat fifty scattered:
you can visit in person, customers see the same QR in several places, and owners talk to each other.

## Positioning

> **"Your rush-hour cashier, for less than ₹30 a day."**
> Customers scan, order and pay from the table. The kitchen gets the order instantly. No queue, no shouting, no wrong orders.

What makes Tokri different, in the owner's words:
1. **No commission.** A flat monthly fee. Aggregators take a cut of every order; Tokri never does.
2. **Money goes straight to you.** UPI pays the café's own UPI ID. Cash at the counter works too.
3. **Works on the customer's phone, no app.** Scan → order in under a minute.
4. **Set up in a day.** We type in your menu for you.
5. **You see what sells.** Best sellers, busy hours, average bill, without any extra work.

Lead with **time saved at rush hour and fewer mistakes**, not "digital transformation".

## Pricing (suggested)

| Plan | Price | For |
|---|---|---|
| Pilot | Free for 30 days, set-up included | Every new café. Removes the risk of saying yes |
| Starter | ₹799 / month per outlet | QR ordering, pay at counter + UPI, live board, menu, sold-out, basic reports |
| Growth | ₹1,499 / month per outlet | + online payments, staff accounts, full analytics, printed table cards, WhatsApp alerts (when built) |
| Annual | 10 × monthly | Pay for 10 months, get 12 |

The plans already exist in the admin screen (trial / starter / growth / pro), so you can track who is on what.
Compare the price with the café's own numbers: one counter person costs ₹12,000–18,000 a month,
and a single wrong or lost order a day costs more than ₹27.

## The pitch meeting (15 minutes)

**Before you go:** run `npm run setup -- --reset` so the demo is fresh. Have the phone hotspot on, the laptop on the Live orders board,
and a printed table card in your hand (Tables & QR → Print table cards).

1. **Ask first (3 min).** How many orders at peak? Who takes orders during rush? How often do orders go wrong?
   Do customers walk out when the queue is long? What share pays by UPI?
2. **Show (3 min).** Hand them the printed QR. Their phone scans it, they order a cappuccino, and it pops up on your laptop with a ring.
   Tap **Mark ready**, and their phone turns green. That moment sells it.
3. **Show the owner side (3 min).** Mark something sold out, and it disappears from the menu instantly. Then show the Overview: best sellers and busy hours.
4. **Offer the pilot (2 min).** "I'll set up your menu and print the QR cards. Use it free for 30 days. If it doesn't save you time, take the cards off the tables."
5. **Agree on what success means.** For example: fewer people at the counter at peak, orders per hour, and average bill (photos and add-ons lift it).

Leave with: their menu (photo of the board or menu card), UPI ID, number of tables, and a start date.

### Likely objections

| They say | You say |
|---|---|
| "My customers are not tech-savvy" | Counter ordering still works. The QR is an extra lane, not a replacement. Most people already scan UPI QRs every day. |
| "I already use Zomato/Swiggy" | Those bring delivery orders and take a commission. Tokri handles the people already inside your café, with zero commission. |
| "What if the internet goes down?" | Staff take orders the old way for a few minutes. Nothing is lost, and the board catches up when the connection returns. |
| "I have a POS / billing software" | Keep it. Tokri handles ordering and the queue. A daily export for your billing comes next. |
| "Too expensive" | It's free for 30 days. After that, less than ₹30/day, about the price of one coffee. |

## What to build next (in order of how much it helps you sell)

1. **WhatsApp "order ready" + digital bill.** Indians live on WhatsApp, and owners will love it. Uses the WhatsApp Business API, which costs per message. Sell it in Growth.
2. **Kitchen ticket printing (KOT)** on a cheap thermal printer. Many kitchens want paper.
3. **Upsell at checkout.** "Add fries for ₹79?" and combos. Raising the average bill is the easiest thing to prove in a pilot.
4. **Customer list + repeat offers.** Phone numbers from orders → "10% off your 5th coffee". Turns Tokri from a cost into a revenue tool.
5. **Google review prompt** after pickup (good experiences only). Owners care a lot about ratings.
6. **Daily closing report** (cash vs UPI vs online, GST) and an Excel/Tally export, for the accountant.
7. **Call waiter / ask for bill** buttons for table-service restaurants. Opens the next segment.
8. **Hindi and regional-language menus.**
9. **Automated "order ready" call** (already wired in the code; needs Exotel/Twilio, which charge per call).
10. **Gateway payments per café** (Razorpay Route), before taking card payments for real merchants.

## Reaching cafés

- **Walk in** at quiet hours (3–5 pm). Ask for the owner. Demo on their own phone.
- **Referral deal:** one free month for each café they bring in.
- **The QR card is your ad.** Put "Powered by Tokri" on the printed table cards. Other owners eat there too.
- **Instagram reels** of a rush hour with no queue, filmed at your first happy café (with permission).
- **Partner** with café equipment suppliers, coffee bean roasters, and CA firms that serve restaurants.

## Numbers to watch (admin page)

Active cafés, cafés with orders today, orders per café per day, and cafés with no orders in 3 days.
Those show in amber on the admin table, so call them before they quietly churn.
