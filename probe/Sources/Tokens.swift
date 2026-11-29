import UIKit
import CoreText

/// Non-view token extraction: colors, typography, SF tracking, bezier paths, symbol boxes.
@MainActor
enum Tokens {
    static let colorTable: [(String, UIColor)] = [
        ("systemRed", .systemRed), ("systemGreen", .systemGreen), ("systemBlue", .systemBlue), ("systemOrange", .systemOrange),
        ("systemYellow", .systemYellow), ("systemPink", .systemPink), ("systemPurple", .systemPurple), ("systemTeal", .systemTeal),
        ("systemIndigo", .systemIndigo), ("systemBrown", .systemBrown), ("systemMint", .systemMint), ("systemCyan", .systemCyan),
        ("systemGray", .systemGray), ("systemGray2", .systemGray2), ("systemGray3", .systemGray3), ("systemGray4", .systemGray4),
        ("systemGray5", .systemGray5), ("systemGray6", .systemGray6), ("tintColor", .tintColor),
        ("label", .label), ("secondaryLabel", .secondaryLabel), ("tertiaryLabel", .tertiaryLabel), ("quaternaryLabel", .quaternaryLabel),
        ("link", .link), ("placeholderText", .placeholderText), ("separator", .separator), ("opaqueSeparator", .opaqueSeparator),
        ("systemBackground", .systemBackground), ("secondarySystemBackground", .secondarySystemBackground),
        ("tertiarySystemBackground", .tertiarySystemBackground), ("systemGroupedBackground", .systemGroupedBackground),
        ("secondarySystemGroupedBackground", .secondarySystemGroupedBackground), ("tertiarySystemGroupedBackground", .tertiarySystemGroupedBackground),
        ("systemFill", .systemFill), ("secondarySystemFill", .secondarySystemFill), ("tertiarySystemFill", .tertiarySystemFill),
        ("quaternarySystemFill", .quaternarySystemFill), ("lightText", .lightText), ("darkText", .darkText),
        ("black", .black), ("darkGray", .darkGray), ("lightGray", .lightGray), ("white", .white), ("gray", .gray), ("red", .red),
        ("green", .green), ("blue", .blue), ("cyan", .cyan), ("yellow", .yellow), ("magenta", .magenta), ("orange", .orange),
        ("purple", .purple), ("brown", .brown), ("clear", .clear),
    ]

    static func traits(_ v: [String: Any]) -> UITraitCollection {
        UITraitCollection { t in
            t.userInterfaceStyle = (v["style"] as? String) == "dark" ? .dark : .light
            t.accessibilityContrast = (v["contrast"] as? String) == "high" ? .high : .normal
            t.userInterfaceLevel = (v["level"] as? String) == "elevated" ? .elevated : .base
        }
    }

    /// name → variant → hex (#RRGGBBAA)
    static func colors(variants: [[String: Any]]) -> [String: Any] {
        var out: [String: Any] = [:]
        for (name, color) in colorTable {
            var entry: [String: Any] = [:]
            for v in variants {
                guard let vname = v["name"] as? String else { continue }
                entry[vname] = Dump.color(color, traits(v))?["hex"] as Any
            }
            out[name] = entry
        }
        return out
    }

    static let textStyles: [(String, UIFont.TextStyle)] = [
        ("largeTitle", .largeTitle), ("title1", .title1), ("title2", .title2), ("title3", .title3), ("headline", .headline),
        ("body", .body), ("callout", .callout), ("subheadline", .subheadline), ("footnote", .footnote),
        ("caption1", .caption1), ("caption2", .caption2),
    ]
    static let categories: [(String, UIContentSizeCategory)] = [
        ("extraSmall", .extraSmall), ("small", .small), ("medium", .medium), ("large", .large), ("extraLarge", .extraLarge),
        ("extraExtraLarge", .extraExtraLarge), ("extraExtraExtraLarge", .extraExtraExtraLarge),
        ("accessibilityMedium", .accessibilityMedium), ("accessibilityLarge", .accessibilityLarge),
        ("accessibilityExtraLarge", .accessibilityExtraLarge), ("accessibilityExtraExtraLarge", .accessibilityExtraExtraLarge),
        ("accessibilityExtraExtraExtraLarge", .accessibilityExtraExtraExtraLarge),
    ]

    static func typography() -> [String: Any] {
        var styles: [String: Any] = [:]
        for (cname, cat) in categories {
            var row: [String: Any] = [:]
            let tc = UITraitCollection(preferredContentSizeCategory: cat)
            for (sname, style) in textStyles {
                let f = UIFont.preferredFont(forTextStyle: style, compatibleWith: tc)
                var d = Dump.font(f)
                if let bold = f.fontDescriptor.withSymbolicTraits(.traitBold) {
                    d["emphasized"] = Dump.font(UIFont(descriptor: bold, size: 0))
                }
                row[sname] = d
            }
            styles[cname] = row
        }
        // Tracking: parse the system font's 'trak' table, and measure a reference string for verification.
        var tracking: [String: Any] = [:]
        var widths: [String: Any] = [:]
        let sample = "Hamburgefonstiv 0123456789"
        for size in Array(6...80) + [88, 96] {
            let f = UIFont.systemFont(ofSize: CGFloat(size))
            if let t = trakTracking(f) { tracking[String(size)] = t }
            widths[String(size)] = Dump.r((sample as NSString).size(withAttributes: [.font: f]).width)
        }
        let semibold17 = UIFont.systemFont(ofSize: 17, weight: .semibold)
        return [
            "styles": styles, "tracking": tracking, "sampleWidths": widths, "sample": sample,
            "systemFont17": Dump.font(UIFont.systemFont(ofSize: 17)), "systemFont17Semibold": Dump.font(semibold17),
        ]
    }

