# Stage-1 discovery request — S01 Google Sheets operational workbook

**Status: drafted — to be approved and sent by the owner.** Stage 1 = structure and counts only. No personal
data leaves the workbook in this stage.

**To:** owner of the operational workbook(s) — **Approved by:** Mostafa Hasseib, date: ____

Please send, for each workbook used in operations:

1. Workbook name, who edits it, since when it is used, whether older copies/years exist.
2. For each tab: tab name; header row (column names only); number of data rows; first and last date in the
   main date column; which columns contain formulas; whether rows are ever deleted or moved to other tabs.
3. For code-like columns only (status, currency, channel, service type, payment method, vehicle type): the list
   of distinct values with counts. Not for names, phones, e-mails, hotels, notes or passport columns.
4. Which tab is used day to day for each domain: MASTER_BOOKINGS, ARRIVALS, DEPARTURES, TOURS, ACTIVITIES,
   CLIENTS, DRIVERS, SUPPLIERS, CHANNELS, PAYMENTS, REVENUE, FOLLOW_UP — and whether its numbers are typed in
   or copied/calculated from another tab.
5. Time: are pickup and flight times local Egypt time? Are created/updated timestamps added by a tool (which zone)?
6. Money: is the currency written in each row, or is a whole tab in one currency (which one, since when)?

Easiest way: download each tab as CSV and run the PII-free profiler on your own computer
(`packages/migration-kit`, command `profile`), then send only its output after reading it. The profiler prints
headers, row counts, date ranges and distinct values of code-like columns only.

Transfer through the approved encrypted channel only. Data residency for migrated data: Germany / EU (OD-24).
