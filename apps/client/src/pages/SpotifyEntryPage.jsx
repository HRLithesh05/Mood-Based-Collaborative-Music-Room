import { useEffect } from "react";
import { getSpotifyLoginUrl } from "../lib/auth";

export default function SpotifyEntryPage() {
  useEffect(() => {
    window.location.assign(getSpotifyLoginUrl());
  }, []);

  return (
    <main className="app-shell auth-page bg-background text-on-surface min-h-screen px-6 py-12 flex items-center justify-center">
      <section className="w-full max-w-md bg-surface-container rounded-xl border border-outline-variant/20 p-8 text-center">
        <h1 className="font-headline text-2xl font-black mb-2">Redirecting to Spotify</h1>
        <p className="text-on-surface-variant">Please wait while we start secure sign-in.</p>
      </section>
    </main>
  );
}
