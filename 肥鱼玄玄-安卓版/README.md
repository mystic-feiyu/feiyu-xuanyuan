# 肥鱼玄玄 · 安卓版（APK）

`肥鱼玄玄.apk` 是一个纯离线 WebView 应用：把同一份 `assets/index.html`（与根目录 `肥鱼玄玄.html` 内容一致）装进 WebView，首页可进入「肥鱼六爻」「肥鱼择日」「肥鱼星盘」三个内置模块与 23 个提示词工具（共 27 个功能），右下角「记录」是互通的人物库；数据保存在应用自己的 localStorage，不申请任何权限、不联网。

- 包名：`com.feiyu.xuanyuan`
- 版本：2.01（versionCode 4）
- 最低系统：Android 7.0（API 24）；targetSdk 36（Android 16），可在 Android 17 上运行
- 大小：约 930KB

## 使用

1. 把 `肥鱼玄玄.apk` 传到手机（数据线、微信文件传输助手、网盘等）。
2. 在手机上点开 APK，按提示允许「安装未知来源应用」后安装。
3. 桌面出现「肥鱼玄玄」图标（鲸鱼娘头像），点开后在首页选择模块或提示词工具。
4. 模块内点左上角「‹」或按系统返回键回到首页；在首页再按返回键退出应用。
5. 右下角「记录」：按拼音首字母排列的人物库，可新建、编辑、删除，与六爻/择日/星盘互通。

## 重新构建

需要 JDK 17+ 和 Android SDK（platforms;android-36、build-tools;37.0.0）。在本目录下运行 `build.bat`（按需修改里面的 `JAVA_HOME`、`ANDROID_HOME`），产物为 `build\xuanyuan.apk`。

签名密钥为同目录的 `xuanyuan.keystore`（别名与密码见同目录 `keystore-本地.txt`；该文件与密钥均不入库，仅本地保存；与肥鱼六爻/肥鱼择日/肥鱼星盘同一证书），以后升级请用同一密钥签名，才能覆盖安装。

## 文件说明

- `AndroidManifest.xml`：清单（无任何权限，单 Activity，处理旋转/输入法/系统栏）
- `src/com/feiyu/xuanyuan/MainActivity.java`：WebView 初始化、edge-to-edge 系统栏与输入法避让、返回键处理（先交给页面 `window.xyBack()` 回首页，再退出）
- `assets/index.html`：内嵌页面（与根目录 HTML 相同）
- `res/`：应用名、主题色、各密度图标
- `build.bat` / `build_apk.sh`：aapt2 → javac → d8 → zipalign → apksigner 一键构建脚本
- `xuanyuan.keystore`：签名密钥
