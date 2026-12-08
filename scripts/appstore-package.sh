#!/bin/bash
# Signs a built .app for the Mac App Store, wraps it in a signed .pkg and
# uploads it to App Store Connect. Runs on CI; every credential comes from env.
#   scripts/appstore-package.sh <App.app> <entitlements.plist>
set -euo pipefail
APP="$1"
ENT_IN="$2"
TEAM="85CPY7M92X"
PB=/usr/libexec/PlistBuddy
WORK="$(mktemp -d)"
PLIST="$APP/Contents/Info.plist"
BUNDLE_ID="$($PB -c 'Print :CFBundleIdentifier' "$PLIST")"

# Signing identities in a throwaway keychain.
KEYCHAIN="$WORK/store.keychain-db"
KEYPASS="$(openssl rand -hex 24)"
security create-keychain -p "$KEYPASS" "$KEYCHAIN"
security set-keychain-settings -lut 21600 "$KEYCHAIN"
security unlock-keychain -p "$KEYPASS" "$KEYCHAIN"
security list-keychains -d user -s "$KEYCHAIN" login.keychain-db
printf '%s' "$DIST_P12_BASE64" | base64 --decode > "$WORK/dist.p12"
printf '%s' "$INSTALLER_P12_BASE64" | base64 --decode > "$WORK/installer.p12"
security import "$WORK/dist.p12" -k "$KEYCHAIN" -P "$P12_PASSWORD" -T /usr/bin/codesign
security import "$WORK/installer.p12" -k "$KEYCHAIN" -P "$P12_PASSWORD" -T /usr/bin/productbuild
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$KEYPASS" "$KEYCHAIN" >/dev/null
# Apple's intermediate certificates, so the identities validate on a clean runner.
for ca in AppleWWDRCAG3; do
    curl -fsSL "https://www.apple.com/certificateauthority/$ca.cer" -o "$WORK/$ca.cer"
    security import "$WORK/$ca.cer" -k "$KEYCHAIN" >/dev/null || true
done

# Keys Xcode would add on its own.
set_key() { $PB -c "Delete :$1" "$PLIST" >/dev/null 2>&1 || true; $PB -c "Add :$1 $2 $3" "$PLIST"; }
SDK_VERSION="$(xcrun --sdk macosx --show-sdk-version)"
XCODE_VERSION="$(xcodebuild -version | awk '/^Xcode/ {split($2, v, "."); printf "%02d%d%d", v[1], v[2], v[3]}')"
set_key DTPlatformName string macosx
set_key DTPlatformVersion string "$SDK_VERSION"
set_key DTSDKName string "macosx$SDK_VERSION"
set_key DTSDKBuild string "$(xcrun --sdk macosx --show-sdk-build-version)"
set_key DTXcode string "$XCODE_VERSION"
set_key DTXcodeBuild string "$(xcodebuild -version | awk '/^Build/ {print $3}')"
set_key DTCompiler string com.apple.compilers.llvm.clang.1_0
set_key BuildMachineOSBuild string "$(sw_vers -buildVersion)"
set_key ITSAppUsesNonExemptEncryption bool false
$PB -c "Delete :CFBundleSupportedPlatforms" "$PLIST" >/dev/null 2>&1 || true
$PB -c "Add :CFBundleSupportedPlatforms array" -c "Add :CFBundleSupportedPlatforms:0 string MacOSX" "$PLIST"
# The sandboxed build sends no Apple events.
$PB -c "Delete :NSAppleEventsUsageDescription" "$PLIST" >/dev/null 2>&1 || true

printf '%s' "$PROVISION_PROFILE_BASE64" | base64 --decode > "$APP/Contents/embedded.provisionprofile"
chmod 644 "$APP/Contents/embedded.provisionprofile"

ENT="$WORK/entitlements.plist"
cp "$ENT_IN" "$ENT"
$PB -c "Add :com.apple.application-identifier string $TEAM.$BUNDLE_ID" "$ENT"
$PB -c "Add :com.apple.developer.team-identifier string $TEAM" "$ENT"

xattr -cr "$APP"
codesign --force --timestamp --sign "Apple Distribution" --entitlements "$ENT" "$APP"
codesign --verify --strict --verbose=2 "$APP"

mkdir -p out
PKG="out/$(basename "$APP" .app).pkg"
xcrun productbuild --sign "3rd Party Mac Developer Installer" --component "$APP" /Applications "$PKG"
pkgutil --check-signature "$PKG"

KEY_DIR="$HOME/.appstoreconnect/private_keys"
mkdir -p "$KEY_DIR"
printf '%s\n' "$ASC_API_KEY_P8" > "$KEY_DIR/AuthKey_$ASC_API_KEY_ID.p8"
status=0
xcrun altool --upload-app --type macos --file "$PKG" \
    --apiKey "$ASC_API_KEY_ID" --apiIssuer "$ASC_API_ISSUER_ID" 2>&1 | tee "$WORK/upload.log" || status=1
grep -qE 'ERROR:|Failed to upload|UPLOAD FAILED' "$WORK/upload.log" && status=1
rm -rf "$KEY_DIR/AuthKey_$ASC_API_KEY_ID.p8" "$WORK/dist.p12" "$WORK/installer.p12"
security delete-keychain "$KEYCHAIN"
exit $status
