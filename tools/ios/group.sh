#!/bin/bash
# Puts an identifier in the app group. The api of App Store Connect turns App
# Groups on for an identifier and has no call to say which group, which is
# otherwise a box to tick at developer.apple.com. Xcode ticks it when it signs
# by itself, so an empty app that carries the identifier is exported here, and
# thrown away with the folder it was made in. Nothing goes to the store, and no
# other identifier of the account is named.
#
#   group.sh com.eworldq8.sunnati.watchkitapp group.com.eworldq8.sunnati
#
# It wants the distribution certificate in the keychain, DEVELOPMENT_TEAM, and
# the key of App Store Connect: ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_PATH.
set -euo pipefail
ID="$1"; GROUP="$2"
DIR=$(mktemp -d); trap 'rm -rf "$DIR"' EXIT; cd "$DIR"

cat > Empty.swift << 'EOF'
import SwiftUI
@main struct Empty: App { var body: some Scene { WindowGroup { Text("") } } }
EOF

cat > Empty.entitlements << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>com.apple.security.application-groups</key><array><string>$GROUP</string></array>
</dict></plist>
EOF

cat > project.yml << EOF
name: Empty
targets:
  Empty:
    type: application
    platform: iOS
    deploymentTarget: "16.0"
    sources: [Empty.swift]
    settings:
      PRODUCT_BUNDLE_IDENTIFIER: $ID
      GENERATE_INFOPLIST_FILE: "YES"
      MARKETING_VERSION: "1.0"
      CURRENT_PROJECT_VERSION: "1"
EOF

cat > export.plist << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>export</string>
<key>signingStyle</key><string>automatic</string>
<key>teamID</key><string>$DEVELOPMENT_TEAM</string>
<key>manageAppVersionAndBuildNumber</key><false/>
<key>uploadSymbols</key><false/>
</dict></plist>
EOF

xcodegen generate --quiet
# Signing for a device by itself asks for a phone registered in the account, so
# the archive is built unsigned. The export reads what the app wants off its
# signature, and one of no name is enough to hold it.
xcodebuild -quiet -project Empty.xcodeproj -scheme Empty -configuration Release \
  -destination 'generic/platform=iOS' -archivePath Empty.xcarchive CODE_SIGNING_ALLOWED=NO archive
codesign --force --sign - --entitlements Empty.entitlements Empty.xcarchive/Products/Applications/Empty.app

xcodebuild -exportArchive -archivePath Empty.xcarchive -exportOptionsPlist export.plist -exportPath out \
  -allowProvisioningUpdates -authenticationKeyPath "$ASC_KEY_PATH" \
  -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID"

# the profile it was signed with says whether the box is ticked
unzip -q out/Empty.ipa -d ipa
security cms -D -i ipa/Payload/Empty.app/embedded.mobileprovision > made.plist
if /usr/libexec/PlistBuddy -c 'Print :Entitlements:com.apple.security.application-groups' made.plist | grep -qx " *$GROUP"; then
  echo "$ID is in $GROUP"
else
  echo "::error::$ID is not in $GROUP"; exit 1
fi
