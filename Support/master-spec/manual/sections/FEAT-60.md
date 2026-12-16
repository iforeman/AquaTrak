# Photo features and the on-device vision model

Summary: Features that read photos use a model that runs on your own device, and the app asks once for your agreement before using it.
Where: Settings › General › Vision model

## What it does
Some AquaTrak features look at a photo, such as identifying a species, reading a test strip, scanning a tank, diagnosing a fish or reading a photo of an invoice with **Read with AI**. They use a vision model that runs on your own device. Photos and readings leave the app only to reach that local model; nothing is sent to a server.

Because the answers are guesses, the app asks for your agreement before the first photo is analysed. The window is headed **Use the on-device vision model?**

## How to use it
1. Start any feature that analyses a photo, such as Diagnose.
2. When the window appears, read it, then press **I understand** to carry on. Your photo is analysed.
3. Press **Not now** if you would rather not. The photo is not analysed, and the app tells you so.
4. To choose which model to use, open Settings and, on the **General** tab, find **Vision model** in the **AI** card. Type a model name, or leave it blank to use the app's default.

## Tips
- Answers from the model are guesses. Check them before you act, especially anything about health or treatment.
- If you press **Not now**, you will be asked again the next time you use a photo feature.
- Leave **Vision model** blank unless you know which model you have installed on your device.
- If a photo feature reports an error, check that the model is installed and running, then try again.
- Photo features are optional. Everything else in AquaTrak works without them.

Related: FEAT-45, FEAT-55, FIN-05
