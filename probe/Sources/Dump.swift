import UIKit

/// Serialises UIKit objects into JSON-compatible dictionaries.
@MainActor
enum Dump {
    static func r(_ v: CGFloat) -> Double { v.isFinite ? (Double(v) * 1000).rounded() / 1000 : 0 }

    static func rect(_ f: CGRect) -> [Double] { [r(f.origin.x), r(f.origin.y), r(f.size.width), r(f.size.height)] }

    static func insets(_ i: NSDirectionalEdgeInsets) -> [Double] { [r(i.top), r(i.leading), r(i.bottom), r(i.trailing)] }
    static func insets(_ i: UIEdgeInsets) -> [Double] { [r(i.top), r(i.left), r(i.bottom), r(i.right)] }

    /// sRGB components 0–1 plus a #RRGGBBAA string.
    static func color(_ c: UIColor?, _ traits: UITraitCollection) -> [String: Any]? {
        guard let c else { return nil }
        return cgColor(c.resolvedColor(with: traits).cgColor)
    }

    static func cgColor(_ cg: CGColor?) -> [String: Any]? {
        guard let cg else { return nil }
        guard let srgb = CGColorSpace(name: CGColorSpace.extendedSRGB),
              let conv = cg.converted(to: srgb, intent: .defaultIntent, options: nil),
              let comps = conv.components else {
            return ["description": String(describing: cg)]
        }
        var rgba: [CGFloat]
        if comps.count >= 4 { rgba = Array(comps.prefix(4)) }
        else if comps.count == 2 { rgba = [comps[0], comps[0], comps[0], comps[1]] }
        else { return ["description": String(describing: cg)] }
        let clamp = { (x: CGFloat) -> Int in Int((min(1, max(0, x)) * 255).rounded()) }
        let hex = String(format: "#%02X%02X%02X%02X", clamp(rgba[0]), clamp(rgba[1]), clamp(rgba[2]), clamp(rgba[3]))
        return ["rgba": rgba.map { r($0 * 1000) / 1000 }, "hex": hex]
    }

    static func font(_ f: UIFont) -> [String: Any] {
        var weight: Double = 0
        if let traits = f.fontDescriptor.object(forKey: .traits) as? [UIFontDescriptor.TraitKey: Any],
           let w = traits[.weight] as? NSNumber { weight = w.doubleValue }
        var d: [String: Any] = [
            "name": f.fontName, "family": f.familyName, "pointSize": r(f.pointSize), "weight": weight,
            "lineHeight": r(f.lineHeight), "ascender": r(f.ascender), "descender": r(f.descender),
            "leading": r(f.leading), "capHeight": r(f.capHeight), "xHeight": r(f.xHeight),
        ]
        if let style = f.fontDescriptor.object(forKey: .textStyle) as? String { d["textStyle"] = style }
        return d
    }

    static func filter(_ f: Any) -> [String: Any] {
        var d: [String: Any] = ["description": String(describing: f)]
        let keys = ["name", "type", "enabled", "inputRadius", "inputAmount", "inputNormalizeEdges", "inputQuality",
                    "inputHardEdges", "inputBias", "inputReversed", "inputScale", "inputColor", "inputColorMatrix",
                    "inputValues", "inputIntermediateBitDepth", "inputDither"]
        for k in keys {
            guard let v = PBSafeValueForKey(f as AnyObject, k) else { continue }
            if let n = v as? NSNumber { d[k] = n }
            else if let s = v as? String { d[k] = s }
            else if let m = PBColorMatrixFromValue(v) { d[k] = m }
            else {
                let obj = v as AnyObject
                if CFGetTypeID(obj) == CGColor.typeID { d[k] = cgColor(unsafeBitCast(obj, to: CGColor.self)) }
                else { d[k] = String(describing: v) }
            }
        }
        return d
    }

