import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerWithPassword } from "../lib/api";
import { isAuthenticated } from "../lib/auth";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isAuthenticated()) {
      navigate("/join-create", { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await registerWithPassword({ displayName, email, password });

      if (response?.requiresSpotify && response?.spotifyLoginUrl) {
        window.location.assign(response.spotifyLoginUrl);
        return;
      }

      setError("Spotify authentication is required to complete registration.");
    } catch (err) {
      setError(err?.response?.data?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="app-shell auth-page bg-background text-on-surface min-h-screen px-6 py-12 flex items-center justify-center">
      <section className="w-full max-w-md bg-surface-container rounded-xl border border-outline-variant/20 p-8">
        <h1 className="font-headline text-3xl font-black mb-2">Create account</h1>
        <p className="text-on-surface-variant mb-8">Register your account, then continue with Spotify to activate it.</p>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <label className="block text-sm">
            <span className="text-on-surface-variant">Display Name</span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-2 w-full rounded-lg bg-surface-container-highest px-4 py-3"
              minLength={2}
              maxLength={40}
              required
            />
          </label>

          <label className="block text-sm">
            <span className="text-on-surface-variant">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 w-full rounded-lg bg-surface-container-highest px-4 py-3"
              required
            />
          </label>

          <label className="block text-sm">
            <span className="text-on-surface-variant">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 w-full rounded-lg bg-surface-container-highest px-4 py-3"
              minLength={8}
              maxLength={72}
              required
            />
          </label>

          {error ? <p className="text-error text-sm">{error}</p> : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-primary text-on-primary-container py-3 font-headline font-bold disabled:opacity-60"
          >
            {loading ? "Preparing Spotify step..." : "Register and Continue"}
          </button>
        </form>

        <p className="text-on-surface-variant text-sm text-center mt-6">
          Already have an account? <Link to="/login" className="text-primary font-semibold">Login</Link>
        </p>
      </section>
    </main>
  );
}
