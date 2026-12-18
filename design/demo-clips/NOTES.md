# Vecto demo clips

Recorded 17 December 2026 from v0.1.0 with its sample data, on a throwaway copy of the dev site (now deleted).
1440x900, 25 fps, light theme, raw WebM (VP9), no sound, no cursor.

| File | Length | Load |
|---|---|---|
| load-management.webm | 8.3 s | creates L-13734 for Bluewater Beverages |
| tendering-dispatch.webm | 9.6 s | L-13728, Northwind Grocers, to Great Plains Trucking |
| billing.webm | 9.6 s | L-13715, Prairie Pet Foods, carrier Coastline Carriers |

## Where the app differs from the brief
- **Tendered to Dispatched isn't one step.** The carrier's acceptance is recorded first, so the clip shows
  Tendered, Confirmed, Dispatched. No driver or vehicle is assigned.
- **Comparing carriers:** five are listed with compliance and lane history, but only Great Plains has a past offer and
  margin on this lane. The others show a dash.
- **Invoices are saved as drafts**, so both show "Draft" while the load shows "Invoiced". The load becomes Invoiced
  with the customer invoice, before the carrier bill. Vecto calls the carrier invoice "Carrier Bill".
- **After saving a new load**, Vecto opens its preview panel beside the list. The new load is the top row.
- **Clips 2 and 3 start with the load already open**, to stay within 10 seconds.

## Changed for the recording only
- Success toasts and tooltips are hidden by the script.
- On the copy, the test login (Demo Dispatcher) was also given finance roles, which creating invoices needs.
- On the copy, the sample data was reloaded so its dates are current, and leftover test records were removed.

## Record again
Use a throwaway copy: the script creates a load, a tender and invoices. Restore the copy before each run.

    npm install && npx playwright install ffmpeg     # also needs Google Chrome
    BASE_URL=http://<copy>:<port> VECTO_USER=<login> VECTO_PASSWORD_FILE=<file> node record.mjs [clip ...]

Set TENDER_LOAD (Quoting), BILLING_LOAD (Delivered) and PICKUP_DATE (this month) to match the copy's data.
DRY=1 saves a screenshot of each step instead of a video.
