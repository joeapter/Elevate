# Showroom Scan Manual QA Checklist

## Preconditions

- Supabase migration `supabase/migrations/202602240001_showroom_scan_orders.sql` has been applied.
- At least one `items` row has inventory (`quantity > 0`) and a populated `barcode` value.
- Site is served over HTTPS on mobile devices (camera access requirement on iPhone Safari / Android Chrome; localhost is the common exception).
- Resend env vars are configured if email delivery is being tested.

## Core Flow

1. Open `/showroom/start` on mobile.
2. Enter valid name, phone, optional email, and a future event date.
3. Submit and confirm redirect to `/showroom/scan?token=...`.
4. Refresh the page and confirm token persists (URL token and/or `sessionStorage` recovery).

## Scanning Behavior

1. Tap `Start Camera` and allow permission.
2. Scan a valid item barcode.
3. Confirm item card appears with name/code/image and `available` quantity.
4. Tap `Add to Order` and confirm success toast and return to scan mode.
5. Keep the same barcode in frame and confirm duplicate debounce prevents multiple immediate adds.
6. Tap `Stop` and confirm camera stream stops cleanly.
7. Deny camera permission and confirm manual code entry remains usable.

## Unavailable / Error Cases

1. Scan an unknown barcode.
2. Confirm API returns `ITEM_NOT_FOUND` and UI shows a failure toast without exposing extra private item data.
3. Reduce available stock (or use a fully reserved item) and scan it.
4. Confirm unavailable toast and scanner resumes.
5. Expire a draft session (set event date in past in DB) and try add/submit.
6. Confirm `SESSION_EXPIRED` behavior from API and clear UI messaging.

## Quantity Edge Cases

1. Add an item with qty `1`, then add the same item again via scan.
2. Confirm quantities accumulate in the draft session (current implementation uses additive upsert on scan adds).
3. In `/showroom/review`, set qty to a larger valid number and confirm update succeeds.
4. Set qty to `0` and confirm the line is removed.
5. Attempt to exceed available quantity and confirm `INSUFFICIENT_QTY` error.

## Submit / Reservation Safety

1. Submit a populated showroom order from `/showroom/review`.
2. Confirm success screen shows an order reference.
3. Verify `showroom_order_sessions.status = submitted` and `submitted_at` is set.
4. Verify `rental_reservations` rows were inserted with:
   - `source_type = 'showroom'`
   - `source_id = showroom_order_sessions.id`
   - `event_start = event_end = event_date`
5. Confirm repeat submit attempts do not double-reserve stock.

## Concurrent Submit Collision

1. Create two draft showroom sessions for the same event date.
2. Add overlapping quantities for the same item so only one order can be fulfilled.
3. Submit both sessions concurrently (two devices/tabs).
4. Confirm one submit succeeds and the other returns `UNAVAILABLE` or `INSUFFICIENT_QTY`.
5. Confirm total reserved quantity in `rental_reservations` never exceeds `items.quantity`.

## Admin Showroom Orders

1. Open `/admin/showroom-orders` as an admin user.
2. Confirm list loads with created date, event date, customer, item counts, status, reference.
3. Test filters (status and date range) and confirm results update.
4. Open an order detail page and confirm customer info, line items, reservation summary, and export PDF link.
5. Use `Export PDF` and confirm a valid PDF downloads.

## Admin Cancel Releases Stock

1. Open a submitted showroom order in admin detail.
2. Click `Cancel Order`.
3. Confirm session status becomes `canceled`.
4. Confirm only that order’s reservation rows are deleted from `rental_reservations` (`source_type='showroom'`, matching `source_id`).
5. Re-check item availability for the event date and confirm stock was released.

## Email + PDF

1. Submit an order with a customer email present.
2. Confirm customer email is sent with PDF attachment.
3. Confirm admin notification email is sent.
4. If `SHOWROOM_PDF_BUCKET` + `SUPABASE_SERVICE_ROLE_KEY` are configured, confirm PDF upload and `pdf_public_url` are saved on the session.

## Notes

- The repo currently has no automated test harness configured for this feature; this checklist is the required QA baseline.
