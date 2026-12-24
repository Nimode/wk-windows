import { spawn } from "node:child_process";
import path from "node:path";

function launch(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    child.once("error", reject);
    child.unref();
    resolve();
  });
}

/** Opens a file or folder with the desktop's default application. */
export function openWithSystemDefault(targetPath: string): Promise<void> {
  const resolved = path.resolve(targetPath);

  if (process.platform === "win32") return launch("explorer.exe", [resolved]);
  if (process.platform === "darwin") return launch("open", [resolved]);
  return launch("xdg-open", [resolved]);
}

/** Shows a file in its folder without opening (or running) it. */
export function revealInFolder(targetPath: string): Promise<void> {
  const resolved = path.resolve(targetPath);

  if (process.platform === "win32") {
    return launch("explorer.exe", [`/select,${resolved}`]);
  }
  if (process.platform === "darwin") return launch("open", ["-R", resolved]);
  return launch("xdg-open", [path.dirname(resolved)]);
}
