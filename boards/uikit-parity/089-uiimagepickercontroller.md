---
column: in-progress
labels: [beyond-app]
story: "stories/components/System.stories.ts → ImagePicker"
updatedAt: 2026-11-30T23:46:18.000Z
---
# UIImagePickerController

System interface for choosing photos or taking pictures.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:46:18.000Z): Built UIImagePickerController (sourceType, mediaTypes, cameraDevice, delegate didFinishPickingMediaWithInfo/didCancel) over an `<input type=file accept=image/*>` with capture for the camera; object-URL originalImage/mediaURL. Unit-tested with an injected chooser (pick, cancel, camera capture). Files: src/foundation/system-pickers.ts, test/system.test.ts (in `npm test`), stories/components/System.stories.ts. npm test, typecheck, projects:test and projects:check-css pass. No visual probe or PNG score: this is OS UI / non-visual API, so there is no UIKit snapshot to diff. Worktree: main checkout (uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: image picker (out-of-process PHPicker/camera UI); no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).

- **claude** (2026-12-01T03:53:07.000Z): Retried with a whole-screen snapshot (probe kind imagePicker, photoLibrary, 3 s wait): PHPicker UI is captured (Cancel, Photos/Collections control, search, Private Access banner, photo grid, Location Is Included). Not deterministic: it shows the simulator's photo library and differed between two runs in both appearances. No fixture in fixtures.json, no web twin, no score. Fixture kept in harness/fixtures-os-sheets.json.
