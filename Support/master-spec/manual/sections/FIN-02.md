# Importing spending from a bank statement

Summary: Read a CSV or Excel statement, check each line and its category, skip what is already booked, save, and undo if needed.
Where: Finances › Import spending

## What it does
**Import spending** saves you typing purchases one by one. You pick a statement file from your bank, check the lines, and save them to your budget. Money out becomes an expense and money in becomes an income. The file is read on your computer and nothing leaves it.

The first row of the file needs a date column and an amount column, or paid out and paid in columns. Dates should look like 31/01/2026 or 2026-01-31.

## How to use it
1. Press **Finances** in the sidebar, then **Import spending**.
2. Under **Bank statement (CSV or Excel)**, choose your file.
3. Check the table of lines: **Date**, **Description**, **Amount**, **Category** and **Skip**.
4. Correct any **Category**. Your category rules fill it in where they match.
5. Tick **Skip** for lines that are not to do with the hobby. Lines marked **Already booked** are ticked for you.
6. Press the save button, which shows how many entries it will add. A message tells you how many were saved and skipped.
7. To reverse an import, find it under **Past imports**, press **Undo** and confirm. The entries it saved are deleted.

## Tips
- A bank statement holds all your spending, so skip everything that is not for the hobby.
- A line is **Already booked** when its date, amount and description match one imported before, or repeat an earlier line in the file. Untick **Skip** if it is a real second payment.
- Check for entries you already typed by hand, or that come from stock prices, so nothing is counted twice.
- Imported entries are not tied to a particular aquarium.
- **Cancel** closes the file without saving anything.

Related: FIN-03, FIN-04, FEAT-53
