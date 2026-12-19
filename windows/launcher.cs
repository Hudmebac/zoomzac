// ZoomZac launcher.
// Opens the game in its own app window with the browser already on the PC
// (Microsoft Edge comes with Windows; Chrome is the fallback), so the installer
// only has to ship the game files and this small program.
// Built with the C# compiler that ships with Windows (.NET Framework 4.x).

using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using Microsoft.Win32;

static class Launcher
{
    static readonly string[] BrowserExes = { "msedge.exe", "chrome.exe" };

    static string FindBrowser(string exe)
    {
        // 1. The "App Paths" entry Windows itself uses to find the browser.
        RegistryKey[] hives = { Registry.CurrentUser, Registry.LocalMachine };
        foreach (RegistryKey hive in hives)
        {
            try
            {
                using (RegistryKey key = hive.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exe))
                {
                    if (key != null)
                    {
                        string path = key.GetValue("") as string;
                        if (!String.IsNullOrEmpty(path))
                        {
                            path = path.Trim('"', ' ');
                            if (File.Exists(path)) return path;
                        }
                    }
                }
            }
            catch { }
        }

        // 2. The usual install folders.
        string sub = exe == "msedge.exe" ? @"\Microsoft\Edge\Application\" : @"\Google\Chrome\Application\";
        string[] roots = {
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)
        };
        foreach (string root in roots)
        {
            if (String.IsNullOrEmpty(root)) continue;
            string candidate = root + sub + exe;
            if (File.Exists(candidate)) return candidate;
        }
        return null;
    }

    [STAThread]
    static int Main()
    {
        string baseDir = AppDomain.CurrentDomain.BaseDirectory;
        string page = Path.Combine(baseDir, "app", "index.html");
        if (!File.Exists(page))
        {
            MessageBox.Show("The game files are missing. Please reinstall ZoomZac.", "ZoomZac",
                MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }

        // A profile of its own keeps the career save in ZoomZac's folder and
        // leaves the player's normal browser profile alone. ZOOMZAC_PROFILE
        // overrides it for testing.
        string profile = Environment.GetEnvironmentVariable("ZOOMZAC_PROFILE");
        if (String.IsNullOrEmpty(profile))
        {
            profile = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "ZoomZac", "Browser");
        }

        // ?desktop=1 tells game.js it runs inside the installed app.
        string pageUrl = new Uri(page).AbsoluteUri + "?desktop=1";

        foreach (string exe in BrowserExes)
        {
            string browser = FindBrowser(exe);
            if (browser == null) continue;
            try
            {
                ProcessStartInfo info = new ProcessStartInfo();
                info.FileName = browser;
                info.Arguments = "--app=\"" + pageUrl + "\""
                    + " --user-data-dir=\"" + profile + "\""
                    + " --window-size=1280,860 --no-first-run --no-default-browser-check";
                info.UseShellExecute = false;
                Process.Start(info);
                return 0;
            }
            catch { }
        }

        // No Edge or Chrome found: open the game in the default browser.
        try
        {
            ProcessStartInfo info = new ProcessStartInfo(pageUrl);
            info.UseShellExecute = true;
            Process.Start(info);
            return 0;
        }
        catch (Exception ex)
        {
            MessageBox.Show("Could not start ZoomZac: " + ex.Message, "ZoomZac",
                MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