    /// The font variation CoreText applies for each design × weight × size (wght, opsz, YAXS…), the font file it
    /// resolves to, and reference string widths, so the kit's bundled web fonts can be checked against iOS.
    static func fonts() -> [String: Any] {
        func tagString(_ t: Int) -> String {
            String(bytes: [24, 16, 8, 0].map { UInt8((t >> $0) & 0xff) }, encoding: .ascii) ?? String(t)
        }
        func variation(_ f: UIFont) -> [String: Any] {
            let ct = f as CTFont
            var d: [String: Any] = ["name": f.fontName]
            if let v = CTFontCopyVariation(ct) as? [NSNumber: NSNumber] {
                for (k, val) in v { d[tagString(k.intValue)] = (val.doubleValue * 1000).rounded() / 1000 }
            }
            if let url = CTFontCopyAttribute(ct, kCTFontURLAttribute) as? URL { d["file"] = url.lastPathComponent }
            if let t = trakTracking(f) { d["trak"] = t }
            return d
        }
        let weights: [(String, UIFont.Weight)] = [
            ("ultraLight", .ultraLight), ("thin", .thin), ("light", .light), ("regular", .regular), ("medium", .medium),
            ("semibold", .semibold), ("bold", .bold), ("heavy", .heavy), ("black", .black),
        ]
        let designs: [(String, UIFontDescriptor.SystemDesign)] = [("default", .default), ("rounded", .rounded), ("serif", .serif), ("monospaced", .monospaced)]
        let sample = "Hamburgefonstiv 0123456789"
        let sizes: [CGFloat] = [11, 13, 15, 17, 20, 22, 28, 34, 48, 96]
        func font(_ design: UIFontDescriptor.SystemDesign, _ w: UIFont.Weight, _ size: CGFloat, italic: Bool = false) -> UIFont? {
            guard var desc = UIFont.systemFont(ofSize: size, weight: w).fontDescriptor.withDesign(design) else { return nil }
            // withSymbolicTraits replaces the traits: keep bold (semibold and heavier) or CoreText resets the weight.
            if italic { guard let it = desc.withSymbolicTraits(desc.symbolicTraits.union(.traitItalic)) else { return nil }; desc = it }
            return UIFont(descriptor: desc, size: size)
        }
        var variations: [String: Any] = [:]
        var widths: [String: Any] = [:]
        for (dn, design) in designs {
            for italic in [false, true] {
                let key = dn + (italic ? "-italic" : "")
                var vByWeight: [String: Any] = [:]
                var wByWeight: [String: Any] = [:]
                for (wn, w) in weights {
                    var vBySize: [String: Any] = [:]
                    var wBySize: [String: Any] = [:]
                    for size in sizes {
                        guard let f = font(design, w, size, italic: italic) else { continue }
                        vBySize[String(Int(size))] = variation(f)
                        wBySize[String(Int(size))] = Dump.r((sample as NSString).size(withAttributes: [.font: f]).width)
                    }
                    vByWeight[wn] = vBySize
                    wByWeight[wn] = wBySize
                }
                variations[key] = vByWeight
                widths[key] = wByWeight
            }
        }
        var monospacedSystemFont: [String: Any] = [:]
        for (wn, w) in weights { monospacedSystemFont[wn] = variation(UIFont.monospacedSystemFont(ofSize: 17, weight: w)) }
        var styles: [String: Any] = [:]
        for (sname, style) in textStyles {
            let f = UIFont.preferredFont(forTextStyle: style)
            var d = variation(f)
            if let bold = f.fontDescriptor.withSymbolicTraits(.traitBold) { d["emphasized"] = variation(UIFont(descriptor: bold, size: 0)) }
            styles[sname] = d
        }
        return ["sample": sample, "variations": variations, "sampleWidths": widths, "monospacedSystemFont": monospacedSystemFont, "textStyles": styles]
    }

