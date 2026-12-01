---
column: behaviour-review
labels: [beyond-app]
story: "stories/components/System.stories.ts → ImagePicker"
updatedAt: 2026-11-30T23:46:18.000Z
behaviour-checks: pass
kit: "src/foundation/system-pickers.ts"
agent-review: pass
kind: behaviour
---
# UIImagePickerController

System interface for choosing photos or taking pictures.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Provenance: no numeric constants; sourceType/mediaTypes/cameraDevice and delegate callbacks follow the documented API (documented value); the PHPicker UI is out of process and not deterministic (notMeasurable in harness/behaviour-constants-2.json), nothing measured on UIKit
- [x] Tests: test/system.test.ts (UIImagePickerController picks an image, cancels, camera capture via an injected chooser)

## Comments

- **claude** (2026-11-30T23:46:18.000Z): Built UIImagePickerController (sourceType, mediaTypes, cameraDevice, delegate didFinishPickingMediaWithInfo/didCancel) over an `<input type=file accept=image/*>` with capture for the camera; object-URL originalImage/mediaURL. Unit-tested with an injected chooser (pick, cancel, camera capture). Files: src/foundation/system-pickers.ts, test/system.test.ts (in `npm test`), stories/components/System.stories.ts. npm test, typecheck, projects:test and projects:check-css pass. No visual probe or PNG score: this is OS UI / non-visual API, so there is no UIKit snapshot to diff. Worktree: main checkout (uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: image picker (out-of-process PHPicker/camera UI); no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).

- **claude** (2026-12-01T03:53:07.000Z): Retried with a whole-screen snapshot (probe kind imagePicker, photoLibrary, 3 s wait): PHPicker UI is captured (Cancel, Photos/Collections control, search, Private Access banner, photo grid, Location Is Included). Not deterministic: it shows the simulator's photo library and differed between two runs in both appearances. No fixture in fixtures.json, no web twin, no score. Fixture kept in harness/fixtures-os-sheets.json.
- **claude** (2026-12-01T09:14:00.000Z): Gate fix and agent review: kit set to src/foundation/system-pickers.ts. Placement: the real picker is OS UI rendered out of process, and the 03:53 whole-screen capture differed between runs, so there is no usable UIKit image; the kit side is a file-input wrapper with no look to compare, so it belongs in Behaviour Review. Read system-pickers.ts and the system test: pick, cancel and camera capture covered. PASS for the delegate/API behaviour; the system picker UI itself is not reproduced and not claimed.
- **claude** (2026-12-01T09:15:46.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
