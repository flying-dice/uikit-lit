// Extracts SF Symbols outlines from an iOS runtime's CoreGlyphs catalog (the glyphs UIImage(systemName:) draws) into
// the kit's compact symbol data. Run through `npm run symbols:extract`, which finds the runtime and the names.
//
//   swift scripts/sf-symbols/extract.swift <CoreGlyphs.bundle> <names.txt> <out.json> <source label>
//
// Per symbol and scale (small, medium, large), every weight has the same point structure, so the data stores three
// weight masters (ultralight, regular, black) at 100 pt and draws the other weights as blends of two of them. The blend
// factors are measured across all symbols; where a weight's outline misses its blend by more than 1.5 quanta (common at
// medium scale), its correction is stored too, so every weight and scale comes out as CoreUI draws it. Each master
// carries the glyph's content bounds (UIImage.size), alignment rect (where the outline sits, y-down, inside them) and
// baseline. Symbols whose monochrome drawing has eraser layers (square.on.circle, person.2…) keep their layers in order,
// with each eraser's opacity; the rest are one outline. A raster check compares each drawing, as the kit renders it, with CoreUI's own.
import CoreGraphics
import Foundation

let args = CommandLine.arguments
guard args.count == 5 else { FileHandle.standardError.write("usage: extract.swift <CoreGlyphs.bundle> <names.txt> <out.json> <source>\n".data(using: .utf8)!); exit(2) }
let bundle = URL(fileURLWithPath: args[1])
var names = try! String(contentsOfFile: args[2], encoding: .utf8).split(separator: "\n").map(String.init).filter { !$0.isEmpty }

guard dlopen("/System/Library/PrivateFrameworks/CoreUI.framework/CoreUI", RTLD_NOW) != nil else { fatalError("CoreUI") }
let Catalog = NSClassFromString("CUICatalog") as! NSObject.Type
typealias InitURL = @convention(c) (AnyObject, Selector, NSURL, UnsafeMutablePointer<NSError?>?) -> AnyObject?
typealias Names = @convention(c) (AnyObject, Selector) -> NSArray
func openCatalog(_ url: URL) -> (catalog: NSObject, names: Set<String>)? {
  let allocated = Catalog.perform(NSSelectorFromString("alloc"))!.takeUnretainedValue() as! NSObject
  let initSel = NSSelectorFromString("initWithURL:error:")
  var error: NSError?
  guard FileManager.default.fileExists(atPath: url.path),
        let c = unsafeBitCast(allocated.method(for: initSel), to: InitURL.self)(allocated, initSel, url as NSURL, &error) as? NSObject else { return nil }
  let allSel = NSSelectorFromString("allImageNames")
  return (c, Set(unsafeBitCast(c.method(for: allSel), to: Names.self)(c, allSel) as! [String]))
}
guard let publicCatalog = openCatalog(bundle.appendingPathComponent("Assets.car")) else { fatalError("Can't open \(bundle.path)") }
// Apple's own apps (Settings' Bluetooth row…) also draw symbols from the private catalog beside it.
let privateCatalog = openCatalog(bundle.deletingLastPathComponent().appendingPathComponent("CoreGlyphsPrivate.bundle/Assets.car"))
var catalog = publicCatalog.catalog
let catalogNames = publicCatalog.names.union(privateCatalog?.names ?? [])
func use(_ name: String) { catalog = publicCatalog.names.contains(name) || privateCatalog == nil ? publicCatalog.catalog : privateCatalog!.catalog }

typealias Lookup = @convention(c) (AnyObject, Selector, NSString, Double, Int, Int, Int, Int, Double, NSString?) -> AnyObject?
let lookupSel = NSSelectorFromString("namedVectorGlyphWithName:scaleFactor:deviceIdiom:layoutDirection:glyphSize:glyphWeight:glyphPointSize:appearanceName:")
if names == ["--all"] { names = publicCatalog.names.sorted() }
let aliasTable = (NSDictionary(contentsOf: bundle.appendingPathComponent("name_aliases.strings")) as? [String: String]) ?? [:]

