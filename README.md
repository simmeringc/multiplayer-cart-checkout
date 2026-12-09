<h1 align="center">Multiplayer Cart Checkout</h1>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/TypeScript-3178C6.svg" alt="TypeScript">
  <img src="https://img.shields.io/badge/Next.js-000000.svg" alt="Next.js">
  <img src="https://img.shields.io/badge/Supabase-3FCF8E.svg" alt="Supabase">
</p>

A shared team cart where several people shop and check out together safely.

Everyone on a team edits one cart at the same time and sees each other's changes live. When one teammate starts checkout, the rest of the team sees who is paying and for how long, can keep shopping without changing that order, and gets a clear list of what changed if the checkout is cancelled.

![Alex is checking out while Sam sees who is paying and when the cart opens again](docs/screenshots/01-hero-checkout-blocker.png)

## Contents

1. [What makes it multiplayer](#what-makes-it-multiplayer)
2. [How live is it](#how-live-is-it)
3. [Walkthrough](#walkthrough)
4. [How checkout works](#how-checkout-works)
5. [Architecture](#architecture)
6. [Tech stack](#tech-stack)
7. [Running it locally](#running-it-locally)
8. [Tests](#tests)
9. [Project structure](#project-structure)
10. [Limitations](#limitations)

## What makes it multiplayer

**One cart per team, synced live:** Adds, removals and quantity changes made by any teammate show up in everyone else's open cart without a refresh. Two people adding the same product merge into one line.

![Sam adds a product and Alex's open cart updates](docs/screenshots/02-realtime-cart-sync.png)

**One checkout at a time:** Starting checkout takes a snapshot of the cart and reserves checkout for five minutes. Teammates who open checkout see who is paying and a countdown instead of a second payment form. If two people press "Check out" at the same moment, the database lets exactly one of them win.

**Keep shopping during checkout:** The cart stays editable while someone pays. Teammates see the read-only snapshot next to the live cart, and paying removes only the quantities that were in the snapshot, so anything added in the meantime stays in the cart for the next order.

![Sam's cart during Alex's checkout: the live cart on the left, the snapshot being paid for on the right](docs/screenshots/05-cart-during-checkout.png)

**Cart lock:** Any teammate can lock the cart so only they can edit it or check out. The lock holder or a team admin can unlock it.

![Alex locks the cart and Sam can look but not edit](docs/screenshots/03-cart-lock.png)

**What changed while you were paying:** If the shopper cancels, they get a diff of the cart against their snapshot: items added, removed, and quantity or price changes.

![Changes during checkout, shown after Alex cancels](docs/screenshots/04-post-cancel-diff.png)

**Teams and presence:** Every user starts with a personal team and can invite others with a link. Avatars in the navigation bar show which teammates are online.

## How live is it

Live updates use [Supabase Realtime](https://supabase.com/docs/guides/realtime). The app subscribes to row changes on the team's `carts` and `orders` rows and refetches when one arrives. Nothing polls.

These numbers come from a scripted run with two signed-in users in two separate browsers on one shared cart, against a production build and the local Supabase stack on one machine. Each number is the time from one user's click to the change appearing in the other user's open page, with no reload. The run was repeated nine times and every check passed each time.

| Change made by one user | Seen by the other user after |
| --- | --- |
| Add a product | 0.1 to 0.8 s (a second add in the same run took 0.4 to 1.7 s) |
| Change a quantity | 0.1 to 0.8 s |
| Remove a product | 0.2 to 0.8 s |
| Lock the cart | 0.2 to 0.8 s |
| Start checkout (the "is checking out" banner appears) | 0.1 to 0.8 s |
| Cancel checkout (the waiting page returns to the cart) | 0.2 to 0.3 s |
| Pay (paid items leave the cart, newer items stay) | live, not timed separately |

Expect more delay over a real network. One known gap: Realtime briefly re-subscribes when a user's access token is refreshed. A change made during that window is not pushed, so the app refetches the cart and checkout state as soon as the subscription is back. In testing that change appeared after 1 to 2 seconds instead.

Presence (who is online) uses a Realtime channel named after the team id. It carries only user ids and display names and is not protected by row level security, unlike the cart and order change events, which are.

## Walkthrough

A two-browser run from joining a team to paying, side by side:

![Two-browser walkthrough](docs/screenshots/multiplayer-walkthrough.gif)

The same walkthrough as [an MP4](docs/screenshots/multiplayer-walkthrough.mp4).

| | |
| --- | --- |
| ![Invite link and members](docs/screenshots/10-team-invite.png) Team page with invite link | ![Join a team](docs/screenshots/11-join-team.png) Joining from an invite link |
| ![Products](docs/screenshots/12-products.png) Product catalog | ![Checkout review](docs/screenshots/06-checkout-review.png) The shopper's checkout review |
| ![Order confirmed](docs/screenshots/07-order-success.png) Payment confirmed | ![Orders](docs/screenshots/08-orders.png) Team order history |
| ![Order details](docs/screenshots/09-order-detail.png) Order details with "Order again" | ![Mobile cart](docs/screenshots/13-mobile-cart.png) Cart on a phone |

Payment is simulated: "Confirm and pay" marks the order paid. No payment provider is involved.

## How checkout works

An order is created in `pending` when checkout starts and ends in exactly one of three states.

```mermaid
stateDiagram-v2
    [*] --> pending: start_checkout
    pending --> paid: confirm_checkout
    pending --> cancelled: cancel_checkout
    pending --> expired: 5 minutes pass
    paid --> [*]
    cancelled --> [*]
    expired --> [*]
```

- `start_checkout` snapshots the cart and holds checkout for the team for five minutes.
- `confirm_checkout` works only for the shopper who started it, before the hold runs out.
- `cancel_checkout` works for that shopper or a team admin. The order is also cancelled if the shopper leaves the team.
- A partial unique index allows at most one `pending` order per team, and checkout functions lock the cart row first, so concurrent requests are serialized.
- Expiry is applied when anyone next starts or reads checkout. Open pages count down and ask for the status at zero, which expires the order and frees the cart.
- The snapshot keeps product names and prices from checkout time, so later catalog changes do not alter an order.
- Paying removes the snapshotted quantity of each product and keeps anything added on top.
- Paid orders can be added back to the cart with "Order again". Retired products are skipped.

## Architecture

- **Auth:** [Clerk](https://clerk.com) signs users in. Supabase accepts the Clerk session through either Clerk's native Supabase integration or a Clerk JWT template, and row level security limits every read to the user's own team.
- **Writes go through database functions:** The browser never writes tables directly. Each action calls a Next.js route handler, which validates input with Zod and calls a `security definer` Postgres function. The function checks team membership, lock and checkout rules in one transaction and returns a result code that the route maps to an HTTP status and message.
- **Reads:** Use TanStack Query against the same route handlers. Realtime events only invalidate queries, so the server stays the source of truth.
- **Provisioning:** A user's row and personal team are created on their first request. The optional Clerk webhook keeps names and emails in sync.

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 with shadcn/ui, TanStack Query, Zustand, Zod, Clerk, Supabase (Postgres, row level security, Realtime), Vitest.

## Running it locally

Requirements: Node.js 20.9 or newer (24 recommended, see `.nvmrc`), Docker, and a free Clerk account.

1. Install dependencies and start the local Supabase stack. This applies the migrations and seeds the product catalog.

   ```bash
   npm install
   npx supabase start
   npx supabase status -o env
   ```

2. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` from the status output, and the Clerk keys from your Clerk application.

3. Let Supabase verify Clerk users. With the local stack, create a JWT template in the Clerk dashboard:
   - Name `supabase`, signing algorithm HS256.
   - Signing key: the `JWT_SECRET` from `npx supabase status -o env`.
   - Claims: `{ "role": "authenticated", "aud": "authenticated" }`.

   Then set `NEXT_PUBLIC_CLERK_SUPABASE_JWT_TEMPLATE=supabase`. With a hosted Supabase project you can instead enable Clerk as a third-party auth provider in Supabase and leave that variable empty. Only the JWT template path was tested for this README.

4. Run the app and open http://localhost:3000.

   ```bash
   npm run dev
   ```

   Sign in as two different users in two browsers (or one normal and one private window). Copy the invite link from the Team page of the first user and open it as the second.

`npm run build` needs the Clerk keys (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`) in the environment. The Supabase variables are read at runtime, so the build itself does not need them, but the app will not work without them.

To deploy, apply `supabase/migrations` to a hosted project, set the same environment variables in your host, and point the optional Clerk webhook (`user.created`, `user.updated`) at `/api/webhook/clerk` with its signing secret in `CLERK_WEBHOOK_SIGNING_SECRET`.

## Tests

```bash
npm run lint
npm run typecheck
npm test          # unit tests: cart diff, countdown, error mapping
npm run test:db   # database tests against the local Supabase stack
```

The database tests call the functions the way the API does, as the `authenticated` role with a user id in the JWT claims. They cover teams and invites, lock rules, team isolation, blocked direct writes, one checkout per team including two simultaneous attempts, snapshot pricing, paying with items changed during checkout, expiry, cancel permissions and reorder. They truncate the app's tables, so run them against a local database only (`DATABASE_URL` defaults to the local stack).

## Project structure

```
src/
  app/                Pages and API route handlers (cart, checkout, orders, team)
  components/         UI by feature: cart, checkout, orders, products, team
  hooks/              Query hooks and useTeamRealtime (Realtime + presence)
  lib/
    api/              Route helpers: auth, validation, error codes
    supabase/         Server, browser and admin clients
    team/             Current user and team lookup
    cart-diff.ts      Snapshot vs. live cart comparison
supabase/
  migrations/         Tables, row level security, functions, Realtime publication
  seed.sql            Product catalog
tests/
  unit/               Pure logic
  db/                 Database functions and policies
docs/screenshots/     Images used in this README
```

## Limitations

- Payment is simulated, and there is no inventory or shipping.
- A user belongs to one team at a time. Joining another team leaves the current one; a personal team left empty is deleted with its history.
- Latency figures above were measured on a single machine and will be higher over the internet.
- Product images are generated illustrations, not real brands.
