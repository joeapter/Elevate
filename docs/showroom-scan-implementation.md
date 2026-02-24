# Showroom Scan Order Implementation Notes

## Current Repo Structure (Observed)

This repo is a Next.js App Router app with a custom admin and Supabase as the backend.

### Relevant file tree summary

- `src/app/`
- `src/app/rentals/` customer rentals browsing/cart/checkout pages
- `src/app/rentals/item/[slug]/DateSelector.tsx` current date + availability UI logic
- `src/app/api/offline-order/route.ts` existing server route that inserts offline rental requests and sends admin notifications via Resend
- `src/app/admin/` custom admin pages (items, categories, orders, gallery)
- `src/components/admin/items/` admin inventory UI (`ItemsTable`, `ItemModal`)
- `src/lib/supabase-server.ts` server-side Supabase client using SSR cookies + anon key
- `src/lib/supabase-browser.ts` browser-side Supabase client
- `src/lib/admin-auth.ts` reusable admin role helper (checks `profiles.role = 'admin'`)
- `public/logo.png` existing logo asset (usable for PDF)

## Existing Inventory / Reservations / Availability (Inferred from code)

There is no `supabase/` migration history in this repo, so schema details are inferred from current Supabase queries.

### Inventory tables in use

- `items`
  - Used by customer rentals pages (`src/app/rentals/[category]/page.tsx`, `src/app/rentals/item/[slug]/page.tsx`)
  - Used by admin inventory pages (`src/app/admin/items/page.tsx`, `src/components/admin/items/*`)
  - Observed fields used in code:
    - `id`
    - `slug`
    - `name`
    - `category`
    - `quantity`
    - `price`
    - `image_url`
    - `description`
    - `color`
- `item_images`
  - Used by admin item modal for multi-image management
  - Observed fields: `id`, `item_id`, `url`, `sort_order`
- `categories`
  - Used by admin + category browsing pages

### Reservations / bookings tables in use

- `rental_reservations`
  - Used by `src/app/rentals/item/[slug]/DateSelector.tsx`
  - Observed fields read in code:
    - `item_id`
    - `qty_reserved`
    - `event_start`
    - `event_end`
- `rental_cart`
  - Holds customer rental cart selections (not finalized reservations)
  - Used throughout rentals/cart/checkout flow
  - Includes dates and quantity, but current availability check is not enforced server-side here
- `rental_offline_requests`
  - Offline checkout requests submitted by logged-in users
- `order_items`
  - Used by admin order detail page for attaching items to offline requests

### How availability is currently computed

Current rental availability is computed client-side in `src/app/rentals/item/[slug]/DateSelector.tsx`:

1. Fetch all rows from `rental_reservations` for the selected item.
2. Expand the selected event date range with prep/return day offsets.
3. Sum `qty_reserved` for overlapping reservation ranges.
4. Compute `available = totalQty - reservedQty` using `items.quantity`.

Important characteristics:

- Availability is currently UI-side and not transactionally enforced in Postgres for the rentals cart add flow.
- `rental_reservations` is the best existing integration point for stock blocking.
- This showroom feature should reuse `items` and `rental_reservations` rather than introducing a parallel inventory model.

## Existing Admin Routes / Components

### Admin routes observed

- `src/app/admin/page.tsx`
- `src/app/admin/items/page.tsx`
- `src/app/admin/categories/page.tsx`
- `src/app/admin/orders/page.tsx`
- `src/app/admin/orders/[id]/page.tsx`
- `src/app/admin/gallery/upload/page.tsx`

### Admin shell/auth observed

- `src/app/admin/layout.tsx` currently checks for authenticated user (session exists)
- `src/lib/admin-auth.ts` contains a stricter admin role check (`profiles.role === 'admin'`) but is not currently wired into existing pages

## Environment Variables (Observed)

### Defined locally (repo has `.env.local`, no `.env.example` yet)

Observed in code and/or `.env.local` references:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `RESEND_API_KEY`
- `RESEND_FROM`
- `ADMIN_EMAIL`
- `WHATSAPP_TO`
- `CALLMEBOT_WHATSAPP_API_KEY`
- `NEXT_PUBLIC_IG_TOKEN`

### Where env vars are read

- `src/lib/supabase-browser.ts`
- `src/lib/supabase-server.ts`
- `src/app/api/offline-order/route.ts`
- `src/app/supabase-provider.tsx`
- `src/app/gallery/GalleryGrid.tsx`
- `src/app/gallery/InstagramFeed.tsx`

## Proposed Showroom Scan Integration Points

### Database integration (preferred)

- Reuse `public.items` as the source of truth for inventory quantity and display fields.
- Reuse `public.rental_reservations` as the stock blocking table for showroom orders by adding source metadata columns:
  - `source_type` (`'rental' | 'showroom'`)
  - `source_id` (UUID of showroom session/order)
- Add new showroom-specific tables:
  - `showroom_order_sessions`
  - `showroom_order_items`
- Enforce all showroom availability checks and submit/cancel reservation writes in Postgres RPC functions.

### Next.js integration

- Public routes (App Router):
  - `/showroom/start`
  - `/showroom/scan`
  - `/showroom/review`
  - `/showroom/success`
- API routes (App Router route handlers):
  - `/api/showroom/session`
  - `/api/showroom/item`
  - `/api/showroom/add`
  - `/api/showroom/submit`
  - (additional helper endpoint for line qty updates/removal, if needed)
- Admin routes:
  - `/admin/showroom-orders`
  - `/admin/showroom-orders/[id]`

### Email + PDF integration

- Reuse existing `resend` dependency and env pattern.
- Generate PDF server-side with a lightweight PDF library.
- Optional storage upload to Supabase Storage bucket `showroom-orders` and save URL/path on session.

### Security model

- Public showroom users stay anonymous.
- Customer operations use token-scoped RPC functions only (no public raw table listing/select).
- Admin pages use existing auth/session + role helper (`requireAdmin`) for UI access.
- RLS policies allow admin read access to showroom tables while customer flows stay RPC-only.

## Implementation Notes / Assumptions

- Because schema migrations are not present in this repo, the new SQL migration uses additive/conditional changes where possible.
- The migration assumes `public.items` and `public.rental_reservations` exist in the deployed Supabase project and that `items.quantity` is the stock quantity column.
- The showroom scan lookup will use an item barcode/code field added to `items` (`barcode`) and fallback matching on `slug` / `id` to remain compatible with current data until barcodes are populated.
