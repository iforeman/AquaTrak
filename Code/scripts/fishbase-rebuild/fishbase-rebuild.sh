#!/bin/bash
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
HERE="$(cd "$(dirname "$0")" && pwd)"
DATA="${FISHBASE_DIR:-$HOME/fishbase}"
CONF="$DATA/config"
HF=https://huggingface.co/datasets/cboettig/fishbase
LOG="$DATA/rebuild.log"
GUIDE_VERSION=2

is_repo() { [ -f "$1/Code/scripts/build-hardness.py" ] && [ -f "$1/Code/src/data/vendor/fish.json" ]; }
find_repo() {
  local d="${1:-}"
  while [ -n "$d" ] && [ "$d" != "/" ]; do is_repo "$d" && { echo "$d"; return; }; d="$(dirname "$d")"; done
  d="$(sed -n 's/^repo=//p' "$CONF" 2>/dev/null)"; is_repo "${d:-/nonexistent}" && echo "$d" || true
}
REPO="${AQUATRAK_REPO:-$(find_repo "$HERE")}"
HARD="$REPO/Code/src/data/aquadex/hardness.json"
LIST="$REPO/Code/src/data/aquadex/hardness-list.md"
need_repo() { is_repo "$REPO" || { echo "The AquaTrak repo wasn't found. Open the app from the repo's Code/tools folder, or choose the repo when it asks." >&2; exit 3; }; }

TOOLS="curl:curl git:git python3:python node:node npx:node duckdb:duckdb"
works() { "$1" --version >/dev/null 2>&1; }

versions_online() {
  local fb slb
  fb="$(curl -sf --max-time 20 "https://huggingface.co/api/datasets/cboettig/fishbase/tree/main/data/fb" | grep -oE '"data/fb/v[0-9]+\.[0-9]+"' | grep -oE 'v[0-9.]+')" || true
  slb="$(curl -sf --max-time 20 "https://huggingface.co/api/datasets/cboettig/fishbase/tree/main/data/slb" | grep -oE '"data/slb/v[0-9]+\.[0-9]+"' | grep -oE 'v[0-9.]+')" || true
  comm -12 <(sort <<<"$fb") <(sort <<<"$slb") | grep . | sort -t. -k1.2n -k2n || true
}
built_from() { grep -oE 'SeaLifeBase v[0-9]+\.[0-9]+' "$HARD" 2>/dev/null | grep -oE 'v[0-9.]+' || echo "unknown"; }
local_versions() {
  for d in "$DATA"/v*/; do
    [ -f "$d/species.csv" ] && [ -f "$d/slb_stocks.csv" ] && basename "$d"
  done 2>/dev/null | sort -t. -k1.2n -k2n || true
}
recorded() { python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1])).get("inputs", {}).get(sys.argv[2], ""))' "$HARD" "$1" 2>/dev/null || true; }
fingerprint_catalogue() { cat "$REPO/Code/src/data/vendor/fish.json" "$REPO/Code/src/data/aquadex/invertebrates.json" | shasum -a 256 | cut -c1-16; }
fingerprint_rules() { shasum -a 256 "$REPO/Code/scripts/build-hardness.py" | cut -c1-16; }
diff_species() {
  python3 -I -c '
import json, sys
a = json.load(open(sys.argv[1]))["species"]; b = json.load(open(sys.argv[2]))["species"]
for k in sorted(set(a) | set(b)):
    if a.get(k) != b.get(k):
        f = lambda r: "none" if not r else "GH %s-%s (%s)" % (r.get("ghMin", "?"), r.get("ghMax", "?"), r.get("ghSource", "?"))
        print("%s: %s -> %s" % (k.replace("aquadex:", ""), f(a.get(k)), f(b.get(k))))' "$1" "$2"
}
verify() {
  python3 -I - "$REPO/Code/src/data/vendor/fish.json" "$REPO/Code/src/data/aquadex/invertebrates.json" "$HARD" <<'PY'
import json, sys
fish, inv, hard = (json.load(open(p)) for p in sys.argv[1:4])
H = hard["species"]; bad = []
def check(name, gh, kh):
    for lab, r, hi in (("GH", gh, 40), ("KH", kh, 20)):
        if not r or r[0] is None or r[1] is None: bad.append(f"{name}: no {lab}"); continue
        lo_, hi_ = r
        reef = lab == "GH" and (lo_, hi_) == (345, 375)
        if lo_ > hi_: bad.append(f"{name}: {lab} {lo_}-{hi_} is reversed")
        elif not reef and (lo_ < 0 or hi_ > hi): bad.append(f"{name}: {lab} {lo_}-{hi_} is out of range")
for f in fish:
    if f.get("isJoke"): continue
    r = H.get(f["name"], {})  # the app looks records up by name (two differ from "species")
    check(f["name"], (r.get("ghMin"), r.get("ghMax")), (r.get("khMin"), r.get("khMax")))
for i in inv:
    r = H.get("aquadex:" + i["slug"], {})
    gh = (i["ghMin"], i["ghMax"]) if i["ghMin"] is not None and i["ghMax"] is not None else (r.get("ghMin"), r.get("ghMax"))
    kh = (i["khMin"], i["khMax"]) if i["khMin"] is not None and i["khMax"] is not None else (r.get("khMin"), r.get("khMax"))
    check(i["commonName"], gh, kh)
print("\n".join(bad) if bad else "OK")
PY
}

