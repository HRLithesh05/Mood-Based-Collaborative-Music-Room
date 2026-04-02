import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginWithPassword } from "../lib/api";
import { getSpotifyLoginUrl, isAuthenticated } from "../lib/auth";

export default function LoginPage() {
  const navigate = useNavigate();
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
      await loginWithPassword({ email, password });
      navigate("/join-create", { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="app-shell auth-page bg-background text-on-surface min-h-screen px-6 py-12 flex items-center justify-center">
      <section className="w-full max-w-md bg-surface-container rounded-xl border border-outline-variant/20 p-8">
        <h1 className="font-headline text-3xl font-black mb-2">Welcome back</h1>
        <p className="text-on-surface-variant mb-8">Login to continue to your music rooms.</p>

        <form className="space-y-5" onSubmit={handleSubmit}>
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
              required
            />
          </label>

          {error ? <p className="text-error text-sm">{error}</p> : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-primary text-on-primary-container py-3 font-headline font-bold disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>

        <div className="mt-6 space-y-3 text-sm">
          <a
            href={getSpotifyLoginUrl()}
            className="block text-center rounded-full border border-outline-variant/30 py-3 font-semibold hover:bg-surface-container-highest transition-colors"
          >
            Continue with Spotify
          </a>
          <p className="text-on-surface-variant text-center">
            New here? <Link to="/register" className="text-primary font-semibold">Create account</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
