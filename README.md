# Bite Log: a quick calorie log for iPhone

A minimal web app you add to your iPhone home screen. Tap the mic or type what you ate or did, and it works out the calories against a **1,600 cal daily limit**.

- **Food:** "2 eggs and toast with butter", "200g chicken breast and a cup of rice", "large pizza slice and a diet coke". It knows ~250 common foods, portions (g, oz, cups, tbsp, slices, handfuls) and sizes (small, large, double).
- **Exercise:** "ran 3 miles", "walked 45 minutes", "3 sets of 15 pushups", "10,000 steps", "an hour of yoga". Calories burned use your body weight (set it in ⚙︎).
- **Remaining** = 1,600 − eaten + burned. The ring turns amber near the limit and red when you're over.
- **Unknown foods** are looked up on Open Food Facts. If there's no match, it asks you for the calories once and remembers them.
- You can also give the calories yourself: "burrito 800 calories".
- Tap any entry to fix the calories or delete it. Use ‹ › to see earlier days.
- Your data stays on your phone (browser storage). There's no account and no server.

## Put it on your iPhone

1. Turn on GitHub Pages: repo **Settings → Pages**, deploy from your branch (root folder), then open `https://oscargines1.github.io/Diet-lOG/`.
2. Open that URL in **Safari**, tap **Share → Add to Home Screen**. It opens full screen like an app and works offline.

## One-tap voice logging from a real widget (Shortcuts)

iOS doesn't let web apps become home-screen widgets, but a Shortcut can:

1. Open **Shortcuts** and tap **+**.
2. Add **Dictate Text**.
3. Add **URL** and set it to `https://oscargines1.github.io/Diet-lOG/?add=` followed by the *Dictated Text* variable.
4. Add **Open URLs**.
5. Name it "Log food" and pick an icon.
6. Long-press the home screen, tap **+**, choose **Shortcuts** and add the widget. You can also assign the shortcut to the **Action Button** or a **Lock Screen** widget.

Tap it, say "a turkey sandwich and an apple", and Bite Log opens with the food already logged and your remaining calories shown.

For typing instead, point a shortcut or bookmark at `https://oscargines1.github.io/Diet-lOG/?type`. It opens with the text box focused.

## Notes

- Calorie values are typical averages, so treat them as estimates. Exercise uses standard MET values, and those figures are gross calories burned.
- The in-app mic uses Safari's speech recognition. If it isn't available, which can happen in home-screen mode on some iOS versions, use the 🎤 key on the iPhone keyboard. It works the same way.
