#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$ROOT_DIR/OfflineGraph.app"
CONTENTS_DIR="$APP_DIR/Contents"
MACOS_DIR="$CONTENTS_DIR/MacOS"
RESOURCES_DIR="$CONTENTS_DIR/Resources"
WEB_DIR="$RESOURCES_DIR/web"
BUILD_TMP="$ROOT_DIR/.build_app"
MODCACHE="$ROOT_DIR/.swift_modcache"

rm -rf "$APP_DIR" "$BUILD_TMP"
mkdir -p "$MACOS_DIR" "$WEB_DIR" "$BUILD_TMP/AppIcon.iconset" "$MODCACHE"

echo "1/4 Generating app icon…"
swiftc -O -module-cache-path "$MODCACHE" "$ROOT_DIR/macos_app/generate_icon.swift" -o "$BUILD_TMP/generate_icon"
"$BUILD_TMP/generate_icon" "$BUILD_TMP/master"
MASTER_PNG="$BUILD_TMP/master/icon_512x512@2x.png"
ICONSET="$BUILD_TMP/AppIcon.iconset"
sips -z 16 16     "$MASTER_PNG" --out "$ICONSET/icon_16x16.png"      >/dev/null
sips -z 32 32     "$MASTER_PNG" --out "$ICONSET/icon_16x16@2x.png"   >/dev/null
sips -z 32 32     "$MASTER_PNG" --out "$ICONSET/icon_32x32.png"      >/dev/null
sips -z 64 64     "$MASTER_PNG" --out "$ICONSET/icon_32x32@2x.png"   >/dev/null
sips -z 128 128   "$MASTER_PNG" --out "$ICONSET/icon_128x128.png"    >/dev/null
sips -z 256 256   "$MASTER_PNG" --out "$ICONSET/icon_128x128@2x.png" >/dev/null
sips -z 256 256   "$MASTER_PNG" --out "$ICONSET/icon_256x256.png"    >/dev/null
sips -z 512 512   "$MASTER_PNG" --out "$ICONSET/icon_256x256@2x.png" >/dev/null
sips -z 512 512   "$MASTER_PNG" --out "$ICONSET/icon_512x512.png"    >/dev/null
sips -z 1024 1024 "$MASTER_PNG" --out "$ICONSET/icon_512x512@2x.png" >/dev/null
iconset_pack() {
  python3 - "$1" "$2" <<'PY'
import pathlib, struct, sys
iconset = pathlib.Path(sys.argv[1])
out_path = pathlib.Path(sys.argv[2])
entries = [
    ("icp4", "icon_16x16.png"),
    ("icp5", "icon_32x32.png"),
    ("icp6", "icon_32x32@2x.png"),
    ("ic07", "icon_128x128.png"),
    ("ic08", "icon_256x256.png"),
    ("ic09", "icon_512x512.png"),
    ("ic10", "icon_512x512@2x.png"),
    ("ic11", "icon_16x16@2x.png"),
    ("ic12", "icon_32x32@2x.png"),
    ("ic13", "icon_128x128@2x.png"),
    ("ic14", "icon_256x256@2x.png"),
]
chunks = bytearray()
for tag, fname in entries:
    data = (iconset / fname).read_bytes()
    chunks += tag.encode("ascii") + struct.pack(">I", 8 + len(data)) + data
header = b"icns" + struct.pack(">I", 8 + len(chunks))
out_path.write_bytes(header + chunks)
print(f"Packed {out_path} ({8 + len(chunks)} bytes)")
PY
}
iconset_pack "$ICONSET" "$RESOURCES_DIR/AppIcon.icns"

echo "2/4 Compiling native macOS app shell…"
swiftc -O \
  -module-cache-path "$MODCACHE" \
  -framework AppKit \
  -framework WebKit \
  "$ROOT_DIR/macos_app/main.swift" \
  -o "$MACOS_DIR/OfflineGraph"

echo "3/4 Bundling offline calculator assets…"
cp "$ROOT_DIR/macos_app/Info.plist" "$CONTENTS_DIR/Info.plist"
cp "$ROOT_DIR/index.html" "$ROOT_DIR/styles.css" "$ROOT_DIR/math_engine.js" "$ROOT_DIR/graph_renderer.js" "$ROOT_DIR/app.js" "$WEB_DIR/"

echo "4/4 Ad-hoc signing app bundle…"
if command -v codesign >/dev/null 2>&1; then
  codesign --force --deep --sign - "$APP_DIR"
fi

rm -rf "$BUILD_TMP"
echo "Built: $APP_DIR"
