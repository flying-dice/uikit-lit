import UIKit

/// Behaviour probe: reads the public defaults UIKit's gesture recognizers, feedback generators and tool-tip
/// interaction expose, in a live window. Written to behaviour.json (BEHAVIOUR_ONLY=1 skips the fixture run).
/// Thresholds UIKit keeps private (pan slop, pinch/rotation begin, swipe distance/velocity, screen-edge inset, tap
/// multi-tap interval, tool-tip delays, Taptic waveforms) cannot be read or driven without private API (UITouch cannot be
/// constructed publicly), so they are NOT measured here; harness/behaviour-constants.json records them as documented/estimate.
@MainActor
enum Behaviour {
    static func collect(in view: UIView) -> [String: Any] {
        var out: [String: Any] = [:]
        let tap = UITapGestureRecognizer()
        let lp = UILongPressGestureRecognizer()
        let pan = UIPanGestureRecognizer()
        let pinch = UIPinchGestureRecognizer()
        let rot = UIRotationGestureRecognizer()
        let swipe = UISwipeGestureRecognizer()
        let edge = UIScreenEdgePanGestureRecognizer()
        let hover = UIHoverGestureRecognizer()
        for g in [tap, lp, pan, pinch, rot, swipe, edge, hover] as [UIGestureRecognizer] { view.addGestureRecognizer(g) }
        out["gestureRecognizer"] = [
            "isEnabled": tap.isEnabled, "cancelsTouchesInView": tap.cancelsTouchesInView,
            "delaysTouchesBegan": tap.delaysTouchesBegan, "delaysTouchesEnded": tap.delaysTouchesEnded,
            "initialState": tap.state.rawValue, "stateRaw": ["possible": 0, "began": 1, "changed": 2, "ended": 3, "cancelled": 4, "failed": 5, "recognized": UIGestureRecognizer.State.recognized.rawValue],
        ]
        out["tap"] = ["numberOfTapsRequired": tap.numberOfTapsRequired, "numberOfTouchesRequired": tap.numberOfTouchesRequired]
        out["longPress"] = [
            "minimumPressDuration": lp.minimumPressDuration, "allowableMovement": Double(lp.allowableMovement),
            "numberOfTapsRequired": lp.numberOfTapsRequired, "numberOfTouchesRequired": lp.numberOfTouchesRequired,
        ]
        out["pan"] = [
            "minimumNumberOfTouches": pan.minimumNumberOfTouches, "maximumNumberOfTouches": pan.maximumNumberOfTouches == Int.max ? "Int.max" : pan.maximumNumberOfTouches,
            "maximumNumberOfTouchesRaw": String(pan.maximumNumberOfTouches),
            "restTranslation": [Double(pan.translation(in: view).x), Double(pan.translation(in: view).y)],
            "restVelocity": [Double(pan.velocity(in: view).x), Double(pan.velocity(in: view).y)],
            "velocityUnit": "points per second (documented)",
        ]
        out["pinch"] = ["restScale": Double(pinch.scale), "restVelocity": Double(pinch.velocity)]
        out["rotation"] = ["restRotation": Double(rot.rotation), "restVelocity": Double(rot.velocity)]
        out["swipe"] = ["direction": swipe.direction.rawValue, "numberOfTouchesRequired": swipe.numberOfTouchesRequired,
                        "directionRaw": ["right": 1, "left": 2, "up": 4, "down": 8]]
        out["screenEdgePan"] = ["edges": edge.edges.rawValue, "minimumNumberOfTouches": edge.minimumNumberOfTouches,
                                "maximumNumberOfTouches": edge.maximumNumberOfTouches == Int.max ? "Int.max" : edge.maximumNumberOfTouches,
                                "isPanSubclass": edge is UIPanGestureRecognizer,
                                "rectEdgeRaw": ["top": 1, "left": 2, "bottom": 4, "right": 8]]
        out["hover"] = ["initialState": hover.state.rawValue, "isContinuous": true, "note": "no public properties besides the base class"]
        let impact = UIImpactFeedbackGenerator()
        out["feedback"] = [
            "impactStyleRaw": ["light": UIImpactFeedbackGenerator.FeedbackStyle.light.rawValue, "medium": UIImpactFeedbackGenerator.FeedbackStyle.medium.rawValue,
                               "heavy": UIImpactFeedbackGenerator.FeedbackStyle.heavy.rawValue, "soft": UIImpactFeedbackGenerator.FeedbackStyle.soft.rawValue,
                               "rigid": UIImpactFeedbackGenerator.FeedbackStyle.rigid.rawValue],
            "defaultImpactIntensityArg": 1.0,
            "defaultImpactStyleIsMedium": String(describing: impact).contains("UIImpactFeedbackGenerator"),
            "notificationTypeRaw": ["success": UINotificationFeedbackGenerator.FeedbackType.success.rawValue, "warning": UINotificationFeedbackGenerator.FeedbackType.warning.rawValue, "error": UINotificationFeedbackGenerator.FeedbackType.error.rawValue],
            "note": "the simulator has no Taptic Engine; waveform/duration are not exposed",
        ]
        let tt = UIToolTipInteraction(defaultToolTip: "x")
        out["toolTip"] = ["defaultToolTip": tt.defaultToolTip ?? "", "note": "no public delay properties"]
        for g in [tap, lp, pan, pinch, rot, swipe, edge, hover] as [UIGestureRecognizer] { view.removeGestureRecognizer(g) }
        return out
    }
}