    static func layer(_ l: CALayer, root: UIView, isViewLayer: Bool) -> [String: Any] {
        var d: [String: Any] = [:]
        if !isViewLayer {
            d["layerClass"] = NSStringFromClass(type(of: l))
            d["frame"] = rect(l.convert(l.bounds, to: root.layer))
            if let bg = l.backgroundColor { d["backgroundColor"] = cgColor(bg) }
            if l.opacity < 1 { d["opacity"] = l.opacity }
            if l.isHidden { d["hidden"] = true }
        }
        if l.cornerRadius > 0 {
            d["cornerRadius"] = r(l.cornerRadius)
            d["cornerCurve"] = l.cornerCurve.rawValue
            d["maskedCorners"] = l.maskedCorners.rawValue
        }
        if l.masksToBounds { d["masksToBounds"] = true }
        if l.borderWidth > 0 { d["borderWidth"] = r(l.borderWidth); d["borderColor"] = cgColor(l.borderColor) }
        if l.shadowOpacity > 0 {
            let shadow: [String: Any] = ["color": cgColor(l.shadowColor) as Any, "opacity": l.shadowOpacity,
                                         "offset": [r(l.shadowOffset.width), r(l.shadowOffset.height)], "radius": r(l.shadowRadius)]
            d["shadow"] = shadow
        }
        if let fs = l.filters, !fs.isEmpty { d["filters"] = fs.map { filter($0) } }
        if let fs = l.backgroundFilters, !fs.isEmpty { d["backgroundFilters"] = fs.map { filter($0) } }
        if let cf = l.compositingFilter { d["compositingFilter"] = String(describing: cf) }
        if let shape = l as? CAShapeLayer {
            d["fillColor"] = cgColor(shape.fillColor)
            d["strokeColor"] = cgColor(shape.strokeColor)
            d["lineWidth"] = r(shape.lineWidth)
            if let p = shape.path { d["pathBounds"] = rect(p.boundingBox) }
        }
        if let mask = l.mask { d["mask"] = layer(mask, root: root, isViewLayer: false) }
        // Non-view sublayers (backdrops, shape layers, gradient layers…)
        let viewLayers = Set((l.delegate as? UIView)?.subviews.map { ObjectIdentifier($0.layer) } ?? [])
        let extra = (l.sublayers ?? []).filter { !viewLayers.contains(ObjectIdentifier($0)) && !($0.delegate is UIView) }
        if !extra.isEmpty { d["sublayers"] = extra.map { layer($0, root: root, isViewLayer: false) } }
        return d
    }