typealias PathGetter = @convention(c) (AnyObject, Selector) -> Unmanaged<CGPath>
typealias RectGetter = @convention(c) (AnyObject, Selector) -> CGRect
typealias DoubleGetter = @convention(c) (AnyObject, Selector) -> Double
typealias ImageGetter = @convention(c) (AnyObject, Selector) -> Unmanaged<CGImage>?
func get<T>(_ o: NSObject, _ name: String, _ t: T.Type) -> (T, Selector) { let s = NSSelectorFromString(name); return (unsafeBitCast(o.method(for: s), to: t), s) }
func rect(_ g: NSObject, _ name: String) -> CGRect { let (f, s) = get(g, name, RectGetter.self); return f(g, s) }
func double(_ g: NSObject, _ name: String) -> Double { let (f, s) = get(g, name, DoubleGetter.self); return f(g, s) }
func path(_ g: NSObject) -> CGPath { let (f, s) = get(g, "CGPath", PathGetter.self); return f(g, s).takeUnretainedValue() }
func image(_ g: NSObject) -> CGImage? { let (f, s) = get(g, "image", ImageGetter.self); return f(g, s)?.takeUnretainedValue() }
typealias ObjectGetter = @convention(c) (AnyObject, Selector) -> AnyObject?
typealias BoolGetter = @convention(c) (AnyObject, Selector) -> Bool
typealias OptionalPathGetter = @convention(c) (AnyObject, Selector) -> Unmanaged<CGPath>?
func object(_ o: NSObject, _ name: String) -> AnyObject? { let (f, s) = get(o, name, ObjectGetter.self); return f(o, s) }
func bool(_ o: NSObject, _ name: String) -> Bool { let (f, s) = get(o, name, BoolGetter.self); return f(o, s) }
func layerPath(_ l: NSObject) -> CGPath? { let (f, s) = get(l, "shape", OptionalPathGetter.self); return f(l, s)?.takeUnretainedValue() }

/// glyphSize 1 small, 2 medium, 3 large; glyphWeight 1 ultralight … 4 regular … 9 black; layoutDirection 0 any, 4 LTR, 5 RTL.
func glyph(_ name: String, size: Int, weight: Int, direction: Int, pointSize: Double = 100, scale: Double = 1) -> NSObject? {
  unsafeBitCast(catalog.method(for: lookupSel), to: Lookup.self)(catalog, lookupSel, name as NSString, scale, 1, direction, size, weight, pointSize, nil) as? NSObject
}

struct Outline { var commands = ""; var points: [Double] = [] }
func outline(_ p: CGPath) -> Outline {
  var o = Outline()
  p.applyWithBlock { e in
    let el = e.pointee
    let (letter, n): (Character, Int) = switch el.type {
      case .moveToPoint: ("M", 1)
      case .addLineToPoint: ("L", 1)
      case .addQuadCurveToPoint: ("Q", 2)
      case .addCurveToPoint: ("C", 3)
      case .closeSubpath: ("Z", 0)
      @unknown default: ("Z", 0)
    }
    o.commands.append(letter)
    for k in 0..<n { o.points.append(Double(el.points[k].x)); o.points.append(Double(el.points[k].y)) }
  }
  return o
}
/// [content x, y, w, h, alignment x, y, w, h, baseline] — y-up, in points at 100 pt.
func metrics(_ g: NSObject) -> [Double] {
  let cb = rect(g, "contentBoundsUnrounded"), ar = rect(g, "alignmentRectUnrounded")
  return [cb.minX, cb.minY, cb.width, cb.height, ar.minX, ar.minY, ar.width, ar.height, CGFloat(double(g, "baselineOffsetUnrounded"))].map { Double($0) }
}

let unit = 0.05 // coordinate quantum at 100 pt (≈ 0.0085 pt at 17 pt)
let q = { (v: Double) -> Int in Int((v / unit).rounded()) }
let metricUnit = 0.001 // metrics decide whole-pixel rounding of UIImage.size, so they're stored finer
let qm = { (v: Double) -> Int in Int((v / metricUnit).rounded()) }
/// Regular master as deltas from the previous coordinate on the same axis; other masters as differences from regular.
func encodeBase(_ pts: [Double]) -> String {
  var prev = [0, 0], out: [String] = []
  for (i, v) in pts.enumerated() { let n = q(v); out.append(String(n - prev[i % 2])); prev[i % 2] = n }
  return out.joined(separator: ",")
}
func encodeDiff(_ pts: [Double], from base: [Double]) -> String { zip(pts, base).map { String(q($0) - q($1)) }.joined(separator: ",") }

