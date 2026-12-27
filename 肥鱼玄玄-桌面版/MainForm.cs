using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace XuanXuan
{
    public class MainForm : Form
    {
        private const string AppTitle = "肥鱼玄玄";
        private const string VirtualHost = "xuanyuan.local";
        private static readonly Color Paper = Color.FromArgb(0xF3, 0xEE, 0xE2);

        private WebView2 webView;
        private readonly string appDir;
        private readonly string htmlPath;

        public MainForm()
        {
            Text = AppTitle;
            Width = 480;
            Height = 920;
            MinimumSize = new Size(360, 600);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Paper;
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            appDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "FeiYuXuanXuan");
            Directory.CreateDirectory(appDir);
            htmlPath = Path.Combine(appDir, "app.html");
            ExtractHtml();

            webView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = Paper
            };
            Controls.Add(webView);
            Load += async (s, e) => await InitAsync();
        }

        private void ExtractHtml()
        {
            try
            {
                var asm = Assembly.GetExecutingAssembly();
                using (var stream = asm.GetManifestResourceStream("XuanXuan.app.html"))
                {
                    if (stream == null) return;
                    byte[] data;
                    using (var ms = new MemoryStream())
                    {
                        stream.CopyTo(ms);
                        data = ms.ToArray();
                    }
                    bool needWrite = true;
                    if (File.Exists(htmlPath))
                    {
                        var existing = File.ReadAllBytes(htmlPath);
                        if (existing.Length == data.Length)
                        {
                            needWrite = false;
                            for (int i = 0; i < data.Length; i++)
                            {
                                if (existing[i] != data[i]) { needWrite = true; break; }
                            }
                        }
                    }
                    if (needWrite) File.WriteAllBytes(htmlPath, data);
                }
            }
            catch { }
        }

        private async Task InitAsync()
        {
            try
            {
                var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(appDir, "WebView2"));
                await webView.EnsureCoreWebView2Async(env);
                var core = webView.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.IsSwipeNavigationEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.SetVirtualHostNameToFolderMapping(VirtualHost, appDir, CoreWebView2HostResourceAccessKind.Allow);
                core.Navigate("https://" + VirtualHost + "/app.html");
            }
            catch (Exception ex)
            {
                if (TryLaunchEdgeFallback()) return;
                MessageBox.Show(
                    "无法启动内置浏览器组件（WebView2）。\n请安装 Microsoft Edge WebView2 Runtime 后重试。\n\n" + ex.Message,
                    AppTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
            }
        }

        private bool TryLaunchEdgeFallback()
        {
            try
            {
                string[] candidates =
                {
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe")
                };
                foreach (var edge in candidates)
                {
                    if (!File.Exists(edge)) continue;
                    var uri = new Uri(htmlPath).AbsoluteUri;
                    var psi = new ProcessStartInfo
                    {
                        FileName = edge,
                        Arguments = "--app=\"" + uri + "\" --window-size=480,920",
                        UseShellExecute = false
                    };
                    Process.Start(psi);
                    Close();
                    return true;
                }
            }
            catch { }
            return false;
        }
    }
}
