import UIKit

/// Behaviour measurements (public API only), run instead of the fixtures when PROBE_BEHAVIOUR2=1:
/// UIViewPropertyAnimator timing samples, UIDynamicAnimator scenarios, UIRefreshControl geometry,
/// UIMultipleSelectionInteraction / UISpringLoadedInteraction / UIPageViewController introspection.
/// Output: $PROBE_OUT/behaviour2-raw.json (assembled into harness/behaviour-constants-2.json).
final class Sampler: NSObject {
    var link: CADisplayLink?
    var tick: (() -> Bool)?   // return true to stop
    func start(_ f: @escaping () -> Bool) {
        tick = f
        link = CADisplayLink(target: self, selector: #selector(fire))
        link?.add(to: .main, forMode: .common)
    }
    @objc func fire() { if tick?() == true { link?.invalidate(); link = nil } }
}

@MainActor
enum Behaviour2 {
    static func sleep(_ s: Double) async { try? await Task.sleep(nanoseconds: UInt64(s * 1_000_000_000)) }

    /// UIKeyboardLayoutGuide and the keyboard frame with a text field first responder (card 119). PROBE_KEYBOARD_ONLY=1 runs just this.
    static func keyboard(window: UIWindow, root: UIViewController) async -> [String: Any] {
        var out: [String: Any] = [:]
        let tf = UITextField(frame: CGRect(x: 20, y: 140, width: 300, height: 40))
        tf.borderStyle = .roundedRect
        root.view.addSubview(tf)
        var willShow: CGRect = .zero, didShow: CGRect = .zero
        let c = NotificationCenter.default
        let t1 = c.addObserver(forName: UIResponder.keyboardWillShowNotification, object: nil, queue: .main) { n in
            willShow = (n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue ?? .zero }
        let t2 = c.addObserver(forName: UIResponder.keyboardDidShowNotification, object: nil, queue: .main) { n in
            didShow = (n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue ?? .zero }
        let before = root.view.keyboardLayoutGuide.layoutFrame
        let shown = tf.becomeFirstResponder()
        await sleep(2.0)
        root.view.layoutIfNeeded()
        let g = root.view.keyboardLayoutGuide.layoutFrame
        func r(_ f: CGRect) -> [Double] { [Double(f.minX), Double(f.minY), Double(f.width), Double(f.height)] }
        out["becameFirstResponder"] = shown
        out["screen"] = r(UIScreen.main.bounds)
        out["safeAreaInsets"] = [Double(window.safeAreaInsets.top), Double(window.safeAreaInsets.left), Double(window.safeAreaInsets.bottom), Double(window.safeAreaInsets.right)]
        out["guideBeforeFrame"] = r(before)
        out["guideFrameInRootView"] = r(g)
        out["guideHeight"] = Double(g.height)
        out["guideTopToViewBottom"] = Double(root.view.bounds.height - g.minY)
        out["notificationWillShowEndFrame"] = r(willShow)
        out["notificationDidShowEndFrame"] = r(didShow)
        out["rootViewBounds"] = r(root.view.bounds)
        tf.resignFirstResponder()
        await sleep(0.8)
        out["guideFrameAfterResign"] = r(root.view.keyboardLayoutGuide.layoutFrame)
        c.removeObserver(t1); c.removeObserver(t2)
        tf.removeFromSuperview()
        return out
    }

    static func run(window: UIWindow, root: UIViewController, out: URL) async {
        await sleep(1.0)
        if ProcessInfo.processInfo.environment["PROBE_KEYBOARD_ONLY"] != nil {
            let k = await keyboard(window: window, root: root)
            if let data = try? JSONSerialization.data(withJSONObject: k, options: [.prettyPrinted, .sortedKeys]) { try? data.write(to: out.appendingPathComponent("keyboard-raw.json")) }
            print("[b2] keyboard wrote"); return
        }
        var result: [String: Any] = [:]
        result["runtime"] = UIDevice.current.systemVersion
        result["animator"] = await animatorSamples(root: root)
        result["springTable"] = await springTable(root: root)
        print("[b2] animator done")
        result["dynamics"] = await dynamics(root: root)
        print("[b2] dynamics done")
        result["refresh"] = await refresh(window: window)
        print("[b2] refresh done")
        result["interactions"] = interactions(root: root)
        result["pageViewController"] = await pageVC(window: window)
        if let data = try? JSONSerialization.data(withJSONObject: result, options: [.prettyPrinted, .sortedKeys]) {
            try? data.write(to: out.appendingPathComponent("behaviour2-raw.json"))
        }
        print("[b2] wrote")
    }

    // MARK: 095
    static func animInfo(_ a: CAAnimation) -> [String: Any] {
        var d: [String: Any] = ["class": String(describing: type(of: a)), "duration": a.duration, "beginTime": a.beginTime]
        if let s = a as? CASpringAnimation {
            d["mass"] = s.mass; d["stiffness"] = s.stiffness; d["damping"] = s.damping
            d["initialVelocity"] = s.initialVelocity; d["settlingDuration"] = s.settlingDuration
        }
        if let b = a as? CABasicAnimation, let f = b.timingFunction {
            var cp: [[Float]] = []
            for i in 0..<4 { var p: [Float] = [0, 0]; f.getControlPoint(at: i, values: &p); cp.append(p) }
            d["controlPoints"] = cp
        }
        return d
    }

    static func animatorSamples(root: UIViewController) async -> [[String: Any]] {
        struct Case { let name: String; let duration: Double; let make: (Double, @escaping () -> Void) -> UIViewPropertyAnimator }
        let cases: [Case] = [
            Case(name: "linear", duration: 1) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UICubicTimingParameters(animationCurve: .linear)).with(a) },
            Case(name: "easeIn", duration: 1) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UICubicTimingParameters(animationCurve: .easeIn)).with(a) },
            Case(name: "easeOut", duration: 1) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UICubicTimingParameters(animationCurve: .easeOut)).with(a) },
            Case(name: "easeInOut", duration: 1) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UICubicTimingParameters(animationCurve: .easeInOut)).with(a) },
            Case(name: "easeInOut-0.5s", duration: 0.5) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UICubicTimingParameters(animationCurve: .easeInOut)).with(a) },
            Case(name: "custom-0.2-0.8-0.2-1", duration: 1) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UICubicTimingParameters(controlPoint1: CGPoint(x: 0.2, y: 0.8), controlPoint2: CGPoint(x: 0.2, y: 1))).with(a) },
            Case(name: "spring-0.5", duration: 1) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UISpringTimingParameters(dampingRatio: 0.5)).with(a) },
            Case(name: "spring-0.8", duration: 1) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UISpringTimingParameters(dampingRatio: 0.8)).with(a) },
            Case(name: "spring-1.0", duration: 1) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UISpringTimingParameters(dampingRatio: 1)).with(a) },
            Case(name: "spring-0.5-0.5s", duration: 0.5) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UISpringTimingParameters(dampingRatio: 0.5)).with(a) },
            Case(name: "spring-0.5-v2", duration: 1) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UISpringTimingParameters(dampingRatio: 0.5, initialVelocity: CGVector(dx: 2, dy: 0))).with(a) },
            Case(name: "spring-0.8-v-2", duration: 1) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UISpringTimingParameters(dampingRatio: 0.8, initialVelocity: CGVector(dx: -2, dy: 0))).with(a) },
            Case(name: "springDurationBounce-0.5-0.3", duration: 1) { d, a in UIViewPropertyAnimator(duration: d, timingParameters: UISpringTimingParameters(duration: 0.5, bounce: 0.3)).with(a) },
        ]
        var out: [[String: Any]] = []
        for c in cases {
            let v = UIView(frame: CGRect(x: 20, y: 120, width: 60, height: 60))
            root.view.addSubview(v)
            let startX = v.center.x
            let anim = c.make(c.duration) { v.center.x = startX + 200 }
            var infoD: [String: Any] = [:]
            var samples: [[Double]] = []
            var t0 = CACurrentMediaTime()
            var begin: Double? = nil
            anim.startAnimation()
            t0 = CACurrentMediaTime()
            let sampler = Sampler()
            var done = false
            sampler.start {
                guard let pl = v.layer.presentation() else { return false }
                if begin == nil, let key = v.layer.animationKeys()?.first(where: { v.layer.animation(forKey: $0)?.beginTime ?? 0 > 0 }),
                   let a = v.layer.animation(forKey: key) { begin = a.beginTime; infoD = animInfo(a); infoD["key"] = key }
                let lt = v.layer.convertTime(CACurrentMediaTime(), from: nil)
                let t = begin.map { lt - $0 } ?? (CACurrentMediaTime() - t0)
                samples.append([t, Double((pl.position.x - startX) / 200)])
                if CACurrentMediaTime() - t0 > c.duration + 1.0 { done = true; return true }
                return false
            }
            while !done { await sleep(0.05) }
            out.append(["name": c.name, "duration": c.duration, "animation": infoD, "usedLayerBeginTime": begin != nil, "samples": samples])
            v.removeFromSuperview()
            await sleep(0.1)
        }
        return out
    }

    /// CASpringAnimation parameters UIKit derives for UISpringTimingParameters(dampingRatio:) across ratios and durations.
    static func springTable(root: UIViewController) async -> [[String: Any]] {
        var out: [[String: Any]] = []
        for dur in [0.25, 0.5, 1.0, 2.0] {
            for z in [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.5, 2.0] {
                let v = UIView(frame: CGRect(x: 20, y: 120, width: 60, height: 60)); root.view.addSubview(v)
                let a = UIViewPropertyAnimator(duration: dur, timingParameters: UISpringTimingParameters(dampingRatio: z)).with { v.center.x += 200 }
                a.startAnimation(); CATransaction.flush()
                await sleep(0.05)
                if let k = v.layer.animationKeys()?.first, let an = v.layer.animation(forKey: k) {
                    var d = animInfo(an); d["dampingRatio"] = z; d["animatorDuration"] = dur; out.append(d)
                }
                a.stopAnimation(true); v.removeFromSuperview()
            }
        }
        return out
    }

    // MARK: 096
    static func dynamics(root: UIViewController) async -> [[String: Any]] {
        struct Sc { let name: String; let setup: (UIView, UIDynamicAnimator) -> Void }
        let scs: [Sc] = [
            Sc(name: "warmup") { v, a in a.addBehavior(UIGravityBehavior(items: [v])) },
            Sc(name: "gravity-1") { v, a in a.addBehavior(UIGravityBehavior(items: [v])) },
            Sc(name: "gravity-2") { v, a in let g = UIGravityBehavior(items: [v]); g.magnitude = 2; a.addBehavior(g) },
            Sc(name: "gravity-1-sideways-angle0") { v, a in let g = UIGravityBehavior(items: [v]); g.angle = 0; a.addBehavior(g) },
            Sc(name: "gravity-collision-e0") { v, a in
                a.addBehavior(UIGravityBehavior(items: [v]))
                let c = UICollisionBehavior(items: [v]); c.translatesReferenceBoundsIntoBoundary = true; a.addBehavior(c) },
            Sc(name: "gravity-collision-e0.5") { v, a in
                a.addBehavior(UIGravityBehavior(items: [v]))
                let c = UICollisionBehavior(items: [v]); c.translatesReferenceBoundsIntoBoundary = true; a.addBehavior(c)
                let i = UIDynamicItemBehavior(items: [v]); i.elasticity = 0.5; a.addBehavior(i) },
            Sc(name: "gravity-collision-e0.9") { v, a in
                a.addBehavior(UIGravityBehavior(items: [v]))
                let c = UICollisionBehavior(items: [v]); c.translatesReferenceBoundsIntoBoundary = true; a.addBehavior(c)
                let i = UIDynamicItemBehavior(items: [v]); i.elasticity = 0.9; a.addBehavior(i) },
            Sc(name: "gravity-resistance-1") { v, a in
                a.addBehavior(UIGravityBehavior(items: [v]))
                let i = UIDynamicItemBehavior(items: [v]); i.resistance = 1; a.addBehavior(i) },
            Sc(name: "gravity-resistance-5") { v, a in
                a.addBehavior(UIGravityBehavior(items: [v]))
                let i = UIDynamicItemBehavior(items: [v]); i.resistance = 5; a.addBehavior(i) },
            Sc(name: "push-instant-0.5") { v, a in
                let p = UIPushBehavior(items: [v], mode: .instantaneous); p.pushDirection = CGVector(dx: 0.5, dy: 0); a.addBehavior(p) },
            Sc(name: "push-continuous-0.5") { v, a in
                let p = UIPushBehavior(items: [v], mode: .continuous); p.pushDirection = CGVector(dx: 0.5, dy: 0); a.addBehavior(p) },
            Sc(name: "gravity-itembehavior-resistance-0") { v, a in
                a.addBehavior(UIGravityBehavior(items: [v]))
                let i = UIDynamicItemBehavior(items: [v]); i.resistance = 0; a.addBehavior(i) },
            Sc(name: "gravity-resistance-0.05") { v, a in
                a.addBehavior(UIGravityBehavior(items: [v]))
                let i = UIDynamicItemBehavior(items: [v]); i.resistance = 0.05; a.addBehavior(i) },
            Sc(name: "gravity-resistance-0.25") { v, a in
                a.addBehavior(UIGravityBehavior(items: [v]))
                let i = UIDynamicItemBehavior(items: [v]); i.resistance = 0.25; a.addBehavior(i) },
            Sc(name: "gravity-resistance-0.5") { v, a in
                a.addBehavior(UIGravityBehavior(items: [v]))
                let i = UIDynamicItemBehavior(items: [v]); i.resistance = 0.5; a.addBehavior(i) },
            Sc(name: "gravity-resistance-2") { v, a in
                a.addBehavior(UIGravityBehavior(items: [v]))
                let i = UIDynamicItemBehavior(items: [v]); i.resistance = 2; a.addBehavior(i) },
            Sc(name: "snap-damping-0.2") { v, a in let s = UISnapBehavior(item: v, snapTo: CGPoint(x: 260, y: 40)); s.damping = 0.2; a.addBehavior(s) },
            Sc(name: "snap-damping-0.8") { v, a in let s = UISnapBehavior(item: v, snapTo: CGPoint(x: 260, y: 40)); s.damping = 0.8; a.addBehavior(s) },
            Sc(name: "attachment-f1-d0.1") { v, a in let t = UIAttachmentBehavior(item: v, attachedToAnchor: CGPoint(x: 160, y: 60)); t.length = 0; t.frequency = 1; t.damping = 0.1; a.addBehavior(t) },
            Sc(name: "attachment-f1-d0.5") { v, a in let t = UIAttachmentBehavior(item: v, attachedToAnchor: CGPoint(x: 160, y: 60)); t.length = 0; t.frequency = 1; t.damping = 0.5; a.addBehavior(t) },
            Sc(name: "attachment-f3-d0.2") { v, a in let t = UIAttachmentBehavior(item: v, attachedToAnchor: CGPoint(x: 160, y: 60)); t.length = 0; t.frequency = 3; t.damping = 0.2; a.addBehavior(t) },
            Sc(name: "attachment-rigid-pendulum-gravity") { v, a in
                let t = UIAttachmentBehavior(item: v, attachedToAnchor: CGPoint(x: 160, y: 60)); a.addBehavior(t)
                a.addBehavior(UIGravityBehavior(items: [v])) },
            Sc(name: "gravity-collision-e0.5-friction") { v, a in
                a.addBehavior(UIGravityBehavior(items: [v]))
                let c = UICollisionBehavior(items: [v]); c.translatesReferenceBoundsIntoBoundary = true; a.addBehavior(c)
                let i = UIDynamicItemBehavior(items: [v]); i.elasticity = 0.5; i.friction = 1; a.addBehavior(i)
                let p = UIPushBehavior(items: [v], mode: .instantaneous); p.pushDirection = CGVector(dx: 0.3, dy: 0); a.addBehavior(p) },
            Sc(name: "snap-default") { v, a in a.addBehavior(UISnapBehavior(item: v, snapTo: CGPoint(x: 260, y: 40))) },
        ]
        var out: [[String: Any]] = []
        for s in scs {
            let container = UIView(frame: CGRect(x: 0, y: 100, width: 320, height: 480))
            root.view.addSubview(container)
            let v = UIView(frame: CGRect(x: 40, y: 40, width: 40, height: 40))   // centre (60, 60)
            container.addSubview(v)
            let animator = UIDynamicAnimator(referenceView: container)
            var samples: [[Double]] = []
            s.setup(v, animator)
            let probe = UIDynamicItemBehavior(items: [])
            probe.action = { samples.append([animator.elapsedTime, Double(v.center.x), Double(v.center.y)]) }
            animator.addBehavior(probe)
            await sleep(s.name == "warmup" ? 1.0 : 3.0)
            if s.name == "warmup" { animator.removeAllBehaviors(); container.removeFromSuperview(); continue }
            out.append(["name": s.name, "start": [60, 60], "samples": samples, "running": animator.isRunning])
            animator.removeAllBehaviors()
            container.removeFromSuperview()
        }
        return out
    }

    // MARK: 087
    static func tree(_ v: UIView, _ d: Int = 0) -> [[String: Any]] {
        var o: [[String: Any]] = []
        for s in v.subviews {
            o.append(["class": String(describing: type(of: s)), "frame": [s.frame.minX, s.frame.minY, s.frame.width, s.frame.height], "alpha": s.alpha, "hidden": s.isHidden, "depth": d])
            o.append(contentsOf: tree(s, d + 1))
        }
        return o
    }

    static func refresh(window: UIWindow) async -> [String: Any] {
        var out: [String: Any] = [:]
        for kind in ["scrollView", "tableView", "withTitle", "inNavigationController"] {
            let vc = UIViewController()
            vc.view.backgroundColor = .systemBackground
            let sv: UIScrollView = kind == "tableView" ? UITableView(frame: .zero, style: .plain) : UIScrollView()
            if let t = sv as? UITableView { t.dataSource = TableDS.shared; t.register(UITableViewCell.self, forCellReuseIdentifier: "c") }
            else { sv.contentSize = CGSize(width: 390, height: 2000) }
            sv.alwaysBounceVertical = true
            sv.frame = vc.view.bounds
            sv.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            vc.view.addSubview(sv)
            let rc = UIRefreshControl()
            if kind == "withTitle" { rc.attributedTitle = NSAttributedString(string: "Pull to refresh") }
            sv.refreshControl = rc
            var host: UIViewController = vc
            if kind == "inNavigationController" { host = UINavigationController(rootViewController: vc); vc.title = "T" }
            window.rootViewController = host
            await sleep(0.6)
            var d: [String: Any] = [:]
            func snap(_ label: String) {
                d[label] = [
                    "rcFrame": [rc.frame.minX, rc.frame.minY, rc.frame.width, rc.frame.height],
                    "contentOffsetY": sv.contentOffset.y, "contentInsetTop": sv.contentInset.top,
                    "adjustedInsetTop": sv.adjustedContentInset.top, "isRefreshing": rc.isRefreshing,
                    "scrollFrame": [sv.frame.minX, sv.frame.minY, sv.frame.width, sv.frame.height],
                    "subviews": tree(rc),
                ]
            }
            snap("rest")
            for off in [-20.0, -40.0, -60.0, -80.0, -120.0] {
                sv.setContentOffset(CGPoint(x: 0, y: off - sv.adjustedContentInset.top), animated: false)
                await sleep(0.3)
                snap("offset\(Int(off))")
            }
            await sleep(0.5)
            sv.setContentOffset(CGPoint(x: 0, y: -sv.adjustedContentInset.top), animated: false)
            await sleep(0.4)
            rc.beginRefreshing()
            await sleep(0.1)
            snap("beginRefreshing+0.1s")
            await sleep(1.0)
            snap("beginRefreshing+1.1s")
            // beginRefreshing alone does not scroll: reveal like apps do.
            sv.setContentOffset(CGPoint(x: 0, y: -sv.adjustedContentInset.top - rc.frame.height), animated: true)
            await sleep(0.8)
            snap("revealed")
            rc.endRefreshing()
            await sleep(0.1)
            snap("endRefreshing+0.1s")
            await sleep(0.8)
            snap("endRefreshing+0.9s")
            out[kind] = d
        }
        window.rootViewController = UIViewController()
        return out
    }

    // MARK: 076
    static func interactions(root: UIViewController) -> [String: Any] {
        func recs(_ v: UIView) -> [[String: Any]] {
            (v.gestureRecognizers ?? []).map { g in
                var d: [String: Any] = ["class": String(describing: type(of: g)), "delaysTouchesBegan": g.delaysTouchesBegan, "cancelsTouchesInView": g.cancelsTouchesInView]
                if let p = g as? UIPanGestureRecognizer { d["minTouches"] = p.minimumNumberOfTouches; d["maxTouches"] = p.maximumNumberOfTouches }
                if let l = g as? UILongPressGestureRecognizer { d["minimumPressDuration"] = l.minimumPressDuration; d["allowableMovement"] = l.allowableMovement; d["touches"] = l.numberOfTouchesRequired }
                return d
            }
        }
        var out: [String: Any] = [:]
        // UIMultipleSelectionInteraction is not public API: UITableView/UICollectionView own the two-finger pan
        // (tableView(_:shouldBeginMultipleSelectionInteractionAt:)). Inspect their recognizers.
        func scrollRecs(_ v: UIScrollView) -> [[String: Any]] { recs(v) }
        let t = UITableView(frame: CGRect(x: 0, y: 0, width: 300, height: 300)); t.dataSource = TableDS.shared
        root.view.addSubview(t)
        let tBefore = recs(t)
        t.allowsMultipleSelectionDuringEditing = true; t.setEditing(true, animated: false)
        let cl = UICollectionView(frame: CGRect(x: 0, y: 0, width: 300, height: 300), collectionViewLayout: UICollectionViewFlowLayout())
        root.view.addSubview(cl)
        let clBefore = recs(cl)
        cl.allowsMultipleSelection = true
        out["multipleSelection"] = ["tableViewBefore": tBefore, "tableViewEditingMulti": recs(t), "tableViewInteractions": t.interactions.map { String(describing: type(of: $0)) },
                                    "collectionBefore": clBefore, "collectionMulti": recs(cl), "collectionInteractions": cl.interactions.map { String(describing: type(of: $0)) },
                                    "note": "UIMultipleSelectionInteraction is not public; selection pan is a built-in recognizer"]
        t.removeFromSuperview(); cl.removeFromSuperview()
        let v2 = UIView(frame: CGRect(x: 0, y: 0, width: 100, height: 100)); root.view.addSubview(v2)
        let sl = UISpringLoadedInteraction(activationHandler: { _, _ in })
        v2.addInteraction(sl)
        out["springLoaded"] = ["recognizers": recs(v2), "interactionCount": v2.interactions.count, "interactionClass": String(describing: type(of: sl)),
                               "note": "no public activation-delay property; delay is internal to the drag session"]
        v2.removeFromSuperview()
        return out
    }

    // MARK: 088
    static func pageVC(window: UIWindow) async -> [String: Any] {
        let p = UIPageViewController(transitionStyle: .scroll, navigationOrientation: .horizontal, options: [.interPageSpacing: 10])
        let a = UIViewController(); a.view.backgroundColor = .red
        p.setViewControllers([a], direction: .forward, animated: false)
        window.rootViewController = p
        await sleep(0.6)
        var out: [String: Any] = ["gestureRecognizerCount": p.gestureRecognizers.count]
        var found: [[String: Any]] = []
        func walk(_ v: UIView) {
            if let s = v as? UIScrollView {
                found.append(["class": String(describing: type(of: s)), "isPagingEnabled": s.isPagingEnabled, "bounces": s.bounces,
                              "decelerationRate": s.decelerationRate.rawValue, "frame": [s.frame.minX, s.frame.minY, s.frame.width, s.frame.height],
                              "contentSize": [s.contentSize.width, s.contentSize.height], "contentOffsetX": s.contentOffset.x,
                              "pagingFraction": "not observable: decided inside UIKit's paging deceleration"])
            }
            v.subviews.forEach(walk)
        }
        walk(p.view)
        out["scrollViews"] = found
        window.rootViewController = UIViewController()
        return out
    }
}

extension UIViewPropertyAnimator {
    func with(_ a: @escaping () -> Void) -> UIViewPropertyAnimator { addAnimations(a); return self }
}
final class TableDS: NSObject, UITableViewDataSource {
    static let shared = TableDS()
    func tableView(_ t: UITableView, numberOfRowsInSection s: Int) -> Int { 40 }
    func tableView(_ t: UITableView, cellForRowAt i: IndexPath) -> UITableViewCell { t.dequeueReusableCell(withIdentifier: "c", for: i) }
}