let weightNames = [1: "ultraLight", 2: "thin", 3: "light", 4: "regular", 5: "medium", 6: "semibold", 7: "bold", 8: "heavy", 9: "black"]
let scaleNames = ["", "small", "medium", "large"]

/// An eraser replaces what's beneath its shape with its own opacity: 0 cuts a gap (around an overlapping shape), 1 paints.
struct Layer { var outline: Outline; var eraser: Bool; var opacity = 1.0 }
/// The monochrome drawing: one outline, or every layer in order when some layer erases what's drawn before it.
func drawing(_ g: NSObject) -> [Layer] {
  let layers = (object(g, "monochromeLayers") as? [NSObject]) ?? []
  guard layers.contains(where: { bool($0, "isEraserLayer") }) else { return [Layer(outline: outline(path(g)), eraser: false)] }
  // The monochrome drawing composites its layers in order (CUIVectorGlyphLayer: shape, isEraserLayer, opacity).
  return layers.compactMap { l in layerPath(l).map { Layer(outline: outline($0), eraser: bool(l, "isEraserLayer"), opacity: double(l, "opacity")) } }
}
struct Variant {
  let layers: [Layer]; let metrics: [Double]
  var points: [Double] { layers.flatMap { $0.outline.points } + metrics }
  var structure: String { layers.map { $0.outline.commands + ($0.eraser ? "!\($0.opacity)" : "") }.joined(separator: "|") }
}
func variant(_ name: String, size: Int, weight: Int, direction: Int) -> Variant? {
  guard let g = glyph(name, size: size, weight: weight, direction: direction) else { return nil }
  return Variant(layers: drawing(g), metrics: metrics(g))
}
func variants(_ name: String, size: Int, direction: Int) -> [Int: Variant]? {
  var v: [Int: Variant] = [:]
  for w in 1...9 { v[w] = variant(name, size: size, weight: w, direction: direction) }
  guard v.count == 9 else { return nil }
  guard Set(v.values.map(\.structure)).count == 1 else { FileHandle.standardError.write("\(name) \(scaleNames[size]): weights differ in structure\n".data(using: .utf8)!); return nil }
  return v
}
func masters(_ v: [Int: Variant], _ w: Int) -> (Variant, Variant) { w < 4 ? (v[1]!, v[4]!) : (v[4]!, v[9]!) }

func resolve(_ raw: String) -> String? {
  if catalogNames.contains(raw) { return raw }
  if let target = aliasTable[raw], catalogNames.contains(target) { return target }
  return nil
}
/// Directional symbols (chevron.forward, arrow.uturn.backward…) only resolve for an explicit layout direction.
func direction(of name: String) -> Int { glyph(name, size: 2, weight: 4, direction: 0) == nil ? 4 : 0 }

// Pass 1: each scale's blend factor per weight, by least squares over the symbols (CoreUI's weight positions).
var num: [String: Double] = [:], den: [String: Double] = [:]
for raw in names.prefix(400) {
  guard let name = resolve(raw), publicCatalog.names.contains(name) else { continue }
  for size in 1...3 {
    guard let v = variants(name, size: size, direction: direction(of: name)) else { continue }
    for w in [2, 3, 5, 6, 7, 8] {
      let (lo, hi) = masters(v, w), p = v[w]!.points, a = lo.points, b = hi.points, key = "\(size)-\(w)"
      for i in 0..<p.count { num[key, default: 0] += (p[i] - a[i]) * (b[i] - a[i]); den[key, default: 0] += (b[i] - a[i]) * (b[i] - a[i]) }
    }
  }
}
var blendT: [String: Double] = [:]
for (k, n) in num { blendT[k] = den[k]! > 0 ? n / den[k]! : 0 }

