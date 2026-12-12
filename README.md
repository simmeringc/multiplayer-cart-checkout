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

[![Sam sees the live team cart alongside the items Alex is buying](docs/screenshots/05-cart-during-checkout.png)](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/05-cart-during-checkout.png)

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

**Check out** saves a copy of the items, quantities and prices at that moment. This copy is the
**checkout snapshot**. The shopper has five minutes to pay for exactly those items.
Everyone can keep editing the live cart without changing the order.

```mermaid
flowchart TD
    A[Team shops in one live cart] -->|Check out| B[Shopper reviews a saved copy]
    B -->|Confirm and pay| C[Subtract purchased quantities from the live cart]
    C --> D[Shopper sees the receipt]
    B -->|Cancel or time runs out| E[Return to the live cart with every edit intact]
    E --> F[Show what changed since checkout began]
    F -->|Check out again| G[Review a new copy of the current cart]
```

[![The shopper reviews the saved order, total and time left to pay](docs/screenshots/06-checkout-review.png)](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/06-checkout-review.png)

**If the shopper pays**, the cart subtracts the number ordered from each matching product, down to zero.
Removing a product from the live cart during checkout does not remove it from the order.
The shopper sees a receipt. There is no changes list after payment.

**If checkout ends without payment**, nothing is removed or rolled back. The shopper sees
**Changes during checkout** above the live cart. It compares the saved order with the cart now,
including products added or removed and changes in quantity or price. Edits that cancel each other out
do not appear.

[![The shopper returns to the team cart with additions, removals and quantity changes listed above it](docs/screenshots/04-post-cancel-diff.png)](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/04-post-cancel-diff.png)

Dismiss the list to hide it in this browser. **Check out** always starts a new order from the
current cart. For one hour, reopening the cart brings back the comparison unless you dismissed it.
A direct link can show it for longer. Starting another checkout ends the comparison for everyone.

## Features

- **Shop together.** Invite teammates by link and see who is online. Two people adding the same product at once increase the same quantity by two.
- **See who is paying.** Teammates can review the order and countdown. Only the shopper can pay. The shopper or a team admin can cancel. Leaving the team ends the shopper’s checkout.
- **Reserve the cart.** A separate cart lock limits edits and new checkouts to the person who locked it. That person or an admin can unlock it. A checkout already underway can still finish.
- **Repeat an order.** Order history keeps the original names and prices. **Order again** adds available products to the cart and skips retired ones. If a product already in the cart is retired, checkout names it so you can remove it.

[Compare both shoppers’ checkout screens](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/01-hero-checkout-blocker.png) ·
[See a live update](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/02-realtime-cart-sync.png) ·
[See a locked cart](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/03-cart-lock.png)

## Real-time sync

Live updates use [Supabase Realtime](https://supabase.com/docs/guides/realtime). Each open page subscribes to changes on its team's `carts` and `orders` rows and refetches when one arrives. Nothing polls while a checkout is open. When its hold runs out, the page checks the status until the server confirms it has expired.

The times below come from repeated scripted runs with two signed-in users in two browsers on one cart, against a production build and the local Supabase stack on one machine. Each is the time from one user's click to the change appearing in the other user's open page. Every check passed in every run.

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

Open any image at full resolution or [watch the two-browser walkthrough](docs/screenshots/multiplayer-walkthrough.mp4).

### Invite a teammate

[![Invite a teammate](docs/screenshots/10-team-invite.png)](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/10-team-invite.png)

### Join the team

[![Join the team](docs/screenshots/11-join-team.png)](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/11-join-team.png)

### Browse products

[![Browse products](docs/screenshots/12-products.png)](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/12-products.png)

### Edit the cart on a phone

[![Edit the cart on a phone](docs/screenshots/13-mobile-cart.png)](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/13-mobile-cart.png)

### Confirm the order

[![Confirm the order](docs/screenshots/07-order-success.png)](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/07-order-success.png)

### Find a past order

[![Find a past order](docs/screenshots/08-orders.png)](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/08-orders.png)

### Order the same items again

[![Order the same items again](docs/screenshots/09-order-detail.png)](https://raw.githubusercontent.com/simmeringc/multiplayer-cart-checkout/main/docs/screenshots/09-order-detail.png)

## Architecture

The [checkout functions](supabase/migrations/20261208000300_team_functions.sql) lock the cart row before updating it.
A [unique index](supabase/migrations/20261208000200_orders.sql) allows one pending order per team.
At zero, open pages request an update. With no page open, the next checkout or changes request processes expiry.

- **Auth:** [Clerk](https://clerk.com) signs users in. Supabase accepts the Clerk session through a Clerk JWT template or Clerk's native Supabase integration, and row level security limits every read to the user's own team.
- **Writes:** The browser never writes tables directly. Each action calls a Next.js route handler, which validates input with Zod and calls a `security definer` Postgres function. The function checks membership, lock and checkout rules in one transaction and returns a result code that the route maps to an HTTP status and message.
- **Reads:** Server components load pages such as products and orders. The live parts (cart, checkout status, team) use TanStack Query against the same route handlers, and Realtime events only invalidate those queries, so the server stays the source of truth.
- **Provisioning:** A user's row and personal team are created on their first request. An optional Clerk webhook keeps names and emails in sync.

## Tech stack

[Next.js](https://nextjs.org/) 16, [React](https://react.dev/) 19, [TypeScript](https://www.typescriptlang.org/),
[Tailwind CSS](https://tailwindcss.com/) 4, [shadcn/ui](https://ui.shadcn.com/), [TanStack Query](https://tanstack.com/query/latest),
[Zustand](https://zustand.docs.pmnd.rs/), [Zod](https://zod.dev/), [Clerk](https://clerk.com/),
[Supabase](https://supabase.com/) and [Vitest](https://vitest.dev/).

## Getting started

Use [Node.js](https://nodejs.org/) 24 and [Docker](https://www.docker.com/). Start Docker first.

```bash
git clone https://github.com/simmeringc/multiplayer-cart-checkout.git
cd multiplayer-cart-checkout
npm ci
npx supabase start
npm run setup
npm run dev
```

`npx supabase start` runs the Supabase stack in Docker, applies the migrations and seeds the catalog. `npm run setup` writes `.env.local`: it creates a temporary instance on Clerk’s servers and shares the local Supabase signing secret with Clerk to issue test logins. This path requires internet access. To use your own Clerk application instead, put its keys in `.env.local` before running setup.

Open http://localhost:3000 and sign up as two users, one in a normal window and one in a private window. Clerk test addresses skip the email check: use any address like `alex+clerk_test@example.com` with the code `424242`. Copy the invite link from the first user's Team page and open it as the second.

## Testing

```bash
npm run lint
npm run typecheck
npm test
npm run test:db
```

`npm test` runs the unit tests for the cart diff, the waiting page's snapshot, the countdown and error mapping. `npm run test:db` calls the database functions the way the API does, as the `authenticated` role with a user id in the JWT claims. It covers teams and invites, lock rules, team isolation, which user columns teammates can read, presence channel access, blocked direct writes, one checkout per team including two simultaneous attempts, simultaneous quantity changes, snapshot pricing, who can read a snapshot, paying with items changed during checkout, an admin who cannot pay, expiry, cancel permissions, checking out again with a fresh snapshot, retired products and reorder. The database tests empty the app's tables, so run them only against the local stack, which `DATABASE_URL` points to by default.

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
  setup-local.mjs Writes .env.local and the Clerk JWT template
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