    /// Where a (resizable) image actually paints inside its image view: the bounding box of pixels with
    /// alpha ≥ 16/255 (separators are drawn translucent), in root coordinates. Frames alone don't say this (a segmented control's 1 × 16 divider image
    /// is stretched into a 1 × 32 view). Skipped for large views.
    static func paintedBounds(_ iv: UIImageView, root: UIView) -> [Double]? {
        let size = iv.bounds.size
        let scale = iv.traitCollection.displayScale
        guard size.width > 0, size.height > 0, size.width * size.height <= 200_000 else { return nil }
        let w = Int((size.width * scale).rounded(.up)), h = Int((size.height * scale).rounded(.up))
        var px = [UInt8](repeating: 0, count: w * h * 4)
        let drawn: Bool = px.withUnsafeMutableBytes { buf in
            guard let ctx = CGContext(data: buf.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                                      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
            ctx.translateBy(x: 0, y: CGFloat(h)); ctx.scaleBy(x: scale, y: -scale)
            iv.layer.render(in: ctx)
            return true
        }
        guard drawn else { return nil }
        var minX = w, minY = h, maxX = -1, maxY = -1
        for y in 0..<h { for x in 0..<w where px[(y * w + x) * 4 + 3] >= 16 {
            minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
        } }
        guard maxX >= 0 else { return [] }
        let local = CGRect(x: CGFloat(minX) / scale, y: CGFloat(minY) / scale,
                           width: CGFloat(maxX - minX + 1) / scale, height: CGFloat(maxY - minY + 1) / scale)
        return rect(iv.convert(local, to: root))
    }

    static func view(_ v: UIView, root: UIView, depth: Int = 0) -> [String: Any] {
        var d: [String: Any] = ["class": NSStringFromClass(type(of: v))]
        d["frame"] = rect(v.convert(v.bounds, to: root))
        if v.isHidden { d["hidden"] = true }
        if v.alpha < 1 { d["alpha"] = r(v.alpha) }
        if let bg = v.backgroundColor { d["backgroundColor"] = color(bg, v.traitCollection) }
        d["tintColor"] = color(v.tintColor, v.traitCollection)
        let lm = v.directionalLayoutMargins
        if lm != NSDirectionalEdgeInsets(top: 8, leading: 8, bottom: 8, trailing: 8) { d["layoutMargins"] = insets(lm) }
        if v.safeAreaInsets != .zero { d["safeAreaInsets"] = insets(v.safeAreaInsets) }
        let ics = v.intrinsicContentSize
        if ics.width != UIView.noIntrinsicMetric || ics.height != UIView.noIntrinsicMetric {
            d["intrinsicContentSize"] = [r(ics.width), r(ics.height)]
        }
        for (k, val) in layer(v.layer, root: root, isViewLayer: true) { d[k] = val }
        if let l = v as? UILabel {
            var info: [String: Any] = ["text": l.text ?? "", "font": font(l.font), "numberOfLines": l.numberOfLines,
                                       "textAlignment": l.textAlignment.rawValue]
            info["textColor"] = color(l.textColor, l.traitCollection)
            if let at = l.attributedText, at.length > 0 {
                if let kern = at.attribute(.kern, at: 0, effectiveRange: nil) as? NSNumber { info["kern"] = kern }
                if let f = at.attribute(.font, at: 0, effectiveRange: nil) as? UIFont { info["attributedFont"] = font(f) }
                if let c = at.attribute(.foregroundColor, at: 0, effectiveRange: nil) as? UIColor { info["attributedColor"] = color(c, l.traitCollection) }
                if let ps = at.attribute(.paragraphStyle, at: 0, effectiveRange: nil) as? NSParagraphStyle {
                    let para: [String: Any] = ["lineHeightMultiple": ps.lineHeightMultiple, "minimumLineHeight": ps.minimumLineHeight,
                                               "maximumLineHeight": ps.maximumLineHeight, "lineSpacing": ps.lineSpacing]
                    info["paragraph"] = para
                }
            }
            d["label"] = info
        }
        if let iv = v as? UIImageView, let img = iv.image {
            var info: [String: Any] = ["size": [r(img.size.width), r(img.size.height)], "description": img.description,
                                       "isSymbol": img.isSymbolImage, "renderingMode": img.renderingMode.rawValue]
            if let b = img.baselineOffsetFromBottom { info["baselineOffsetFromBottom"] = r(b) }
            if let sc = iv.preferredSymbolConfiguration { info["preferredSymbolConfiguration"] = sc.description }
            if let sc = img.symbolConfiguration { info["symbolConfiguration"] = sc.description }
            if !img.isSymbolImage, let pb = paintedBounds(iv, root: root) { info["paintedBounds"] = pb }
            d["image"] = info
        }
        if let ve = v as? UIVisualEffectView { d["effect"] = String(describing: ve.effect) }
        if let tf = v as? UITextField {
            let info: [String: Any] = ["placeholder": tf.placeholder ?? "", "borderStyle": tf.borderStyle.rawValue,
                                       "font": tf.font.map { font($0) } as Any]
            d["textField"] = info
        }
        if depth < 40 {
            let subs = v.subviews.map { view($0, root: root, depth: depth + 1) }
            if !subs.isEmpty { d["subviews"] = subs }
        }
        return d
    }
}
