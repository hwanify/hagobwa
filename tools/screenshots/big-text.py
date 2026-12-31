"""Large-text check (SHOTS_BIG=1 build.sh): draws text as an iPhone set to its biggest text size would.

The app caps text scaling at 1.3x (1.15x for tabs and segmented controls), and the browser has no
such setting, so this multiplies the sizes in the scratch copy. Never run on the real mobile/.
"""
import os, re, sys

assert os.path.realpath(sys.argv[1]) != os.path.realpath(os.path.join(os.path.dirname(__file__), '../../mobile')), 'scratch copy only'
p = sys.argv[1] + '/src/components/ui.tsx'; s = open(p).read()
pat = re.compile(r"export function T\(\{ style, \.\.\.rest \}: TProps\) \{\n  return <Text maxFontSizeMultiplier=\{1\.3\} ([^>]*?)\{\.\.\.rest\} style=\{\[styles\.text, style\]\} />;\n\}")
m = pat.search(s); assert m, 'T not found'
b = """export function T({ style, maxFontSizeMultiplier = 1.3, ...rest }: TProps) {
  const f = (StyleSheet.flatten([styles.text, style]) || {}) as TextStyle;
  const k = Math.min(1.3, maxFontSizeMultiplier);
  return <Text %s{...rest} style={[f, { fontSize: (f.fontSize ?? 15) * k }, f.lineHeight ? { lineHeight: f.lineHeight * k } : null]} />;
}""" % m.group(1)
s = s[:m.start()] + b + s[m.end():]
a = "style={[styles.text, styles.segmentText, { color: active ? colors.ink : idle }]}"
assert a in s; s = s.replace(a, "style={[styles.text, styles.segmentText, { color: active ? colors.ink : idle, fontSize: 15 * 1.15 }]}")
open(p, 'w').write(s)
