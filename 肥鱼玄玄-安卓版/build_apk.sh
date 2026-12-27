#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/app"
export JAVA_HOME="C:/Program Files/Java/jdk-21"
export ANDROID_HOME="C:/Users/Pondsi/.capy/work/ly-build/android/sdk"
BT="$ANDROID_HOME/build-tools/37.0.0"
PLAT="$ANDROID_HOME/platforms/android-36/android.jar"
rm -rf build
mkdir -p build/gen build/classes build/dex
"$BT/aapt2.exe" compile --dir res -o build/res.zip
"$BT/aapt2.exe" link -o build/base.apk -I "$PLAT" --manifest AndroidManifest.xml -A assets --java build/gen --min-sdk-version 24 --target-sdk-version 36 build/res.zip
"$JAVA_HOME/bin/javac.exe" -source 8 -target 8 -bootclasspath "$PLAT" -classpath "$PLAT" -d build/classes build/gen/com/feiyu/xuanyuan/R.java src/com/feiyu/xuanyuan/MainActivity.java 2>/dev/null
"$JAVA_HOME/bin/jar.exe" cf build/classes.jar -C build/classes .
"$BT/d8.bat" --lib "$PLAT" --min-api 24 --output build/dex build/classes.jar
python - <<'EOF'
import zipfile, shutil
shutil.copyfile('build/base.apk', 'build/unsigned.apk')
with zipfile.ZipFile('build/unsigned.apk', 'a', zipfile.ZIP_DEFLATED) as z:
    z.write('build/dex/classes.dex', 'classes.dex')
EOF
"$BT/zipalign.exe" -f 4 build/unsigned.apk build/aligned.apk
if [ ! -f ../xuanyuan.keystore ]; then
  "$JAVA_HOME/bin/keytool.exe" -genkeypair -keystore ../xuanyuan.keystore -alias liuyao -keyalg RSA -keysize 2048 -validity 10000 -storepass liuyao2026 -keypass liuyao2026 -dname "CN=FeiYu XuanXuan, OU=Personal, O=FeiYu, L=Beijing, ST=Beijing, C=CN" >/dev/null 2>&1
fi
"$BT/apksigner.bat" sign --ks ../xuanyuan.keystore --ks-key-alias liuyao --ks-pass pass:liuyao2026 --key-pass pass:liuyao2026 --out build/xuanyuan.apk build/aligned.apk
"$BT/apksigner.bat" verify build/xuanyuan.apk
echo "APK OK: $(ls -la build/xuanyuan.apk | awk '{print $5}') bytes"
