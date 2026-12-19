"use client";
import { Download, Share } from "lucide-react";
import { useEffect, useState } from "react";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Install-to-home-screen: native prompt where the browser offers one, written steps for iOS Safari. */
export function InstallCard() {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [state, setState] = useState<{ standalone: boolean; ios: boolean } | null>(null);

  useEffect(() => {
    // Reading browser-only facts after mount keeps server and first client render identical.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({
      standalone: window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true,
      ios: /iPad|iPhone|iPod/.test(navigator.userAgent),
    });
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as InstallEvent); };
    const onInstalled = () => setEvt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (!state || process.env.NEXT_PUBLIC_NATIVE === "1") return null; // already the installed app
  return (
    <section className="rounded-2xl border border-border bg-surface p-5" aria-label="Install app">
      <h2 className="flex items-center gap-2 font-semibold"><Download className="size-4 text-muted" aria-hidden /> Install GymBuddy</h2>
      {state.standalone ? (
        <p className="mt-1 text-sm text-muted">You’re running the installed app. It works offline.</p>
      ) : evt ? (
        <>
          <p className="mt-1 text-sm text-muted">Add it to your home screen: opens full-screen and logs sets with no signal.</p>
          <button type="button" onClick={() => void evt.prompt().then(() => setEvt(null))} className="mt-3 min-h-11 rounded-xl bg-accent px-5 text-sm font-bold text-accent-fg">Install app</button>
        </>
      ) : state.ios ? (
        <p className="mt-1 text-sm text-muted">In Safari tap <Share className="mx-0.5 inline size-4 align-text-bottom" aria-label="Share" /> then “Add to Home Screen”. Installing also stops iOS from clearing your workouts after a week of not opening the app.</p>
      ) : (
        <p className="mt-1 text-sm text-muted">Use your browser’s menu → “Install app” / “Add to Home screen”. (Installing needs HTTPS or localhost.)</p>
      )}
    </section>
  );
}
