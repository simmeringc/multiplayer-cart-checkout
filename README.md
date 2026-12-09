<h1 align="center">Multiplayer Cart Checkout</h1>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/TypeScript-3178C6.svg" alt="TypeScript">
  <img src="https://img.shields.io/badge/Next.js-000000.svg" alt="Next.js">
  <img src="https://img.shields.io/badge/Supabase-3FCF8E.svg" alt="Supabase">
  <a href="https://github.com/simmeringc/multiplayer-cart-checkout/actions/workflows/ci.yml"><img src="https://github.com/simmeringc/multiplayer-cart-checkout/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">One shopping cart for a whole team, edited live by everyone, with a checkout only one person can run at a time.</p>

Every add, removal and quantity change shows up in your teammates' open carts as it happens. When someone starts checkout, the order freezes into a snapshot: the rest of the team sees who is paying and for how long and keeps shopping without touching that order, and the shopper gets a clear list of what changed if the checkout is cancelled or runs out of time.

<a href="docs/screenshots/01-hero-checkout-blocker.png"><img src="docs/screenshots/01-hero-checkout-blocker.png" alt="Alex is checking out. Sam sees who, what they are paying for, and when the cart opens again. Alex's browser shows the order review with three items and a 05:00 expiry timer; Sam's browser shows a waiting page saying Alex Demo is checking out, with a countdown and a read-only snapshot of the three items and the total"></a>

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

The team shares one live cart. Checkout never edits it until payment: it works on a frozen copy, so everyone can keep shopping.

```mermaid
stateDiagram-v2
    state "Live cart (everyone edits)" as live
    state "Checking out (frozen snapshot, shopper pays)" as pending
    state "Cart with changes list (snapshot discarded)" as diff
    [*] --> live
    live --> pending: Check out
    pending --> live: Shopper pays, snapshot quantities leave the cart
    pending --> diff: Shopper or admin cancels, or 5 minutes pass
    diff --> pending: Regular Check out button, fresh snapshot of the live cart
    diff --> live: Dismiss the list, an hour passes, or a newer checkout starts
```

- **Start:** `start_checkout` copies the live cart into a snapshot, an order marked `pending`, and holds checkout for the team for five minutes. A partial unique index allows one `pending` order per team, and the checkout functions lock the cart row first, so concurrent requests run one at a time. A cart that still holds a product no longer sold is refused, and the message names it.
- **Waiting page:** Teammates who open checkout see who is paying, a countdown and the snapshot, read-only. They can keep editing the live cart, and the snapshot does not move.
- **Pay:** `confirm_checkout` works only for the shopper who started the checkout, before the hold runs out. An admin cannot pay for someone else. Paying removes the snapshotted quantity of each product from the live cart and keeps anything added on top. It goes through even if a teammate locks the cart in the meantime.
- **Cancel:** `cancel_checkout` works for the shopper or a team admin, who has a "Cancel their checkout" button on the waiting page. Leaving the team also cancels the shopper's order.
- **Expiry:** The hold ends after five minutes. Expiry is applied the next time anyone starts, reads or cancels checkout, or opens the changes list. Open pages count down and check the status at zero, which expires the order and frees the cart.
- **After a cancel or expiry:** The snapshot is discarded and never restored, and the live cart carries on untouched. The shopper returns to the cart with a "Changes during checkout" list on top: for each product, the net difference between the snapshot and the cart now, so a product removed and added back at the same quantity shows no change. The list goes away when it is dismissed (remembered in that browser), when an hour has passed or when anyone starts a newer checkout.
- **Checking out again:** The regular Check out button starts a new order with a new snapshot of the cart as it is now. It is the same call as the first checkout, so the same rules apply.
- **Snapshots are history:** They keep names and prices from checkout time, so later catalog changes never alter an order. "Order again" adds a paid order back to the cart and skips retired products.

## Features

**One cart per team:** Changes from any teammate reach everyone's open cart without a refresh. Two people adding the same product share one line, and two people pressing "+" at once add two.

<a href="docs/screenshots/02-realtime-cart-sync.png"><img src="docs/screenshots/02-realtime-cart-sync.png" alt="Sam adds a product and Alex's open cart updates"></a>

**One checkout at a time:** Starting checkout snapshots the cart and holds checkout for five minutes. Teammates who open checkout see who is paying, a countdown and the snapshot of what they are paying for, instead of a second payment form. When two people press "Check out" at the same moment, the database lets exactly one of them through.

