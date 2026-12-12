<h1 align="center">Multiplayer Cart Checkout</h1>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/TypeScript-3178C6.svg" alt="TypeScript">
  <img src="https://img.shields.io/badge/Next.js-000000.svg" alt="Next.js">
  <img src="https://img.shields.io/badge/Supabase-3FCF8E.svg" alt="Supabase">
  <a href="https://github.com/simmeringc/multiplayer-cart-checkout/actions/workflows/ci.yml"><img src="https://github.com/simmeringc/multiplayer-cart-checkout/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">Everyone shops together. One person checks out. Nobody has to stop adding items.</p>

Alex starts checkout with two coffees. Sam adds a third while Alex reviews the order.
If Alex pays, one coffee stays in the team cart. If Alex cancels, all three stay.

[Try it with two browser windows](#getting-started) on your computer. Payment is simulated.

[![Alex checks out with two coffees. Sam adds a third. Alex pays for two. Sam sees three before payment, two removed and one left.](docs/screenshots/team-cart.gif)](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/team-cart.gif)

[Open team-cart.gif at full size](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/team-cart.gif) · [View stills](#screenshots)

## Contents

1. [Checkout flow](#checkout-flow)
2. [Features](#features)
3. [Real-time sync](#real-time-sync)
4. [Screenshots](#screenshots)
5. [Architecture](#architecture)
6. [Tech stack](#tech-stack)
7. [Getting started](#getting-started)
8. [Testing](#testing)
9. [Project structure](#project-structure)
10. [Limitations](#limitations)

## Checkout flow

When you select **Check out**, you have five minutes to review a snapshot of the cart’s items,
quantities and prices. Other people can keep editing the live cart without changing your order.

![You review a checkout snapshot. If you cancel or time runs out, you see how the live cart differs from that snapshot. If you pay, you get a receipt and others viewing the cart see what payment removed.](docs/checkout-flow.svg?v=2)

- **If you cancel or time runs out**, the cart keeps all additions, removals and quantity changes. You can compare the live cart with your snapshot and see who edited each changed item. Select **Check out** again for a fresh snapshot.
- **If you pay**, you get a receipt. Others viewing the cart see who paid and three counts per affected item — **Before**, **Removed** and **Left**. Later edits don’t change those counts.

Choose **View checkout snapshot** on either notice to see the original items, quantities and prices.
You can also find the snapshot in **Orders** after you dismiss the notice.

<details>
<summary>What if someone removes an item during checkout?</summary>

Alex still pays for the original order. If only one coffee is left when Alex pays for two,
payment removes just that one. If both are already gone, the cart stays as it is.

</details>

<details>
<summary>How long do the changes stay visible?</summary>

Either notice can be dismissed in this browser. Reopening the cart brings it back for up to an hour
unless you dismiss it or someone starts another checkout. A direct link to a cancelled or expired
checkout can show the comparison for longer.

The comparison updates as the cart changes. It shows additions, removals, quantity and price changes.
Edits that cancel each other out disappear. The list names only people who edited items during checkout.

</details>

## Features

- **Shop together.** Invite teammates by link and see who is online. Two people adding the same product at once increase the same quantity by two.
- **See who is paying.** Teammates can review the order and countdown. Only the shopper can pay. The shopper can cancel. An admin must confirm before cancelling someone else’s checkout. Leaving the team ends the shopper’s checkout.
- **Reserve the cart.** A separate cart lock limits edits and new checkouts to the person who locked it. That person or an admin can unlock it. A checkout already underway can still finish.
- **Repeat an order.** Order history keeps the original names and prices. **Order again** adds available products to the cart and skips retired ones. If a product already in the cart is retired, checkout names it so you can remove it.

## Real-time sync

Live updates use [Supabase Realtime](https://supabase.com/docs/guides/realtime). Each open page subscribes to changes on its team's `carts` and `orders` rows and refetches when one arrives. Nothing polls while a checkout is open. When its hold runs out, the page checks the status until the server confirms it has expired.

These earlier measurements used Clerk. They come from repeated scripted runs with two signed-in users in two browsers on one cart, against a production build and the local Supabase stack on one machine. Each is the time from one user's click to the change appearing in the other user's open page. Every check passed in every run.

| Change made by one user | Seen by the other user after |
| --- | --- |
| Add a product | 0.5 to 1.7 s |
| Change a quantity | 0.1 to 0.9 s |
| Remove a product | 0.1 to 0.8 s |
| Lock the cart | 0.3 to 0.8 s |
| Start checkout (the "is checking out" banner appears) | 0.3 to 0.8 s |
| Cancel checkout (the waiting page returns to the cart) | 0.3 to 0.4 s |

Expect more delay over a real network. Realtime briefly re-subscribes when a user's access token refreshes, and a change made in that window is not pushed. The app refetches the cart and checkout state as soon as the subscription is back, so the change arrives a second or two late instead of never.

Presence runs on a private Realtime channel for the team. A policy on `realtime.messages` lets only members of that team join it, see who is online, or announce themselves.

## Screenshots

Open a full-size still to inspect either side of the checkout.

- **Shopping** — [Catalog](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/12-products.png) · [Live updates](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/02-realtime-cart-sync.png) · [Locked cart](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/03-cart-lock.png) · [Mobile cart](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/13-mobile-cart.png)
- **Checkout** — [Order review](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/06-checkout-review.png) · [Live cart](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/05-cart-during-checkout.png) · [Both shoppers](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/01-hero-checkout-blocker.png) · [Changes after cancellation](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/04-post-cancel-diff.png)
- **Orders** — [Receipt](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/07-order-success.png) · [Order history](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/08-orders.png) · [Order again](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/09-order-detail.png)
- **Team** — [Invite a teammate](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/10-team-invite.png) · [Join a team](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/11-join-team.png)

The original [multiplayer-walkthrough.mp4](docs/screenshots/multiplayer-walkthrough.mp4) shows the earlier Clerk interface.

## Architecture

The checkout functions in [20261208000300_team_functions.sql](supabase/migrations/20261208000300_team_functions.sql) lock the cart row before updating it.
A unique index in [20261208000200_orders.sql](supabase/migrations/20261208000200_orders.sql) allows one pending order per team.
At zero, open pages request an update. With no page open, the next checkout or changes request processes expiry.

- **Sign-in.** [Supabase Auth](https://supabase.com/auth) runs locally in Docker. Alex and Sam have separate accounts and the same team. Row level security limits reads to team members.
- **Attribution.** [20261211000000_checkout_editors.sql](supabase/migrations/20261211000000_checkout_editors.sql) records each person who changes a product’s quantity during an active checkout. Payment and later edits are excluded.
- **Writes:** The browser never writes tables directly. Each action calls a Next.js route handler, which validates input with Zod and calls a `security definer` Postgres function. The function checks membership, lock and checkout rules in one transaction and returns a result code that the route maps to an HTTP status and message.
- **Reads:** Server components load pages such as products and orders. The live parts (cart, checkout status, team) use TanStack Query against the same route handlers, and Realtime events only invalidate those queries, so the server stays the source of truth.
- **Optional Clerk integration.** A separately configured Clerk application can still provision users on their first visit. See [.env.example](.env.example). The local demo does not use Clerk.

## Tech stack

[Next.js](https://nextjs.org/) 16, [React](https://react.dev/) 19, [TypeScript](https://www.typescriptlang.org/),
[Tailwind CSS](https://tailwindcss.com/) 4, [shadcn/ui](https://ui.shadcn.com/), [TanStack Query](https://tanstack.com/query/latest),
[Zustand](https://zustand.docs.pmnd.rs/), [Zod](https://zod.dev/), [Clerk](https://clerk.com/) for optional sign-in,
[Supabase](https://supabase.com/) and [Vitest](https://vitest.dev/).

## Getting started

Start [Docker](https://www.docker.com/) and use [Node.js](https://nodejs.org/) 24.
The first run downloads dependencies and Docker images. The demo runs on your computer
with no hosted accounts, email or payment provider.

```bash
git clone https://github.com/simmeringc/multiplayer-cart-checkout.git
cd multiplayer-cart-checkout
npm ci
npx supabase start
npm run setup
npm run dev
```

Supabase loads the catalog and database migrations. [setup-local.mjs](scripts/setup-local.mjs)
creates two shoppers and stores the local settings in the ignored `.env.local` file.
It leaves existing settings alone. Use a fresh clone if your current one has a Clerk configuration.

### Try checkout in two windows

1. Open [the local demo](http://127.0.0.1:3000) as **Alex**. Open the same address in a private window as **Sam**.
2. As Alex, add two iced coffees, open **Cart** and select **Check out**.
3. As Sam, increase the quantity to three. Alex still sees two on the order.
4. As Alex, select **Confirm and pay**. Check Sam’s cart for the change from three coffees to one.
5. Try again and cancel instead. Alex sees what changed, and all the coffees stay in the cart.

Alex is the team admin. To try the admin confirmation, start checkout as Sam and select
**View checkout** in Alex’s cart. Select the shopper’s name in the navigation bar to switch accounts.
Use separate browser sessions to keep both shoppers active.

The shopper picker runs only in development with local Supabase. Keep the demo on your computer.
To stop, press Control-C in the app terminal and run `npx supabase stop`. To return, run
`npx supabase start` and `npm run dev`. After pulling new migrations, run `npx supabase migration up --local`.

## Testing

```bash
npm run lint
npm run typecheck
npm test
```

Unit tests cover changes, countdowns, the waiting page and errors.

### Database tests

With Docker running, use the same two commands as [ci.yml](.github/workflows/ci.yml) to test
team access, concurrent edits, locks, checkout, attribution, expiry and reordering.

```bash
npm run test:db:setup
npm run test:db
```

**The suite clears the test tables.** Setup starts a separate Supabase project on port 56322
and marks it as disposable. The suite checks that marker before every reset and ignores
`DATABASE_URL`. The demo uses port 54322.

Stop the test stack with `npx supabase stop --project-id cart-checkout-disposable`.

## Project structure

```
src/
  app/            Pages and API route handlers (cart, checkout, orders, team)
  components/     UI by feature: cart, checkout, orders, products, team
  hooks/          Query hooks and useTeamRealtime (Realtime and presence)
  lib/
    api/          Route helpers: auth, validation, error codes
    supabase/     Server, browser and admin clients
    team/         Current user and team lookup
    cart-diff.ts          Snapshot vs. live cart comparison
    checkout-snapshot.ts  Which snapshot the waiting page shows
    diff-eligibility.ts   When a changes list is available
  stores/         Client state (presence)
supabase/
  migrations/     Tables, row level security, functions, Realtime publication
  seed.sql        Product catalog
scripts/
  setup-local.mjs Creates local shoppers and writes .env.local
tests/
  unit/           Pure logic
  db/             Database functions and policies
docs/screenshots/ Images used in this README
```

## Limitations

- Payment is simulated, and there is no inventory or shipping.
- A user belongs to one team at a time. Joining another team leaves the current one, and a personal team left empty is deleted with its history.
- A cart lock has no time limit. It ends when the holder or a team admin unlocks it, or when the holder leaves the team.
- The sync times above were measured on one machine and will be higher over the internet.
- Product images are generated illustrations, not real brands.
