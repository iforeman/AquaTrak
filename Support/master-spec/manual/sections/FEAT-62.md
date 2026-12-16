# How your data is kept reliable

Summary: AquaTrak looks after its own database in the background, so saves are fast and safe, and a failed save never leaves half your data changed.
Where: Settings › General › Compact after backup

## What it does
Everything you enter is kept in a database on your device. AquaTrak sets that database up for speed and safety each time the app starts, and it runs a short tidy-up in the background about once an hour. You do not have to do anything for this to happen.

When one action needs several changes at once, such as restoring a backup, the app applies them together as a single step. If any part fails, the whole step is undone, so your existing data is never left half changed.

## How to use it
1. Use the app as normal. The set-up and the hourly upkeep run by themselves.
2. If you want to shrink the database after a backup, open Settings and tick **Compact after backup** under **Backup & Restore**.
3. Press **Export Data**. After the file is saved, the app tidies the database and shows how much space was freed.

## Tips
- Nothing here appears on screen. If the app opens and your tanks are there, it is working.
- A failed restore or import tells you it failed and leaves your current data as it was.
- It is safe to close the app at any time. Completed saves are kept.
- Compacting is optional, and it only reclaims unused space. It never removes your records.
- Keep your own backups too. This tuning protects against a failed save, not against losing the device.

Related: FEAT-57, APP-03
