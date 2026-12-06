# AquaTrak icons: how to rebuild them

Sources:
- `aquatrak-icon.svg`: the desktop icon, a rounded tile with a margin and shadow (macOS, Windows, Linux).
- `aquatrak-icon-mobile.svg`: the same design full bleed, because iOS and Android cut their own shape.
- `original-centre.jpg`: the tank artwork both SVGs show through the porthole.

Render each SVG to a 1024 px PNG next to it. Inkscape works, or headless Chrome:
`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --default-background-color=00000000 --window-size=1024,1024 --screenshot=out.png file://$PWD/aquatrak-icon.svg`.
Flatten the mobile PNG with `magick aquatrak-icon-mobile.png -alpha off aquatrak-icon-mobile.png`.

Then, from `app/`:
1. `npx tauri icon src-tauri/icons/source/aquatrak-icon.png` builds icon.icns, icon.ico, the Windows Store logos and the PNGs.
   Delete the android/ and ios/ folders it adds.
2. `npx tauri icon src-tauri/icons/source/aquatrak-icon-mobile.png -o /tmp/mob`, then copy its android/ and ios/
   into src-tauri/icons/.
3. Add the extra Linux sizes:
   `for n in 16 24 48 256 512 1024; do magick src-tauri/icons/source/aquatrak-icon.png -resize ${n}x${n} PNG32:src-tauri/icons/${n}x${n}.png; done`
4. Shrink the Android adaptive foreground to 88%, so the ring stays inside the round mask:
   for each density (mdpi 108, hdpi 162, xhdpi 216, xxhdpi 324, xxxhdpi 432 px), run
   `magick src-tauri/icons/source/aquatrak-icon-mobile.png -resize <88% of n> -background none -gravity center -extent <n>x<n> PNG32:src-tauri/icons/android/mipmap-<density>/ic_launcher_foreground.png`.
   Set `ic_launcher_background` in android/values/ic_launcher_background.xml to #083A5C.
5. Remove the alpha channel from the iOS icons, because the App Store rejects it:
   `magick <f> -background '#083a5c' -alpha remove -alpha off PNG24:<f>`.
6. `cp src-tauri/icons/64x64.png public/favicon.png`, then run `npx vitest run src/appIcon.test.ts`.

When the iOS and Android projects are created (`npx tauri ios init` or `npx tauri android init`), copy these sets in:
- ios/ goes into the Xcode project's Assets.xcassets/AppIcon.appiconset.
- android/ goes into gen/android/app/src/main/res.
