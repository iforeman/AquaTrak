# FishBase Rebuild: keeping the hardness data current

Summary: A separate Mac helper that remakes the Aquadex's bundled water-hardness ranges from the newest FishBase release.

## What it is
FishBase Rebuild is not a screen inside AquaTrak. It is a small Mac app that comes with the AquaTrak project, at `app/tools/FishBase Rebuild.app`, with a link to it in the `~/fishbase` folder. It remakes the file behind the general hardness (GH) and carbonate hardness (KH) ranges on the bundled fish and invertebrate pages of the Aquadex. AquaTrak never needs it in order to run.

It changes only the species reference data in the project, never your tanks or readings. It does not touch species you added yourself under My species: type their GH and KH into the species form. Unlike AquaTrak, it needs the internet, because it downloads the data.

## What it checks
Each time it opens, it sets itself up, finds the project and offers to install anything missing. It then looks for a reason to rebuild.

- "Up to date: no rebuild needed": do nothing. "Rebuild anyway" is for a range that still looks wrong.
- "No FishBase release on this Mac yet": press "Download and build" (about 40 MB to download).
- "A newer release is out": press "Update to vX.Y".
- "The catalogue has changed", "The build rules have changed" or "Hardness ranges look wrong": press "Rebuild".

Good times to open it are after installing or updating AquaTrak, after changing the species catalogue, and every few months.

## Running a rebuild
1. Open the app. The first time, read its guide and press "I've read it". Choose the project folder if asked.
2. Install anything it lists as missing. Without Homebrew, it opens Homebrew's installer in Terminal; open the app again when that finishes.
3. Commit or discard any earlier rebuild, if you have not already.
4. Read the status, press the button for it, then confirm the order of work. Nothing happens until you do.
5. Let it download, rebuild and test. Do not edit the data files meanwhile. The rebuild takes about a minute once the download is done.
6. Read the result: how many species changed and whether the tests passed. "All changes" opens the full list, also saved as `~/fishbase/last-changes.txt`.
7. Look for species that have lost their own FishBase range, or large jumps in a familiar species.
8. If you are happy, commit and sync the two data files, `app/src/data/aquadex/hardness.json` and `reverse-engineering/23-issues-04-hardness.md`. If not, discard the changes.
9. Rebuild or restart AquaTrak to see the new ranges.

## If it is blocked
- "Not installed yet": open the app again and press "Install".
- "The last rebuild isn't committed yet": commit it, or discard it with `git checkout -- app/src/data/aquadex/hardness.json reverse-engineering/23-issues-04-hardness.md`.
- "Hugging Face can't be reached": check your connection and try later.
- Less than 500 MB free: free some space, or delete an old release folder in `~/fishbase`.
- "Rebuild failed": the connection often dropped during the download. The end of `~/fishbase/rebuild.log` says what failed. Delete the half-downloaded release folder, discard any changed data files, and try again.

## When the tests fail
A few tests expect particular values, which a new release can move. The log names the test. If the new value is genuine FishBase data, the test can be updated and committed with the data. If a species has lost its range, check whether it was renamed and report it. If a range is missing or out of bounds, do not commit: discard the rebuild.

The helper's own quick help and full manual are copied into `~/fishbase/Docs`.

Related: FEAT-31, FEAT-32
