import UIKit

@MainActor
final class Probe {
    let window: UIWindow
    let root: UIViewController
    let outDir: URL
    let config: [String: Any]
    var retained: [AnyObject] = []
    var log: [String] = []

    init(window: UIWindow, root: UIViewController) {
        self.window = window
        self.root = root
        let env = ProcessInfo.processInfo.environment
        outDir = URL(fileURLWithPath: env["PROBE_OUT"] ?? (NSTemporaryDirectory() + "probe-out"))
        try? FileManager.default.createDirectory(at: outDir.appendingPathComponent("snapshots"), withIntermediateDirectories: true)
        if let url = Bundle.main.url(forResource: "fixtures", withExtension: "json"),
           let data = try? Data(contentsOf: url),
           let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            config = obj
        } else {
            config = [:]
        }
    }

    var idiomName: String { UIDevice.current.userInterfaceIdiom == .pad ? "pad" : "phone" }

    func sleep(_ seconds: Double) async {
        try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
    }

    func note(_ s: String) { print("[probe] \(s)"); log.append(s) }

    func run() async {
        await sleep(1.5)
        var dump: [String: Any] = [:]
        dump["environment"] = environment()
        note("environment done")
        dump["colors"] = Tokens.colors(variants: config["colorVariants"] as? [[String: Any]] ?? [])
        dump["typography"] = Tokens.typography()
        dump["fonts"] = Tokens.fonts()
        dump["bezier"] = Tokens.bezier(cases: config["bezierCases"] as? [[Double]] ?? [])
        dump["bezierGrid"] = Tokens.bezierGrid()
        dump["symbolBoxes"] = Tokens.symbolBoxes(names: config["symbols"] as? [String] ?? [])
        note("tokens done")
        dump["materials"] = await materials()
        note("materials done")
        write(dump, "dump.json")
        var fixturesOut: [String: Any] = [:]
        for f in (config["fixtures"] as? [[String: Any]] ?? []) {
            guard let id = f["id"] as? String else { continue }
            if let idioms = f["idioms"] as? [String], !idioms.contains(idiomName) { continue }
            note("fixture \(id)")
            fixturesOut[id] = await runFixture(f, id: id)
            dump["fixtures"] = fixturesOut
            write(dump, "dump.json")
        }
        dump["log"] = log
        write(dump, "dump.json")
    }

    func write(_ obj: Any, _ name: String) {
        do {
            let data = try JSONSerialization.data(withJSONObject: obj, options: [.prettyPrinted, .sortedKeys])
            try data.write(to: outDir.appendingPathComponent(name))
        } catch {
            note("write failed \(name): \(error)")
        }
    }

    func environment() -> [String: Any] {
        let screen = window.screen
        var d: [String: Any] = [
            "device": UIDevice.current.name, "model": UIDevice.current.model, "systemVersion": UIDevice.current.systemVersion,
            "idiom": idiomName, "screen": [screen.bounds.width, screen.bounds.height], "scale": screen.scale,
            "windowSafeArea": Dump.insets(window.safeAreaInsets),
            "rootLayoutMargins": Dump.insets(root.view.directionalLayoutMargins),
            "systemMinimumLayoutMargins": Dump.insets(root.systemMinimumLayoutMargins),
            "readableContentWidth": Dump.r(root.view.readableContentGuide.layoutFrame.width),
            "traits": [
                "horizontalSizeClass": root.traitCollection.horizontalSizeClass.rawValue,
                "verticalSizeClass": root.traitCollection.verticalSizeClass.rawValue,
                "displayScale": Double(root.traitCollection.displayScale),
            ] as [String: Any],
        ]
        if let sb = window.windowScene?.statusBarManager?.statusBarFrame { d["statusBarFrame"] = Dump.rect(sb) }
        return d
    }

    func materials() async -> [String: Any] {
        let styles: [(String, UIBlurEffect.Style)] = [
            ("extraLight", .extraLight), ("light", .light), ("dark", .dark), ("regular", .regular), ("prominent", .prominent),
            ("systemUltraThinMaterial", .systemUltraThinMaterial), ("systemThinMaterial", .systemThinMaterial),
            ("systemMaterial", .systemMaterial), ("systemThickMaterial", .systemThickMaterial), ("systemChromeMaterial", .systemChromeMaterial),
            ("systemUltraThinMaterialLight", .systemUltraThinMaterialLight), ("systemThinMaterialLight", .systemThinMaterialLight),
            ("systemMaterialLight", .systemMaterialLight), ("systemThickMaterialLight", .systemThickMaterialLight),
            ("systemChromeMaterialLight", .systemChromeMaterialLight), ("systemUltraThinMaterialDark", .systemUltraThinMaterialDark),
            ("systemThinMaterialDark", .systemThinMaterialDark), ("systemMaterialDark", .systemMaterialDark),
            ("systemThickMaterialDark", .systemThickMaterialDark), ("systemChromeMaterialDark", .systemChromeMaterialDark),
        ]
        var out: [String: Any] = [:]
        for (mode, style) in [("light", UIUserInterfaceStyle.light), ("dark", UIUserInterfaceStyle.dark)] {
            window.overrideUserInterfaceStyle = style
            var row: [String: Any] = [:]
            for (name, s) in styles {
                let v = UIVisualEffectView(effect: UIBlurEffect(style: s))
                v.frame = CGRect(x: 20, y: 120, width: 200, height: 100)
                root.view.addSubview(v)
                v.layoutIfNeeded()
                await sleep(0.05)
                row[name] = Dump.view(v, root: v)
                v.removeFromSuperview()
            }
            out[mode] = row
        }
        window.overrideUserInterfaceStyle = .unspecified
        return out
    }

    // MARK: - Fixtures

    struct Built {
        var view: UIView
        var fullScreen: Bool
        var teardown: @MainActor () async -> Void
    }

    func dim(_ v: Any?, _ screen: CGFloat) -> CGFloat? {
        if let s = v as? String, s == "screen" { return screen }
        if let n = v as? NSNumber { return CGFloat(n.doubleValue) }
        return nil
    }

    func runFixture(_ f: [String: Any], id: String) async -> [String: Any] {
        let kind = f["kind"] as? String ?? ""
        let props = f["props"] as? [String: Any] ?? [:]
        let screen = window.bounds.size
        let width = dim(f["width"], screen.width)
        let height = dim(f["height"], screen.height)
        var result: [String: Any] = ["kind": kind]
        for (mode, style) in [("light", UIUserInterfaceStyle.light), ("dark", UIUserInterfaceStyle.dark)] {
            window.overrideUserInterfaceStyle = style
            guard let built = await build(kind: kind, props: props, width: width, height: height) else {
                note("  unsupported kind \(kind)")
                result["error"] = "unsupported kind"
                break
            }
            await sleep(0.6)
            built.view.layoutIfNeeded()
            if mode == "light" {
                let dumpRoot: UIView = built.fullScreen ? window : built.view
                result["tree"] = Dump.view(dumpRoot, root: dumpRoot)
                result["frame"] = Dump.rect(built.view.convert(built.view.bounds, to: window))
            }
            snapshot(built, name: "\(id)-\(mode)")
            await built.teardown()
            await sleep(0.2)
        }
        window.overrideUserInterfaceStyle = .unspecified
        return result
    }

    func snapshot(_ built: Built, name: String) {
        let target: UIView = built.fullScreen ? window : root.view
        let rect: CGRect = built.fullScreen ? window.bounds : built.view.convert(built.view.bounds, to: root.view).insetBy(dx: -16, dy: -16)
        let format = UIGraphicsImageRendererFormat()
        format.scale = window.screen.scale
        format.opaque = false
        let renderer = UIGraphicsImageRenderer(size: rect.size, format: format)
        let image = renderer.image { _ in
            target.drawHierarchy(in: CGRect(origin: CGPoint(x: -rect.origin.x, y: -rect.origin.y), size: target.bounds.size), afterScreenUpdates: true)
        }
        if let png = image.pngData() {
            try? png.write(to: outDir.appendingPathComponent("snapshots/\(name).png"))
        }
    }

    /// Hosts a leaf view at its intrinsic (or given) size on the root view.
    func host(_ v: UIView, width: CGFloat?, height: CGFloat?, atBottom: Bool = false) -> Built {
        let size: CGSize
        if let w = width, let h = height {
            size = CGSize(width: w, height: h)
        } else if let w = width {
            let fit = v.systemLayoutSizeFitting(CGSize(width: w, height: UIView.layoutFittingCompressedSize.height),
                                                withHorizontalFittingPriority: .required, verticalFittingPriority: .fittingSizeLevel)
            let ics = v.intrinsicContentSize
            let s = v.sizeThatFits(CGSize(width: w, height: CGFloat.greatestFiniteMagnitude))
            let h = fit.height > 0 ? fit.height : (ics.height > 0 ? ics.height : s.height)
            size = CGSize(width: w, height: h)
        } else {
            let ics = v.intrinsicContentSize
            if ics.width > 0 && ics.height > 0 { size = ics }
            else { size = v.sizeThatFits(CGSize(width: 400, height: 400)) }
        }
        let y: CGFloat = atBottom ? window.bounds.height - size.height : 140
        let x: CGFloat = (width != nil && width! >= window.bounds.width) ? 0 : 40
        v.frame = CGRect(x: x, y: y, width: size.width, height: size.height)
        root.view.addSubview(v)
        v.layoutIfNeeded()
        return Built(view: v, fullScreen: false, teardown: { v.removeFromSuperview() })
    }

    func str(_ p: [String: Any], _ k: String) -> String? { p[k] as? String }
    func num(_ p: [String: Any], _ k: String) -> Double? { (p[k] as? NSNumber)?.doubleValue }
    func bool(_ p: [String: Any], _ k: String) -> Bool? { (p[k] as? NSNumber)?.boolValue }

    func barItem(_ d: [String: Any]) -> UIBarButtonItem {
        if let sys = d["systemItem"] as? String {
            let map: [String: UIBarButtonItem.SystemItem] = [
                "done": .done, "cancel": .cancel, "edit": .edit, "save": .save, "add": .add, "flexibleSpace": .flexibleSpace,
                "fixedSpace": .fixedSpace, "compose": .compose, "reply": .reply, "action": .action, "organize": .organize,
                "bookmarks": .bookmarks, "search": .search, "refresh": .refresh, "stop": .stop, "camera": .camera,
                "trash": .trash, "play": .play, "pause": .pause, "rewind": .rewind, "fastForward": .fastForward,
                "undo": .undo, "redo": .redo, "close": .close,
            ]
            return UIBarButtonItem(barButtonSystemItem: map[sys] ?? .done, target: nil, action: nil)
        }
        if let img = d["image"] as? String {
            return UIBarButtonItem(image: UIImage(systemName: img), style: .plain, target: nil, action: nil)
        }
        let style: UIBarButtonItem.Style = (d["style"] as? String) == "done" ? .done : .plain
        return UIBarButtonItem(title: d["title"] as? String ?? "", style: style, target: nil, action: nil)
    }

    /// Present a view controller as the window's root for full-screen fixtures.
    func asRoot(_ vc: UIViewController) -> Built {
        let previous = window.rootViewController
        window.rootViewController = vc
        vc.view.layoutIfNeeded()
        return Built(view: vc.view, fullScreen: true, teardown: { [weak self] in
            self?.window.rootViewController = previous
        })
    }

    func presentOnRoot(_ vc: UIViewController) async -> Built {
        root.present(vc, animated: false)
        await sleep(0.5)
        return Built(view: vc.view, fullScreen: true, teardown: { [weak self] in
            await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in
                self?.root.dismiss(animated: false) { c.resume() }
            }
        })
    }

    func build(kind: String, props p: [String: Any], width: CGFloat?, height: CGFloat?) async -> Built? {
        switch kind {
        case "button":
            var c: UIButton.Configuration
            switch str(p, "style") ?? "plain" {
            case "filled": c = .filled()
            case "tinted": c = .tinted()
            case "gray": c = .gray()
            case "bordered": c = .bordered()
            case "borderedTinted": c = .borderedTinted()
            case "borderedProminent": c = .borderedProminent()
            case "borderless": c = .borderless()
            default: c = .plain()
            }
            c.title = str(p, "title")
            c.subtitle = str(p, "subtitle")
            if let img = str(p, "image") { c.image = UIImage(systemName: img) }
            switch str(p, "buttonSize") ?? "medium" {
            case "mini": c.buttonSize = .mini
            case "small": c.buttonSize = .small
            case "large": c.buttonSize = .large
            default: c.buttonSize = .medium
            }
            switch str(p, "cornerStyle") ?? "dynamic" {
            case "capsule": c.cornerStyle = .capsule
            case "small": c.cornerStyle = .small
            case "medium": c.cornerStyle = .medium
            case "large": c.cornerStyle = .large
            case "fixed": c.cornerStyle = .fixed
            default: c.cornerStyle = .dynamic
            }
            let b = UIButton(configuration: c)
            b.isEnabled = bool(p, "enabled") ?? true
            return host(b, width: width, height: height)
        case "legacyButton":
            let type: UIButton.ButtonType
            switch str(p, "type") ?? "system" {
            case "close": type = .close
            case "detailDisclosure": type = .detailDisclosure
            case "contactAdd": type = .contactAdd
            default: type = .system
            }
            let b = UIButton(type: type)
            if let t = str(p, "title") { b.setTitle(t, for: .normal) }
            return host(b, width: width, height: height)
        case "switch":
            let s = UISwitch()
            s.isOn = bool(p, "on") ?? false
            return host(s, width: nil, height: nil)
        case "slider":
            let s = UISlider()
            s.value = Float(num(p, "value") ?? 0.5)
            return host(s, width: width ?? 300, height: nil)
        case "stepper":
            let s = UIStepper()
            s.value = num(p, "value") ?? 0
            return host(s, width: nil, height: nil)
        case "segmented":
            let s = UISegmentedControl(items: p["items"] as? [String] ?? ["One", "Two"])
            s.selectedSegmentIndex = Int(num(p, "selected") ?? 0)
            return host(s, width: width, height: nil)
        case "progress":
            let v = UIProgressView(progressViewStyle: str(p, "style") == "bar" ? .bar : .default)
            v.progress = Float(num(p, "progress") ?? 0.5)
            return host(v, width: width ?? 300, height: nil)
        case "activity":
            let v = UIActivityIndicatorView(style: str(p, "style") == "large" ? .large : .medium)
            v.hidesWhenStopped = false
            v.stopAnimating()
            return host(v, width: nil, height: nil)
        case "pageControl":
            let v = UIPageControl()
            v.numberOfPages = Int(num(p, "pages") ?? 3)
            v.currentPage = Int(num(p, "current") ?? 0)
            switch str(p, "backgroundStyle") ?? "automatic" {
            case "prominent": v.backgroundStyle = .prominent
            case "minimal": v.backgroundStyle = .minimal
            default: v.backgroundStyle = .automatic
            }
            return host(v, width: nil, height: nil)
        case "textField":
            let t = UITextField()
            t.borderStyle = str(p, "borderStyle") == "roundedRect" ? .roundedRect : .none
            t.placeholder = str(p, "placeholder")
            t.text = str(p, "text")
            return host(t, width: width ?? 260, height: nil)
        case "searchTextField":
            let t = UISearchTextField()
            t.placeholder = str(p, "placeholder")
            return host(t, width: width ?? 300, height: nil)
        case "searchBar":
            let s = UISearchBar()
            s.placeholder = str(p, "placeholder")
            s.showsCancelButton = bool(p, "showsCancelButton") ?? false
            return host(s, width: width ?? 390, height: nil)
        case "labels":
            let stack = UIStackView()
            stack.axis = .vertical
            stack.alignment = .leading
            for name in (p["styles"] as? [String] ?? []) {
                guard let style = Tokens.textStyles.first(where: { $0.0 == name })?.1 else { continue }
                let l = UILabel()
                l.font = .preferredFont(forTextStyle: style)
                l.text = name
                stack.addArrangedSubview(l)
            }
            return host(stack, width: width ?? 400, height: nil)
        case "labelLines":
            // Multi-line labels at a fixed width: line pitch with preferred fonts (text styles) and system fonts.
            let stack = UIStackView()
            stack.axis = .vertical
            stack.alignment = .fill
            for item in (p["labels"] as? [[String: Any]] ?? []) {
                let l = UILabel()
                if let name = item["style"] as? String, let style = Tokens.textStyles.first(where: { $0.0 == name })?.1 {
                    l.font = .preferredFont(forTextStyle: style)
                } else {
                    l.font = .systemFont(ofSize: CGFloat((item["size"] as? Double) ?? 17))
                }
                l.numberOfLines = (item["lines"] as? Int) ?? 0
                l.text = item["text"] as? String
                stack.addArrangedSubview(l)
            }
            return host(stack, width: width ?? 300, height: nil)
        case "list":
            return buildList(p, width: width ?? 390, height: height ?? 400)
        case "contentUnavailable":
            var c = UIContentUnavailableConfiguration.empty()
            if let img = str(p, "image") { c.image = UIImage(systemName: img) }
            c.text = str(p, "text")
            c.secondaryText = str(p, "secondaryText")
            if let bt = str(p, "buttonTitle") { var b = UIButton.Configuration.plain(); b.title = bt; c.button = b }
            let v = UIContentUnavailableView(configuration: c)
            return host(v, width: width ?? 390, height: height ?? 400)
        case "navigationBar":
            let vc = UIViewController()
            vc.view.backgroundColor = .systemBackground
            vc.title = str(p, "title")
            vc.navigationItem.rightBarButtonItems = (p["rightItems"] as? [[String: Any]] ?? []).map { barItem($0) }
            vc.navigationItem.leftBarButtonItems = (p["leftItems"] as? [[String: Any]] ?? []).map { barItem($0) }
            let nav: UINavigationController
            if let back = str(p, "backTitle") {
                let first = UIViewController()
                first.title = back
                nav = UINavigationController(rootViewController: first)
                nav.pushViewController(vc, animated: false)
            } else {
                nav = UINavigationController(rootViewController: vc)
            }
            if bool(p, "largeTitle") == true {
                nav.navigationBar.prefersLargeTitles = true
                vc.navigationItem.largeTitleDisplayMode = .always
            }
            root.addChild(nav)
            nav.view.frame = CGRect(x: 0, y: 0, width: width ?? window.bounds.width, height: height ?? 160)
            root.view.addSubview(nav.view)
            nav.didMove(toParent: root)
            nav.view.layoutIfNeeded()
            return Built(view: nav.view, fullScreen: false, teardown: {
                nav.willMove(toParent: nil); nav.view.removeFromSuperview(); nav.removeFromParent()
            })
        case "toolbar":
            let t = UIToolbar()
            t.items = (p["items"] as? [[String: Any]] ?? []).map { barItem($0) }
            return host(t, width: width ?? window.bounds.width, height: nil)
        case "tabBar":
            let t = UITabBar()
            let items = (p["items"] as? [[String: Any]] ?? []).enumerated().map { (i, d) -> UITabBarItem in
                let item = UITabBarItem(title: d["title"] as? String, image: (d["image"] as? String).flatMap { UIImage(systemName: $0) }, tag: i)
                item.badgeValue = d["badge"] as? String
                return item
            }
            t.items = items
            t.selectedItem = items.indices.contains(Int(num(p, "selected") ?? 0)) ? items[Int(num(p, "selected") ?? 0)] : nil
            // Off the bottom edge: drawHierarchy omits the home-indicator band, so measure the bar itself.
            return host(t, width: width ?? window.bounds.width, height: nil, atBottom: false)
        case "tabBarController":
            let tabs = (p["tabs"] as? [[String: Any]] ?? []).enumerated().map { (i, d) -> UITab in
                let title = d["title"] as? String ?? "Tab"
                return UITab(title: title, image: (d["image"] as? String).flatMap { UIImage(systemName: $0) }, identifier: "tab\(i)") { _ in
                    let vc = UIViewController()
                    vc.view.backgroundColor = .systemBackground
                    vc.title = title
                    return UINavigationController(rootViewController: vc)
                }
            }
            let tbc = UITabBarController(tabs: tabs)
            switch str(p, "mode") ?? "automatic" {
            case "tabSidebar": tbc.mode = .tabSidebar
            case "tabBar": tbc.mode = .tabBar
            default: tbc.mode = .automatic
            }
            let built = asRoot(tbc)
            if let visible = bool(p, "sidebarVisible") { tbc.sidebar.isHidden = !visible }
            return built
        case "splitView":
            let style: UISplitViewController.Style = str(p, "style") == "tripleColumn" ? .tripleColumn : .doubleColumn
            let svc = UISplitViewController(style: style)
            let primary = UIViewController(); primary.title = "Primary"
            let secondary = UIViewController(); secondary.title = "Secondary"; secondary.view.backgroundColor = .systemBackground
            svc.setViewController(primary, for: .primary)
            svc.setViewController(secondary, for: .secondary)
            if style == .tripleColumn {
                let supp = UIViewController(); supp.title = "Supplementary"; supp.view.backgroundColor = .systemBackground
                svc.setViewController(supp, for: .supplementary)
                svc.preferredDisplayMode = .twoBesideSecondary
            } else {
                svc.preferredDisplayMode = .oneBesideSecondary
            }
            svc.preferredSplitBehavior = .tile
            return asRoot(svc)
        case "alert", "actionSheet":
            let a = UIAlertController(title: str(p, "title"), message: str(p, "message"), preferredStyle: kind == "alert" ? .alert : .actionSheet)
            for d in (p["actions"] as? [[String: Any]] ?? []) {
                let s: UIAlertAction.Style = (d["style"] as? String) == "cancel" ? .cancel : (d["style"] as? String) == "destructive" ? .destructive : .default
                a.addAction(UIAlertAction(title: d["title"] as? String, style: s))
            }
            if kind == "actionSheet", let pop = a.popoverPresentationController {
                pop.sourceView = root.view
                pop.sourceRect = CGRect(x: root.view.bounds.midX, y: 200, width: 1, height: 1)
            }
            return await presentOnRoot(a)
        case "sheet":
            let vc = UIViewController()
            vc.view.backgroundColor = .systemBackground
            if str(p, "detent") == "none" {
                vc.modalPresentationStyle = .formSheet
            } else if let sheet = vc.sheetPresentationController {
                sheet.detents = str(p, "detent") == "large" ? [.large()] : [.medium(), .large()]
                sheet.prefersGrabberVisible = bool(p, "grabber") ?? false
            }
            return await presentOnRoot(vc)
        case "menu":
            let actions = (p["items"] as? [[String: Any]] ?? []).map { d -> UIAction in
                UIAction(title: d["title"] as? String ?? "", image: (d["image"] as? String).flatMap { UIImage(systemName: $0) },
                         attributes: (d["destructive"] as? Bool) == true ? .destructive : []) { _ in }
            }
            var cfg = UIButton.Configuration.plain()
            cfg.title = "Menu"
            let b = UIButton(configuration: cfg)
            b.menu = UIMenu(children: actions)
            b.showsMenuAsPrimaryAction = true
            b.frame = CGRect(x: 40, y: 160, width: 100, height: 44)
            root.view.addSubview(b)
            b.layoutIfNeeded()
            if let interaction = b.contextMenuInteraction {
                let sel = NSSelectorFromString("_presentMenuAtLocation:")
                if interaction.responds(to: sel), let m = class_getInstanceMethod(type(of: interaction), sel) {
                    typealias Fn = @convention(c) (AnyObject, Selector, CGPoint) -> Void
                    let fn = unsafeBitCast(method_getImplementation(m), to: Fn.self)
                    fn(interaction, sel, CGPoint(x: 50, y: 22))
                } else {
                    note("  menu: _presentMenuAtLocation: unavailable")
                }
            }
            await sleep(0.8)
            return Built(view: b, fullScreen: true, teardown: { [weak self] in
                b.contextMenuInteraction?.dismissMenu()
                await self?.sleep(0.5)
                b.removeFromSuperview()
            })
        default:
            return nil
        }
    }

    // MARK: - Lists

    func buildList(_ p: [String: Any], width: CGFloat, height: CGFloat) -> Built {
        let appearance: UICollectionLayoutListConfiguration.Appearance
        switch str(p, "appearance") ?? "insetGrouped" {
        case "plain": appearance = .plain
        case "grouped": appearance = .grouped
        case "sidebar": appearance = .sidebar
        case "sidebarPlain": appearance = .sidebarPlain
        default: appearance = .insetGrouped
        }
        let sections = p["sections"] as? [[String: Any]] ?? []
        let prominent = str(p, "headerStyle") == "prominent"
        let layout: UICollectionViewCompositionalLayout
        if bool(p, "perSection") == true {
            // As apps build them: each section's own list configuration, with a header only where it has a title.
            layout = UICollectionViewCompositionalLayout { index, environment in
                var c = UICollectionLayoutListConfiguration(appearance: appearance)
                c.headerMode = sections[index]["header"] != nil ? .supplementary : .none
                c.footerMode = sections[index]["footer"] != nil ? .supplementary : .none
                return NSCollectionLayoutSection.list(using: c, layoutEnvironment: environment)
            }
        } else {
            var listConfig = UICollectionLayoutListConfiguration(appearance: appearance)
            listConfig.headerMode = sections.contains { $0["header"] != nil } ? .supplementary : .none
            listConfig.footerMode = sections.contains { $0["footer"] != nil } ? .supplementary : .none
            layout = UICollectionViewCompositionalLayout.list(using: listConfig)
        }
        let cv = UICollectionView(frame: CGRect(x: 0, y: 120, width: width, height: height), collectionViewLayout: layout)
        let ds = ListDataSource(sections: sections, appearance: appearance, prominent: prominent, adaptiveHeaders: str(p, "headerConfig") == "header")
        ds.register(cv)
        cv.dataSource = ds
        retained.append(ds)
        root.view.addSubview(cv)
        cv.reloadData()
        cv.layoutIfNeeded()
        for (si, s) in sections.enumerated() {
            for (ci, c) in (s["cells"] as? [[String: Any]] ?? []).enumerated() where (c["selected"] as? Bool) == true {
                cv.selectItem(at: IndexPath(item: ci, section: si), animated: false, scrollPosition: [])
            }
        }
        return Built(view: cv, fullScreen: false, teardown: { cv.removeFromSuperview() })
    }
}

