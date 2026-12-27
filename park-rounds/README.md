# Park rounds

An Expo app for playground inspections that works without signal. Answers are saved on the phone first and sent to the office once each. If both sides changed the same item, the inspector sees both versions and picks. [Try it](https://jvictormaynard.github.io/demos/park-rounds/).

It's a sample. The parks are invented, and the office is simulated on the device, in `src/office.ts`.

| File | What |
|---|---|
| `src/sync.ts` | The queue, lost answers, clashes and news from the office. No screen and no network |
| `src/office.ts` | The rules a server would follow: the same change twice counts once, and an old version doesn't overwrite a new one |
| `App.tsx` | The screens |
| `test/sync.test.ts` | 12 tests, one of them with a thousand random days |

    npm install
    npm test
    npm start        # opens Expo; press w for the web, or open it in Expo Go
    npm run web      # builds the folder web/

Built with Expo SDK 58. I tested the web version in a browser. The JavaScript bundles for iOS and Android build, and I haven't run them on a device.

For real use it needs a login, a server with a database, and a decision about photos, which are too big to queue the same way.
