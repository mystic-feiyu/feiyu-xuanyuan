@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

if "%JAVA_HOME%"=="" set "JAVA_HOME=C:\Program Files\Java\jdk-21"
if "%ANDROID_HOME%"=="" set "ANDROID_HOME=%USERPROFILE%\.capy\work\ly-build\android\sdk"

set "BT=%ANDROID_HOME%\build-tools\37.0.0"
set "PLAT=%ANDROID_HOME%\platforms\android-36\android.jar"

if not exist "%BT%\aapt2.exe" (
  echo [ERROR] Android build-tools 37.0.0 not found. Set ANDROID_HOME or edit this script.
  exit /b 1
)

if exist build rmdir /s /q build
mkdir build\gen build\classes build\dex

echo [1/6] aapt2 compile
"%BT%\aapt2.exe" compile --dir res -o build\res.zip || exit /b 1

echo [2/6] aapt2 link
"%BT%\aapt2.exe" link -o build\base.apk -I "%PLAT%" --manifest AndroidManifest.xml -A assets --java build\gen --min-sdk-version 24 --target-sdk-version 36 build\res.zip || exit /b 1

echo [3/6] javac
"%JAVA_HOME%\bin\javac.exe" -source 8 -target 8 -bootclasspath "%PLAT%" -classpath "%PLAT%" -d build\classes build\gen\com\feiyu\xuanyuan\R.java src\com\feiyu\xuanyuan\MainActivity.java || exit /b 1

echo [4/6] d8
"%JAVA_HOME%\bin\jar.exe" cf build\classes.jar -C build\classes . || exit /b 1
call "%BT%\d8.bat" --lib "%PLAT%" --min-api 24 --output build\dex build\classes.jar || exit /b 1

echo [5/6] package + zipalign
copy /y build\base.apk build\unsigned.apk >nul
"%JAVA_HOME%\bin\jar.exe" uf build\unsigned.apk -C build\dex classes.dex || exit /b 1
"%BT%\zipalign.exe" -f 4 build\unsigned.apk build\aligned.apk || exit /b 1

echo [6/6] sign
"%BT%\apksigner.bat" sign --ks xuanyuan.keystore --ks-key-alias liuyao --ks-pass pass:liuyao2026 --key-pass pass:liuyao2026 --out build\xuanyuan.apk build\aligned.apk || exit /b 1
"%BT%\apksigner.bat" verify build\xuanyuan.apk || exit /b 1

echo.
echo OK: build\xuanyuan.apk
