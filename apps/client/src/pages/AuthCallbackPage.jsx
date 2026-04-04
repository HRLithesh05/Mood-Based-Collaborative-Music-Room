import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getMe } from "../lib/api";
import { clearAuth, saveAuthBundle } from "../lib/auth";

const callbackErrorMessages = {
  spotify_callback_failed: "Spotify sign-in failed. Please try again.",
  registration_expired: "Registration session expired. Please register again.",
  spotify_already_linked: "This Spotify account is already linked to another user.",
  spotify_email_conflict: "Spotify sign-in could not be completed. Please try again.",
};

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [message, setMessage] = useState("Signing you in with Spotify...");

  useEffect(() => {
    let cancelled = false;

    async function handleCallback() {
      const error = searchParams.get("error");
      const token = searchParams.get("token");
      const refreshToken = searchParams.get("refreshToken");

      if (error || !token) {
        if (!cancelled) {
          clearAuth();
          setMessage(callbackErrorMessages[error] || "Spotify sign-in failed. Redirecting...");
          setTimeout(() => navigate("/", { replace: true }), 1200);
        }
        return;
      }

      try {
        saveAuthBundle({ accessToken: token, refreshToken });
        const response = await getMe();
        saveAuthBundle({ user: response.user });

        if (!cancelled) {
          navigate("/join-create", { replace: true });
        }
      } catch {
        if (!cancelled) {
          clearAuth();
          setMessage("Could not load your profile. Redirecting...");
          setTimeout(() => navigate("/", { replace: true }), 1200);
        }
      }
    }

    handleCallback();

    return () => {
      cancelled = true;
    };
  }, [navigate, searchParams]);

  return (
    <main className="app-shell auth-page bg-background text-on-surface min-h-screen flex items-center justify-center px-6">
      <section className="bg-surface-container rounded-xl p-10 max-w-lg w-full text-center border border-outline-variant/20">
        <h1 className="font-headline text-3xl font-black mb-4">Spotify Authentication</h1>
        <p className="text-on-surface-variant">{message}</p>
      </section>
    </main>
  );
}
