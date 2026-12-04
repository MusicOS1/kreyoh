using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace FacktsMusic {
    internal static class Program {
        internal const string Home = "https://music.facktsafrica.co.ke/";
        internal const string RuntimeDownload = "https://developer.microsoft.com/en-us/microsoft-edge/webview2/";
        [STAThread] static int Main(string[] args) {
            if (args.Length == 1 && args[0] == "--self-test") {
                try { return string.IsNullOrEmpty(CoreWebView2Environment.GetAvailableBrowserVersionString()) ? 2 : 0; }
                catch { return 2; }
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try {
                CoreWebView2Environment.GetAvailableBrowserVersionString();
            } catch (WebView2RuntimeNotFoundException) {
                if (MessageBox.Show("FACKTS Music needs the free Microsoft Edge WebView2 Runtime. Open Microsoft's official download page?", "FACKTS Music", MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes)
                    OpenExternal(RuntimeDownload);
                return 2;
            }
            Application.Run(new MusicWindow());
            return 0;
        }
        internal static bool FirstParty(string value) {
            return Uri.TryCreate(value, UriKind.Absolute, out Uri uri)
                && uri.Scheme == Uri.UriSchemeHttps && uri.IsDefaultPort
                && uri.Host.Equals("music.facktsafrica.co.ke", StringComparison.OrdinalIgnoreCase)
                && string.IsNullOrEmpty(uri.UserInfo);
        }
        internal static void OpenExternal(string url) {
            if (!Uri.TryCreate(url, UriKind.Absolute, out Uri uri)) return;
            if (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != "mailto" && uri.Scheme != "tel") return;
            try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true }); }
            catch { MessageBox.Show("Windows could not open this link.", "FACKTS Music"); }
        }
    }

    internal sealed class MusicWindow : Form {
        readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill };
        readonly Panel status = new Panel { Dock = DockStyle.Top, Height = 36, BackColor = Color.FromArgb(22,22,24), Visible = true };
        readonly Label message = new Label { Dock = DockStyle.Fill, ForeColor = Color.White, TextAlign = ContentAlignment.MiddleLeft, Text = "  Opening FACKTS Music..." };
        readonly Button retry = new Button { Dock = DockStyle.Right, Width = 84, Text = "Retry", Visible = false, FlatStyle = FlatStyle.Flat, ForeColor = Color.White };
        bool initialized;
        string lastPage = Program.Home;
        public MusicWindow() {
            Text = "FACKTS Music"; Width = 1360; Height = 900; MinimumSize = new Size(640,480);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(11,11,11);
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            web.DefaultBackgroundColor = BackColor;
            status.Controls.Add(message); status.Controls.Add(retry);
            Controls.Add(web); Controls.Add(status);
            retry.Click += async (s,e) => { if (initialized) web.CoreWebView2.Navigate(lastPage); else await Start(); };
            Shown += async (s,e) => await Start();
        }
        async Task Start() {
            retry.Visible = false;
            message.Text = "  Opening FACKTS Music...";
            status.Visible = true;
            try {
                var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "FACKTS Music", "WebView2");
                var env = await CoreWebView2Environment.CreateAsync(null, folder);
                await web.EnsureCoreWebView2Async(env);
                var core = web.CoreWebView2;
                core.Settings.UserAgent += " FacktsMusicWindows/0.1.0";
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreHostObjectsAllowed = false;
                core.Settings.IsWebMessageEnabled = false;
                core.Settings.IsBuiltInErrorPageEnabled = true;
                core.NavigationStarting += (s,e) => {
                    if (!Program.FirstParty(e.Uri)) { e.Cancel = true; Program.OpenExternal(e.Uri); return; }
                    lastPage = e.Uri;
                    status.Visible = false;
                };
                core.NavigationCompleted += (s,e) => {
                    if (!e.IsSuccess && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                        ShowFailure("  Connection interrupted. Check your internet and retry.");
                };
                core.NewWindowRequested += (s,e) => {
                    e.Handled = true;
                    if (Program.FirstParty(e.Uri)) core.Navigate(e.Uri);
                    else Program.OpenExternal(e.Uri);
                };
                core.ProcessFailed += (s,e) => ShowFailure("  The browser process stopped. Close and reopen FACKTS Music.");
                // Presentation only: an installed Windows app must not promote another installation.
                // No host objects, no credential bridge, no external pages run in this WebView.
                await core.AddScriptToExecuteOnDocumentCreatedAsync(
                  "(function(){if(location.origin!=='https://music.facktsafrica.co.ke')return;function hide(){if(!document.head)return;var el=document.createElement('style');el.textContent='a[href*=\"/releases/download/android-beta-\"] , a[href=\"/android\"], a[href*=\"/releases/download/windows-beta-\"] , a[href=\"/windows\"] {display:none!important}';document.head.appendChild(el);}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',hide,{once:true});else hide();})();");
                initialized = true;
                core.Navigate(Program.Home);
            } catch (Exception) {
                ShowFailure("  Unable to start FACKTS Music. Check WebView2 and retry.");
            }
        }
        void ShowFailure(string text) { if (IsDisposed) return; status.Visible = true; message.Text = text; retry.Visible = true; }
        protected override bool ProcessCmdKey(ref Message msg, Keys keyData) {
            if (initialized && keyData == (Keys.Alt | Keys.Left)) { if (web.CanGoBack) web.GoBack(); return true; }
            if (initialized && keyData == (Keys.Alt | Keys.Right)) { if (web.CanGoForward) web.GoForward(); return true; }
            if (initialized && (keyData == Keys.F5 || keyData == (Keys.Control | Keys.R))) { web.Reload(); return true; }
            return base.ProcessCmdKey(ref msg, keyData);
        }
    }
}
