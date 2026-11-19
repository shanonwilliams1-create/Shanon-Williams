// Brantvale Jax foreground helper.
// Reads a line on stdin, writes the process name of the app in front
// (e.g. "chrome", "WINWORD"). Process name only: never the window title,
// so websites, page titles and document names are never read.
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;

static class JaxFg {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);

  static string Name() {
    try {
      IntPtr h = GetForegroundWindow();
      if (h == IntPtr.Zero) return "";
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (pid == 0) return "";
      using (Process p = Process.GetProcessById((int)pid)) return p.ProcessName;
    } catch { return ""; }
  }

  static void Main() {
    string line;
    while ((line = Console.In.ReadLine()) != null) {
      Console.Out.WriteLine(Name());
      Console.Out.Flush();
    }
  }
}