@MainActor
final class ListDataSource: NSObject, UICollectionViewDataSource {
    let sections: [[String: Any]]
    let appearance: UICollectionLayoutListConfiguration.Appearance
    let prominent: Bool
    var cellReg: UICollectionView.CellRegistration<UICollectionViewListCell, [String: String]>!
    var headerReg: UICollectionView.SupplementaryRegistration<UICollectionViewListCell>!
    var footerReg: UICollectionView.SupplementaryRegistration<UICollectionViewListCell>!

    /// UIListContentConfiguration.header() / .footer() (iOS 18's adaptive styles, as apps use them) instead of the
    /// appearance-specific .groupedHeader() / .plainHeader() family.
    let adaptiveHeaders: Bool

    init(sections: [[String: Any]], appearance: UICollectionLayoutListConfiguration.Appearance, prominent: Bool, adaptiveHeaders: Bool = false) {
        self.sections = sections
        self.appearance = appearance
        self.prominent = prominent
        self.adaptiveHeaders = adaptiveHeaders
    }

    func cells(_ s: Int) -> [[String: Any]] { sections[s]["cells"] as? [[String: Any]] ?? [] }

    func register(_ cv: UICollectionView) {
        cellReg = UICollectionView.CellRegistration<UICollectionViewListCell, [String: String]> { cell, _, d in
            var content: UIListContentConfiguration
            switch d["config"] ?? "cell" {
            case "subtitleCell": content = .subtitleCell()
            case "valueCell": content = .valueCell()
            case "sidebarCell": content = .sidebarCell()
            case "sidebarSubtitleCell": content = .sidebarSubtitleCell()
            case "accompaniedSidebarCell": content = .accompaniedSidebarCell()
            default: content = .cell()
            }
            content.text = d["text"]
            content.secondaryText = d["secondaryText"]
            // Fonts as apps set them (textProperties.font / secondaryTextProperties.font = .preferredFont(forTextStyle:)).
            if let ts = d["textStyle"], let style = Tokens.textStyles.first(where: { $0.0 == ts })?.1 { content.textProperties.font = .preferredFont(forTextStyle: style) }
            if let ts = d["secondaryTextStyle"], let style = Tokens.textStyles.first(where: { $0.0 == ts })?.1 { content.secondaryTextProperties.font = .preferredFont(forTextStyle: style) }
            if let img = d["image"] { content.image = UIImage(systemName: img) }
            cell.contentConfiguration = content
            var accessories: [UICellAccessory] = []
            for a in (d["accessories"] ?? "").split(separator: ",") {
                switch a {
                case "disclosureIndicator": accessories.append(.disclosureIndicator())
                case "checkmark": accessories.append(.checkmark())
                case "detail": accessories.append(.detail())
                case "reorder": accessories.append(.reorder(displayed: .always))
                case "outlineDisclosure": accessories.append(.outlineDisclosure())
                default: break
                }
            }
            cell.accessories = accessories
        }
        let appearance = self.appearance
        let prominent = self.prominent
        let sections = self.sections
        let adaptive = self.adaptiveHeaders
        headerReg = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(elementKind: UICollectionView.elementKindSectionHeader) { view, _, ip in
            var c: UIListContentConfiguration
            switch appearance {
            case _ where adaptive: c = .header()
            case .plain: c = .plainHeader()
            case .sidebar, .sidebarPlain: c = .sidebarHeader()
            default: c = prominent ? .prominentInsetGroupedHeader() : .groupedHeader()
            }
            c.text = sections[ip.section]["header"] as? String
            view.contentConfiguration = c
        }
        footerReg = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(elementKind: UICollectionView.elementKindSectionFooter) { view, _, ip in
            var c: UIListContentConfiguration = adaptive ? .footer() : appearance == .plain ? .plainFooter() : .groupedFooter()
            c.text = sections[ip.section]["footer"] as? String
            view.contentConfiguration = c
        }
    }

    func numberOfSections(in collectionView: UICollectionView) -> Int { sections.count }
    func collectionView(_ collectionView: UICollectionView, numberOfItemsInSection section: Int) -> Int { cells(section).count }
    func collectionView(_ collectionView: UICollectionView, cellForItemAt indexPath: IndexPath) -> UICollectionViewCell {
        let raw = cells(indexPath.section)[indexPath.item]
        var d: [String: String] = [:]
        for (k, v) in raw {
            if let s = v as? String { d[k] = s }
            else if let a = v as? [String] { d[k] = a.joined(separator: ",") }
        }
        return collectionView.dequeueConfiguredReusableCell(using: cellReg, for: indexPath, item: d)
    }
    func collectionView(_ collectionView: UICollectionView, viewForSupplementaryElementOfKind kind: String, at indexPath: IndexPath) -> UICollectionReusableView {
        if kind == UICollectionView.elementKindSectionFooter {
            return collectionView.dequeueConfiguredReusableSupplementary(using: footerReg, for: indexPath)
        }
        return collectionView.dequeueConfiguredReusableSupplementary(using: headerReg, for: indexPath)
    }
}