var corrected: [String: Int] = [:]
var worstAfter: [(String, Double)] = []
/// One scale: metrics masters ("m" regular, "mu"/"mb" ultralight/black differences, "mc" corrections per weight) and
/// layers ("c" commands, "r" regular, "u"/"b" differences, "x" corrections per weight, "e" eraser).
func scaleEntry(_ name: String, size: Int, direction: Int) -> [String: Any]? {
  guard let v = variants(name, size: size, direction: direction) else { return nil }
  let (ul, reg, blk) = (v[1]!, v[4]!, v[9]!)
  let dq = { (x: Double) -> Double in Double(q(x)) * unit }, dqm = { (x: Double) -> Double in Double(qm(x)) * metricUnit }
  var layerCorrections = Array(repeating: [String: String](), count: reg.layers.count)
  var metricCorrections: [String: [Int]] = [:]
  for w in [2, 3, 5, 6, 7, 8] {
    let (lo, hi) = masters(v, w), t = blendT["\(size)-\(w)"] ?? 0
    let label = "\(name) \(scaleNames[size]) \(weightNames[w]!)"
    // Outlines
    let p = v[w]!.layers.flatMap { $0.outline.points }, a = lo.layers.flatMap { $0.outline.points }.map(dq), b = hi.layers.flatMap { $0.outline.points }.map(dq)
    let blended = (0..<p.count).map { a[$0] + t * (b[$0] - a[$0]) }
    let corr = (0..<p.count).map { q(p[$0] - blended[$0]) }
    if (corr.map(abs).max() ?? 0) >= 2 {
      var offset = 0
      for (i, l) in reg.layers.enumerated() {
        let n = l.outline.points.count
        layerCorrections[i][weightNames[w]!] = corr[offset..<(offset + n)].map(String.init).joined(separator: ",")
        offset += n
      }
      corrected[scaleNames[size], default: 0] += 1
      worstAfter.append((label, 0.5 * unit))
    } else {
      worstAfter.append((label, (0..<p.count).map { abs(p[$0] - blended[$0]) }.max() ?? 0))
    }
    // Metrics
    let pm = v[w]!.metrics, am = lo.metrics.map(dqm), bm = hi.metrics.map(dqm)
    let mcorr = (0..<pm.count).map { qm(pm[$0] - (am[$0] + t * (bm[$0] - am[$0]))) }
    if (mcorr.map(abs).max() ?? 0) >= 1 { metricCorrections[weightNames[w]!] = mcorr }
  }
  let layers: [[String: Any]] = reg.layers.indices.map { i in
    var l: [String: Any] = ["c": reg.layers[i].outline.commands, "r": encodeBase(reg.layers[i].outline.points),
                            "u": encodeDiff(ul.layers[i].outline.points, from: reg.layers[i].outline.points),
                            "b": encodeDiff(blk.layers[i].outline.points, from: reg.layers[i].outline.points)]
    if !layerCorrections[i].isEmpty { l["x"] = layerCorrections[i] }
    if reg.layers[i].eraser { l["e"] = 1 }
    if reg.layers[i].opacity != 1 { l["o"] = reg.layers[i].opacity }
    return l
  }
  var entry: [String: Any] = ["m": reg.metrics.map(qm), "mu": zip(ul.metrics, reg.metrics).map { qm($0) - qm($1) },
                              "mb": zip(blk.metrics, reg.metrics).map { qm($0) - qm($1) }, "l": layers]
  if !metricCorrections.isEmpty { entry["mc"] = metricCorrections }
  return entry
}

/// Mean absolute alpha difference (relative to ink) between CoreUI's raster of a glyph (its alignment rect) and the
/// drawing filled with the nonzero rule, erasers replacing what's beneath them, as the kit renders it.
func rasterDifference(_ g: NSObject) -> Double? {
  guard let img = image(g) else { return nil }
  let w = img.width, h = img.height
  let space = CGColorSpaceCreateDeviceGray()
  func context() -> CGContext { CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w, space: space, bitmapInfo: CGImageAlphaInfo.alphaOnly.rawValue)! }
  let theirs = context(); theirs.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
  let ours = context()
  ours.translateBy(x: 0, y: CGFloat(h)); ours.scaleBy(x: 1, y: -1) // outlines are y-down
  for layer in drawing(g) {
    let p = CGMutablePath()
    var i = 0
    for c in layer.outline.commands {
      let pt = { (k: Int) in CGPoint(x: layer.outline.points[i + 2 * k], y: layer.outline.points[i + 2 * k + 1]) }
      switch c {
        case "M": p.move(to: pt(0)); i += 2
        case "L": p.addLine(to: pt(0)); i += 2
        case "Q": p.addQuadCurve(to: pt(1), control: pt(0)); i += 4
        case "C": p.addCurve(to: pt(2), control1: pt(0), control2: pt(1)); i += 6
        default: p.closeSubpath()
      }
    }
    ours.setBlendMode(layer.eraser ? .copy : .normal)
    ours.setFillColor(gray: 0, alpha: layer.opacity)
    ours.addPath(p); ours.fillPath(using: .winding)
  }
  let a = theirs.data!.assumingMemoryBound(to: UInt8.self), b = ours.data!.assumingMemoryBound(to: UInt8.self)
  var diff = 0.0, ink = 0.0
  for i in 0..<(w * h) { diff += abs(Double(a[i]) - Double(b[i])) / 255; ink += Double(a[i]) / 255 }
  return ink > 0 ? diff / ink : 0
}

