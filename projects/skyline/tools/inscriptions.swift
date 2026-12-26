// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Optional macOS authoring step. Shape only the four plaque inscriptions in
// visual order. The build uses the resulting relief art and needs no fonts.
import Foundation
import CoreGraphics
import CoreText

let font = CTFontCreateWithName("DecoTypeNaskh" as CFString, 180, nil)
let name = CTFontCopyPostScriptName(font) as String
FileHandle.standardError.write(Data((name + "\n").utf8))
typealias Outline = [[[Double]]]
func shape(_ text: String) -> Outline {
    let attr = NSAttributedString(string: text, attributes: [
        NSAttributedString.Key(kCTFontAttributeName as String): font
    ])
    let line = CTLineCreateWithAttributedString(attr)
    var result: Outline = []
    for run in CTLineGetGlyphRuns(line) as! [CTRun] {
        let font = (CTRunGetAttributes(run) as NSDictionary)[kCTFontAttributeName] as! CTFont
        let count = CTRunGetGlyphCount(run)
        var glyphs = Array(repeating: CGGlyph(), count: count)
        var positions = Array(repeating: CGPoint.zero, count: count)
        CTRunGetGlyphs(run, CFRange(location: 0, length: count), &glyphs)
        CTRunGetPositions(run, CFRange(location: 0, length: count), &positions)
        for i in 0..<count {
            precondition(glyphs[i] != 0)
            guard let path = CTFontCreatePathForGlyph(font, glyphs[i], nil) else { continue }
            var points = [[Double]]()
            func lineTo(_ p: CGPoint) {
                points.append([p.x+positions[i].x, p.y+positions[i].y])
            }
            var o = CGPoint.zero
            path.applyWithBlock { e in
                let el = e.pointee, p = el.points
                switch el.type {
                case .moveToPoint:
                    points = []; lineTo(p[0]); o = p[0]
                case .addLineToPoint:
                    lineTo(p[0]); o = p[0]
                case .addQuadCurveToPoint, .addCurveToPoint:
                    let quadratic = el.type == .addQuadCurveToPoint
                    let end = quadratic ? p[1] : p[2]
                    let steps = max(3,min(12,Int(hypot(end.x-o.x,end.y-o.y)/4)))
                    for k in 1...steps {
                        let t = CGFloat(k)/CGFloat(steps), u = 1-t
                        func pos(_ a:CGFloat,_ b:CGFloat,_ c:CGFloat,_ d:CGFloat) -> CGFloat {
                            if quadratic { return u*u*a + 2*t*u*b + t*t*c }
                            return a*u*u*u + 3*b*t*u*u + 3*c*t*t*u + d*t*t*t
                        }
                        lineTo(CGPoint(x:pos(o.x,p[0].x,p[1].x,end.x),y:pos(o.y,p[0].y,p[1].y,end.y)))
                    }
                    o = end
                case .closeSubpath:
                    if points.count>=3 { result.append(points) }
                @unknown default: fatalError("Unsupported path element")
                }
            }
        }
    }
    return result
}
let signs = ["الله", "أكبر", "لا إله إلا الله", "محمد رسول الله"].map(shape)
FileHandle.standardOutput.write(try JSONEncoder().encode(signs))