    /// Tracking (points) of track 0 from the font's 'trak' table, interpolated at the font's size.
    static func trakTracking(_ font: UIFont) -> Double? {
        let ct = font as CTFont
        guard let data = CTFontCopyTable(ct, CTFontTableTag(kCTFontTableTrak), []) as Data?, data.count > 12 else { return nil }
        func u16(_ o: Int) -> Int { Int(data[o]) << 8 | Int(data[o + 1]) }
        func u32(_ o: Int) -> Int { u16(o) << 16 | u16(o + 2) }
        func fixed(_ o: Int) -> Double { Double(Int32(bitPattern: UInt32(u32(o)))) / 65536 }
        func fword(_ o: Int) -> Double { Double(Int16(bitPattern: UInt16(u16(o)))) }
        let horizOffset = u16(6)
        guard horizOffset > 0, horizOffset + 8 <= data.count else { return nil }
        let nTracks = u16(horizOffset), nSizes = u16(horizOffset + 2), sizeTableOffset = u32(horizOffset + 4)
        guard nSizes > 0 else { return nil }
        var sizes: [Double] = []
        for i in 0..<nSizes { sizes.append(fixed(sizeTableOffset + i * 4)) }
        for t in 0..<nTracks {
            let entry = horizOffset + 8 + t * 8
            guard fixed(entry) == 0 else { continue }
            let valuesOffset = u16(entry + 6)
            let values = (0..<nSizes).map { fword(valuesOffset + $0 * 2) }
            let size = Double(font.pointSize)
            var v: Double
            if size <= sizes.first! { v = values.first! }
            else if size >= sizes.last! { v = values.last! }
            else {
                var i = 0
                while i < sizes.count - 1 && sizes[i + 1] < size { i += 1 }
                let f = (size - sizes[i]) / (sizes[i + 1] - sizes[i])
                v = values[i] + (values[i + 1] - values[i]) * f
            }
            let upem = Double(CTFontGetUnitsPerEm(ct))
            // CoreText truncates the interpolated value to whole font units (fitted to measured string widths at every size).
            return (v.rounded(.towardZero) / upem * size * 1000).rounded() / 1000
        }
        return nil
    }

    static func bezier(cases: [[Double]]) -> [[String: Any]] {
        cases.map { c in
            let rect = CGRect(x: 0, y: 0, width: c[0], height: c[1])
            let path = UIBezierPath(roundedRect: rect, cornerRadius: CGFloat(c[2])).cgPath
            var elements: [[Any]] = []
            path.applyWithBlock { el in
                let e = el.pointee
                let n: Int
                let type: String
                switch e.type {
                case .moveToPoint: n = 1; type = "M"
                case .addLineToPoint: n = 1; type = "L"
                case .addQuadCurveToPoint: n = 2; type = "Q"
                case .addCurveToPoint: n = 3; type = "C"
                case .closeSubpath: n = 0; type = "Z"
                @unknown default: n = 0; type = "?"
                }
                var item: [Any] = [type]
                for i in 0..<n { item.append(Dump.r(e.points[i].x)); item.append(Dump.r(e.points[i].y)) }
                elements.append(item)
            }
            return ["width": c[0], "height": c[1], "radius": c[2], "elements": elements]
        }
    }

    /// UIBezierPath(roundedRect:cornerRadius:) sampled over half-side/radius ratios (kx, ky) at r = 100,
    /// covering the regime where the continuous curve no longer fits and UIKit morphs it toward a capsule.
    static func bezierGrid() -> [String: Any] {
        let ks: [Double] = [1.0, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3, 1.35, 1.4, 1.45, 1.5, 1.52866483, 1.6]
        var paths: [[String: Any]] = []
        for kx in ks {
            for ky in ks where ky <= kx {
                let c = bezier(cases: [[2 * kx * 100, 2 * ky * 100, 100]])
                if var p = c.first { p["kx"] = kx; p["ky"] = ky; paths.append(p) }
            }
        }
        return ["radius": 100, "ks": ks, "paths": paths]
    }

    static func symbolBoxes(names: [String]) -> [String: Any] {
        var out: [String: Any] = [:]
        let configs: [(String, UIImage.SymbolConfiguration)] = [
            ("17", UIImage.SymbolConfiguration(pointSize: 17)),
            ("17-semibold", UIImage.SymbolConfiguration(pointSize: 17, weight: .semibold)),
            ("17-small", UIImage.SymbolConfiguration(pointSize: 17, weight: .regular, scale: .small)),
            ("17-large", UIImage.SymbolConfiguration(pointSize: 17, weight: .regular, scale: .large)),
            ("body-large", UIImage.SymbolConfiguration(textStyle: .body, scale: .large)),
            // Exact configurations bars ask for (<size>-<weight>-<scale>, from preferredSymbolConfiguration in the dumps):
            // UITabBar item images (pointSize 18, medium, large) and the floating tab bar's (body = 17, medium).
            ("18-medium-large", UIImage.SymbolConfiguration(pointSize: 18, weight: .medium, scale: .large)),
            ("17-medium-medium", UIImage.SymbolConfiguration(pointSize: 17, weight: .medium, scale: .medium)),
        ]
        for name in names {
            var entry: [String: Any] = [:]
            for (k, cfg) in configs {
                if let img = UIImage(systemName: name, withConfiguration: cfg) {
                    entry[k] = [Dump.r(img.size.width), Dump.r(img.size.height), Dump.r(img.baselineOffsetFromBottom ?? 0)]
                }
            }
            out[name] = entry
        }
        return out
    }
}