**Keep shopping during checkout:** The live cart and the snapshot are separate. Starting checkout copies the cart into a frozen snapshot that only the shopper can pay for. The live cart stays editable by everyone, and teammates see the snapshot beside it. When the shopper pays, only the snapshot's quantities leave the live cart, so anything added or raised in the meantime stays for the next order.

<a href="docs/screenshots/05-cart-during-checkout.png"><img src="docs/screenshots/05-cart-during-checkout.png" alt="Sam's cart during Alex's checkout: the live cart on the left, the snapshot being paid for on the right"></a>

**Cart lock:** Any teammate can lock the cart so only they can edit it or check out. The lock holder or a team admin can unlock it.

<a href="docs/screenshots/03-cart-lock.png"><img src="docs/screenshots/03-cart-lock.png" alt="Alex locks the cart and Sam can look but not edit"></a>

**What changed during checkout:** If the checkout is cancelled or runs out of time, the snapshot is discarded and the live cart carries on with everyone's edits. The shopper lands back on the cart with a list on top of what changed since the snapshot: products added or removed, and changes in quantity or price. Press Check out to start again with a fresh snapshot of the cart as it is now. The old snapshot never comes back.

<a href="docs/screenshots/04-post-cancel-diff.png"><img src="docs/screenshots/04-post-cancel-diff.png" alt="Changes during checkout, shown above the cart after Alex cancels: one product added, one removed, one quantity changed"></a>

**Teams and presence:** Everyone starts with a personal team and can invite others with a link. Avatars in the navigation bar show who is online.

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

| | |
| --- | --- |
| <a href="docs/screenshots/10-team-invite.png"><img src="docs/screenshots/10-team-invite.png" alt="Invite link and members"></a> Team page with invite link | <a href="docs/screenshots/11-join-team.png"><img src="docs/screenshots/11-join-team.png" alt="Join a team"></a> Joining from an invite link |
| <a href="docs/screenshots/12-products.png"><img src="docs/screenshots/12-products.png" alt="Products"></a> Product catalog | <a href="docs/screenshots/06-checkout-review.png"><img src="docs/screenshots/06-checkout-review.png" alt="Checkout review"></a> The shopper's checkout review |
| <a href="docs/screenshots/07-order-success.png"><img src="docs/screenshots/07-order-success.png" alt="Order confirmed"></a> Payment confirmed | <a href="docs/screenshots/08-orders.png"><img src="docs/screenshots/08-orders.png" alt="Orders"></a> Team order history |
| <a href="docs/screenshots/09-order-detail.png"><img src="docs/screenshots/09-order-detail.png" alt="Order details"></a> Order details with "Order again" | <a href="docs/screenshots/13-mobile-cart.png"><img src="docs/screenshots/13-mobile-cart.png" alt="Mobile cart"></a> Cart on a phone |

To see the whole flow in two browsers, from the first add to payment, watch the optional [walkthrough video (MP4)](docs/screenshots/multiplayer-walkthrough.mp4). Payment is simulated: "Confirm and pay" marks the order paid without a payment provider.

## Architecture

- **Auth:** [Clerk](https://clerk.com) signs users in. Supabase accepts the Clerk session through a Clerk JWT template or Clerk's native Supabase integration, and row level security limits every read to the user's own team.
- **Writes:** The browser never writes tables directly. Each action calls a Next.js route handler, which validates input with Zod and calls a `security definer` Postgres function. The function checks membership, lock and checkout rules in one transaction and returns a result code that the route maps to an HTTP status and message.
- **Reads:** Server components load pages such as products and orders. The live parts (cart, checkout status, team) use TanStack Query against the same route handlers, and Realtime events only invalidate those queries, so the server stays the source of truth.
- **Provisioning:** A user's row and personal team are created on their first request. An optional Clerk webhook keeps names and emails in sync.

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 with shadcn/ui, TanStack Query, Zustand, Zod, Clerk, Supabase (Postgres, row level security, Realtime), Vitest.

## Getting started

You need Node.js 22.12 or newer (24 recommended, see `.nvmrc`) and Docker. No accounts or keys are required.

```bash
git clone https://github.com/simmeringc/multiplayer-cart-checkout.git
cd multiplayer-cart-checkout
npm install
npx supabase start
npm run setup
npm run dev
```

`npx supabase start` runs the Supabase stack in Docker, applies the migrations and seeds the catalog. `npm run setup` writes `.env.local`: it creates a temporary Clerk development instance and connects it to the local database. To use your own Clerk application instead, put its keys in `.env.local` before running setup.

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