var symbols: [String: Any] = [:]
var aliasesOut: [String: String] = [:]
var missing: [String] = []
var rasterReport: [(String, Double)] = []
var layered = 0
for raw in names {
  guard let name = resolve(raw) else { missing.append(raw); continue }
  if name != raw { aliasesOut[raw] = name }
  if symbols[name] != nil { continue }
  use(name)
  let ltr = direction(of: name)
  var scales: [[String: Any]] = []
  for size in 1...3 { guard let s = scaleEntry(name, size: size, direction: ltr) else { break }; scales.append(s) }
  guard scales.count == 3 else { missing.append(raw); continue }
  var entry: [String: Any] = ["s": scales]
  if !publicCatalog.names.contains(name) { entry["p"] = 1 }
  if ((scales[1]["l"] as? [Any])?.count ?? 1) > 1 { layered += 1 }
  if ltr == 4, let l = glyph(name, size: 2, weight: 4, direction: 4), let r = glyph(name, size: 2, weight: 4, direction: 5) {
    // Right-to-left: usually the left-to-right drawing mirrored; store the RTL masters when it's a different drawing.
    // A mirror reverses contour direction, so compare the x coordinates as sets.
    let lo = outline(path(l)), ro = outline(path(r)), width = metrics(l)[6]
    var mirrored = lo.commands.count == ro.commands.count && lo.points.count == ro.points.count
    if mirrored {
      let lx = stride(from: 0, to: lo.points.count, by: 2).map { width - lo.points[$0] }.sorted()
      let rx = stride(from: 0, to: ro.points.count, by: 2).map { ro.points[$0] }.sorted()
      mirrored = zip(lx, rx).allSatisfy { abs($0 - $1) < 0.2 }
    }
    if mirrored { entry["d"] = "mirror" }
    else {
      var rtl: [[String: Any]] = []
      for size in 1...3 { if let s = scaleEntry(name, size: size, direction: 5) { rtl.append(s) } }
      entry[rtl.count == 3 ? "rtl" : "d"] = rtl.count == 3 ? rtl : "mirror"
    }
  }
  symbols[name] = entry
  if let g = glyph(name, size: 2, weight: 4, direction: ltr), let d = rasterDifference(g) { rasterReport.append((name, d)) }
}
for (old, new) in aliasTable where symbols[new] != nil { aliasesOut[old] = new }

var weights: [String: [String: Double]] = [:]
for (k, t) in blendT { let p = k.split(separator: "-").map { Int($0)! }; weights[scaleNames[p[0]], default: [:]][weightNames[p[1]]!] = t }
let out: [String: Any] = ["source": args[4], "unit": unit, "metricUnit": metricUnit, "pointSize": 100, "weights": weights, "aliases": aliasesOut, "symbols": symbols]
try! JSONSerialization.data(withJSONObject: out, options: [.sortedKeys]).write(to: URL(fileURLWithPath: args[3]))

print("symbols \(symbols.count) (\(layered) with eraser layers), aliases \(aliasesOut.count), names not in this runtime: \(missing.count)")
for size in 1...3 { print("blend \(scaleNames[size]): " + [2, 3, 5, 6, 7, 8].map { "\(weightNames[$0]!) \(String(format: "%.5f", blendT["\(size)-\($0)"] ?? 0))" }.joined(separator: "  ") + "  corrected: \(corrected[scaleNames[size]] ?? 0)") }
print("largest error after corrections (units at 100 pt): " + worstAfter.sorted { $0.1 > $1.1 }.prefix(3).map { "\($0.0) \(String(format: "%.3f", $0.1))" }.joined(separator: "; "))
let sortedRaster = rasterReport.sorted { $0.1 > $1.1 }
print("raster check vs CoreUI (mean |Δalpha| / ink): median \(String(format: "%.4f", sortedRaster.isEmpty ? 0 : sortedRaster[sortedRaster.count / 2].1)), worst " + sortedRaster.prefix(5).map { "\($0.0) \(String(format: "%.4f", $0.1))" }.joined(separator: "; "))
