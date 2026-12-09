import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { Eye, EyeOff } from "lucide-react";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate(location.state?.from ?? "/", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)]">
      <section className="relative isolate flex min-h-[260px] flex-col justify-between overflow-hidden bg-primary px-6 py-7 text-white sm:px-10 lg:min-h-screen lg:px-[clamp(2.5rem,7vw,7.5rem)] lg:py-10">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_18%_8%,rgba(73,186,202,0.3),transparent_44%),linear-gradient(150deg,#08758c_0%,#01526d_52%,#063b53_100%)]" />
        <div className="pointer-events-none absolute -bottom-36 -left-28 -z-10 size-[24rem] rounded-full border border-white/10 sm:size-[32rem]" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 -z-10 size-[20rem] rounded-full border border-white/10 sm:size-[28rem]" />

        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white p-1.5 shadow-lg">
            <img src="/qiro_logo.png" alt="QIRO CRM logo" className="size-full object-contain" />
          </span>
          <div>
            <p className="font-display text-lg font-extrabold tracking-tight">QIRO CRM</p>
            <p className="text-xs font-medium tracking-[0.16em] text-white/70">CUSTOMER RELATIONSHIP MANAGEMENT</p>
          </div>
        </div>

        <div className="my-10 max-w-xl lg:my-0 lg:pb-12">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-cyan-100/80">Welcome to QIRO</p>
          <h2 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[clamp(3rem,5vw,5rem)]">
            Make every customer connection count.
          </h2>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-white/75 sm:text-lg">
            Keep your leads, conversations, and opportunities moving forward — all in one place.
          </p>
        </div>

        <p className="hidden text-sm text-white/60 lg:block">A clearer view of every relationship.</p>
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -right-px top-0 hidden h-full w-16 lg:block"
          viewBox="0 0 64 900"
          preserveAspectRatio="none"
        >
          <path
            d="M64 0H44C16 50 54 88 34 132C14 176 54 211 36 257C18 302 57 341 34 390C13 438 52 475 31 523C10 570 53 612 34 659C14 707 53 748 31 795C15 836 43 869 30 900H64Z"
            fill="white"
          />
        </svg>
      </section>

      <section className="flex min-h-[calc(100vh-260px)] items-center justify-center px-6 py-12 sm:px-10 lg:min-h-screen lg:px-12 xl:px-20">
        <div className="w-full max-w-md">
          <div className="mb-9">
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.18em] text-primary">Your workspace</p>
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-primary sm:text-5xl">Log in</h1>
            <p className="mt-3 text-base text-muted-foreground">Enter your credentials to access your account.</p>
          </div>

          <form className="space-y-7" onSubmit={onSubmit}>
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-semibold text-foreground">
                Email address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="name@company.com"
                className="h-12 w-full border-0 border-b-2 border-border bg-transparent px-0 text-base text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-0"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-semibold text-foreground">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="h-12 w-full border-0 border-b-2 border-border bg-transparent px-0 pr-12 text-base text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-0"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted-foreground transition hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </div>
            </div>

            {error ? (
              <p role="alert" className="rounded-lg border border-[#f9c7c1] bg-[#fff1f0] px-3 py-2 text-sm font-medium text-[#c64d49]">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="brand-surface inline-flex h-12 w-full items-center justify-center rounded-xl text-base font-bold text-primary-foreground shadow-float transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-70 sm:w-56"
            >
              {busy ? "Logging in..." : "Log in"}
            </button>

            <p className="text-sm leading-relaxed text-muted-foreground">
              Need an account? Ask your administrator to invite you.
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