cmd="${1:-status}"
case "$cmd" in
  setup)
    mkdir -p "$DATA/Docs"
    [ -d "$HERE/docs" ] && cp -R "$HERE/docs/." "$DATA/Docs/"
    echo "$DATA" ;;

  missing)
    if ! command -v brew >/dev/null; then echo homebrew; fi
    for t in $TOOLS; do works "${t%%:*}" || echo "${t##*:}"; done | awk '!seen[$0]++'
    if is_repo "$REPO" && [ ! -d "$REPO/Code/node_modules" ]; then echo "npm-packages"; fi ;;

  install)
    { echo; echo "##### $(date '+%Y-%m-%d %H:%M') install"; } >>"$LOG"
    command -v brew >/dev/null || { echo "Homebrew isn't installed; the app opens its installer in Terminal." >&2; exit 4; }
    pkgs="$("$0" missing | grep -vE '^(homebrew|npm-packages)$' || true)"
    [ -z "$pkgs" ] || brew install $pkgs >>"$LOG" 2>&1
    if is_repo "$REPO" && [ ! -d "$REPO/Code/node_modules" ]; then (cd "$REPO/Code" && npm install >>"$LOG" 2>&1); fi
    left="$("$0" missing)"
    if [ -n "$left" ]; then echo "Still missing: $(echo $left). See ~/fishbase/rebuild.log." >&2; exit 5; fi
    echo "Installed: ${pkgs:-nothing needed}" ;;

  repo)
    r="${AQUATRAK_REPO:-$(find_repo "${2:-$HERE}")}"; echo "$r" ;;

  set-repo)
    is_repo "${2:-}" || { echo "That folder isn't the AquaTrak repo (no Code/scripts/build-hardness.py)." >&2; exit 3; }
    mkdir -p "$DATA"; grep -v '^repo=' "$CONF" 2>/dev/null >"$CONF.tmp" || true; echo "repo=$2" >>"$CONF.tmp"; mv "$CONF.tmp" "$CONF"
    echo "$2" ;;

  newest)
    versions_online | tail -1 ;;

  reasons)
    need_repo; newest="$(versions_online | tail -1)"; built="$(built_from)"
    if [ -z "$(local_versions)" ] && [ -n "$newest" ]; then
      echo "first-download: No FishBase release on this Mac yet: download $newest and build from it."
    elif [ -n "$newest" ] && [ "$newest" != "$built" ]; then
      echo "update: A newer release is out: $newest (AquaTrak's data is from $built)."
    fi
    c="$(recorded catalogue)"; r="$(recorded rules)"
    if [ -z "$c" ]; then echo "catalogue: The data doesn't record which catalogue it was built from: rebuild once to record it."
    elif [ "$c" != "$(fingerprint_catalogue)" ]; then echo "catalogue: Fish or invertebrates in the catalogue have changed since the last build."; fi
    if [ -n "$r" ] && [ "$r" != "$(fingerprint_rules)" ]; then echo "rules: The build rules (build-hardness.py) have changed since the last build."; fi
    v="$(verify)"; [ "$v" = OK ] || echo "verify: $(wc -l <<<"$v" | tr -d ' ') hardness ranges look wrong (missing, reversed or out of range)." ;;

  verify)
    need_repo; verify ;;

  status)
    need_repo; newest="$(versions_online | tail -1)"; here="$(local_versions | tr '\n' ' ')"
    echo "AquaTrak hardness data built from:  $(built_from)"
    echo "Downloaded on this Mac:  ${here:-none}"
    echo "Newest on FishBase:  ${newest:-(offline: could not reach Hugging Face)}"
    echo
    reasons="$("$0" reasons | sed 's/^[a-z-]*: /• /')"
    if [ -n "$reasons" ]; then echo "Rebuild needed:"; echo "$reasons"
    elif [ -z "$newest" ]; then echo "Can't check for a newer release while offline."
    else echo "Up to date: no rebuild needed."; fi ;;

  check)
    need_repo; problems=()
    left="$("$0" missing)"; [ -z "$left" ] || problems+=("Not installed yet: $(echo $left). The app installs them first.")
    if [ -n "$(git -C "$REPO" status --porcelain -- "$HARD" "$LIST" 2>/dev/null)" ]; then
      problems+=("The last rebuild isn't committed yet. Review it, then commit or discard it in the repo before rebuilding again.")
    fi
    curl -sf --max-time 20 -o /dev/null "https://huggingface.co/api/datasets/cboettig/fishbase" || problems+=("Hugging Face can't be reached. Check the internet connection.")
    free_mb=$(( $(df -k "$DATA" | awk 'NR==2 {print $4}') / 1024 ))
    [ "$free_mb" -ge 500 ] || problems+=("Less than 500 MB free in $DATA (a release needs about 250 MB).")
    if [ ${#problems[@]} -eq 0 ]; then echo OK; else printf '%s\n' "${problems[@]}"; fi ;;

  download)
    v="${2:?release, e.g. v25.04}"; mkdir -p "$DATA/$v"; cd "$DATA/$v"
    for t in species stocks synonyms; do
      for db in fb slb; do
        out="$t.csv"; [ "$db" = slb ] && out="slb_$t.csv"
        [ -s "$out" ] && continue
        curl -sfL -o "$db-$t.parquet" "$HF/resolve/main/data/$db/$v/parquet/$t.parquet"
        duckdb -no-agent -c "COPY (FROM '$db-$t.parquet') TO '$out.part' (FORMAT csv)" && mv "$out.part" "$out"
        rm -f "$db-$t.parquet"
      done
    done
    echo "$v is in $DATA/$v" ;;

  build)
    need_repo; v="${2:?release, e.g. v25.04}"; [ -f "$DATA/$v/species.csv" ] || "$0" download "$v" >/dev/null
    cd "$REPO/Code"
    { echo; echo "##### $(date '+%Y-%m-%d %H:%M') build $v"; } >>"$LOG"
    before="$(mktemp)"; cp "$HARD" "$before"
    python3 -I scripts/build-hardness.py "$DATA/$v" >>"$LOG" 2>&1
    diff_species "$before" "$HARD" >"$DATA/last-changes.txt"; rm -f "$before"
    changed=$(wc -l <"$DATA/last-changes.txt" | tr -d ' ')
    cat "$DATA/last-changes.txt" >>"$LOG"
    if npx vitest run src/lib/aquadex >>"$LOG" 2>&1; then tests="Aquadex tests: passed."; else tests="Aquadex tests: FAILED. See the manual, \"When the tests fail\"."; fi
    v2="$(verify)"
    if [ "$v2" = OK ]; then checks="Range check: every species has a sensible GH and KH."
    else checks="Range check: $(wc -l <<<"$v2" | tr -d ' ') ranges still look wrong (listed in the log)."; echo "$v2" >>"$LOG"; fi
    echo "Rebuilt from $v: $changed species changed."
    echo "$tests"; echo "$checks"
    if [ "$changed" -gt 0 ]; then
      echo; echo "First changes:"; head -8 "$DATA/last-changes.txt"
      [ "$changed" -gt 8 ] && echo "…and $((changed - 8)) more (all in ~/fishbase/last-changes.txt)"
    fi
    echo; echo "Nothing is committed. Next: review, commit and sync in the repo, then rebuild AquaTrak." ;;

  changes)
    need_repo; cur="$(mktemp)"; git -C "$REPO" show "HEAD:Code/src/data/aquadex/hardness.json" >"$cur"
    out="$(diff_species "$cur" "$HARD")"; rm -f "$cur"
    echo "${out:-No uncommitted hardness changes.}" ;;

  guide)
    f="$DATA/.guide-read"
    if [ "${2:-}" = seen ]; then mkdir -p "$DATA"; echo "$GUIDE_VERSION" >"$f"; echo yes
    elif [ "$(cat "$f" 2>/dev/null)" = "$GUIDE_VERSION" ]; then echo yes; else echo no; fi ;;

  install-app)
    need_repo; src="$REPO/Code/scripts/fishbase-rebuild"; app="$REPO/Code/tools/FishBase Rebuild.app"; tmp="$(mktemp -d)"
    mkdir -p "$REPO/Code/tools"; rm -rf "$app"
    osacompile -o "$app" "$src/app.applescript"
    res="$app/Contents/Resources"
    cp "$src/fishbase-rebuild.sh" "$res/"; chmod +x "$res/fishbase-rebuild.sh"
    mkdir -p "$res/docs"; cp "$src"/docs/* "$res/docs/"
    magick "$src/icon-source.jpg" -resize 824x824 \
      \( -size 824x824 xc:black -fill white -draw "roundrectangle 0,0 823,823 150,150" \) -alpha off \
      -compose CopyOpacity -composite -compose over -background none -gravity center -extent 1024x1024 "$tmp/icon.png"
    mkdir "$tmp/i.iconset"
    for s in 16 32 128 256 512; do
      magick "$tmp/icon.png" -resize ${s}x${s} "$tmp/i.iconset/icon_${s}x${s}.png"
      magick "$tmp/icon.png" -resize $((s * 2))x$((s * 2)) "$tmp/i.iconset/icon_${s}x${s}@2x.png"
    done
    iconutil -c icns -o "$res/applet.icns" "$tmp/i.iconset"
    magick "$tmp/icon.png" -resize 256x256 "$res/docs/icon.png"
    rm -f "$res/Assets.car"
    codesign --force --sign - "$app" 2>/dev/null
    touch "$app"; rm -rf "$tmp"
    mkdir -p "$DATA"; rm -rf "$DATA/FishBase Rebuild.app"; ln -s "$app" "$DATA/FishBase Rebuild.app"
    echo "$app" ;;

  *) sed -n 2,19p "$0"; exit 1 ;;
esac
