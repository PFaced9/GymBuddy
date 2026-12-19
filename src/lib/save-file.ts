import { Capacitor } from "@capacitor/core";
import { isIos } from "@/lib/storage-health";

/**
 * Hands a text file to the user. In the browser that's a download; inside the Android app a blob download
 * silently does nothing (WebView has no download handler), so the file is written to cache and the system
 * share sheet opens, where they choose Drive, Files, WhatsApp, etc.
 */
export async function saveTextFile(name: string, text: string): Promise<"shared" | "downloaded" | "cancelled"> {
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: "GymBuddy backup", url: uri, dialogTitle: "Save your backup" });
    return "shared";
  }
  // iPhone/iPad: a blob download lands somewhere obscure (or nowhere) in an installed web app, while the
  // share sheet offers "Save to Files", which can be iCloud Drive. Laptops keep the plain download.
  if (isIos(navigator.userAgent, navigator.maxTouchPoints)) {
    const file = new File([text], name, { type: "application/json" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "GymBuddy backup" });
        return "shared";
      } catch (e) {
        if ((e as { name?: string }).name === "AbortError") return "cancelled"; // they closed the sheet
        // Anything else (e.g. the tap's permission window lapsed during the database read): fall through to a download.
      }
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
  return "downloaded";
}
