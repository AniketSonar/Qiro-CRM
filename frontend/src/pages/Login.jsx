import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { Eye, EyeOff } from "lucide-react";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(username.trim(), password, rememberMe);
      navigate(location.state?.from ?? "/", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-white lg:grid lg:grid-cols-[43%_57%]">
      <section className="relative isolate flex min-h-[300px] flex-col items-center overflow-hidden bg-primary px-6 py-8 text-white sm:px-10 lg:min-h-screen lg:py-10">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_18%_8%,rgba(73,186,202,0.3),transparent_44%),linear-gradient(150deg,#08758c_0%,#01526d_52%,#063b53_100%)]" />
        <img
          src="/qiro_logo.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -left-16 w-64 opacity-[0.07] brightness-0 invert sm:w-80 lg:-bottom-20 lg:-left-20 lg:w-[24rem]"
        />

        <h2 className="mt-4 font-display text-3xl font-bold tracking-tight sm:mt-8 sm:text-4xl lg:mt-[11vh]">
          Welcome to
        </h2>
        <div className="mt-6 flex flex-col items-center sm:mt-8 lg:mt-12">
          <img
            src="/qiro_logo.png"
            alt=""
            aria-hidden="true"
            className="size-16 brightness-0 invert object-contain sm:size-20"
          />
          <span className="mt-1 font-display text-3xl font-extrabold tracking-[0.18em] text-white sm:text-4xl">
            QIRO
          </span>
          <span className="mt-1 text-[11px] font-semibold tracking-[0.4em] text-white/80">
            TECH
          </span>
        </div>
        <p className="mt-6 max-w-md text-center text-sm leading-relaxed text-white/90 sm:mt-8 sm:text-base lg:mt-24 lg:text-lg">
          Manage leads, follow-ups, and quotations in one place.
          <span className="block">Simple tools for stronger customer relationships.</span>
        </p>
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -right-px top-0 hidden h-full w-52 lg:block"
          viewBox="0 0 128 900"
          preserveAspectRatio="none"
        >
          <path
            d="M128 0H68C42 37 88 67 60 105C32 143 84 172 57 211C30 250 83 280 55 320C27 360 81 390 53 430C25 470 80 500 52 540C24 580 79 610 51 650C23 690 79 720 51 760C24 800 78 837 47 900H128Z"
            fill="#a8d7e1"
          />
          <path
            d="M128 0H89C65 39 106 68 78 107C51 145 103 175 76 214C49 252 101 283 74 322C46 362 99 393 72 432C45 471 98 502 70 542C43 581 96 612 69 652C42 691 96 723 68 762C42 800 94 839 62 900H128Z"
            fill="#d5edf1"
          />
          <path
            d="M128 0H110C85 37 119 68 93 106C67 144 119 174 91 213C64 252 117 282 89 322C61 361 115 392 87 432C60 471 114 502 86 542C58 581 112 612 84 652C57 691 111 723 83 762C57 801 109 839 76 900H128Z"
            fill="white"
          />
        </svg>
        <p className="hidden text-center text-xs text-white/75 lg:mt-auto lg:block lg:pt-12">
          QIRO CRM · QIRO TECH Innovation Pvt. Ltd.
        </p>
      </section>

      <section className="relative flex min-h-[calc(100vh-300px)] items-center justify-center overflow-hidden px-6 py-12 sm:px-10 lg:min-h-screen lg:px-12 xl:px-20">
        <img
          src="/qiro_logo.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 -right-16 w-64 opacity-[0.045] sm:w-80 lg:-bottom-20 lg:-right-20 lg:w-[24rem]"
        />
        <div className="relative z-10 w-full max-w-[340px]">
          <div className="mb-8">
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-primary sm:text-[42px]">Log in</h1>
            <p className="mt-2 text-base text-neutral-600">Please fill in your credentials to log in.</p>
          </div>

          <form className="space-y-5" onSubmit={onSubmit}>
            <div>
              <label htmlFor="username" className="sr-only">Username or email</label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                placeholder="Username or email"
                aria-label="Username or email"
                className="h-12 w-full border-0 border-b border-neutral-400 bg-transparent px-0 text-base text-neutral-800 outline-none transition placeholder:text-neutral-500 focus:border-primary focus:ring-0"
              />
            </div>

            <div>
              <label htmlFor="password" className="sr-only">Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Password"
                  className="h-12 w-full border-0 border-b border-neutral-400 bg-transparent px-0 pr-12 text-base text-neutral-800 outline-none transition placeholder:text-neutral-500 focus:border-primary focus:ring-0"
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

            <label className="flex items-center gap-2 text-sm text-primary">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                className="size-4 rounded border-neutral-400 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              />
              Remember Me
            </label>

            {error ? (
              <p role="alert" className="rounded-lg border border-[#f9c7c1] bg-[#fff1f0] px-3 py-2 text-sm font-medium text-[#c64d49]">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="brand-surface mx-auto mt-8 inline-flex h-12 w-full items-center justify-center rounded-lg text-base font-bold text-primary-foreground shadow-float transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-70 sm:w-44"
            >
              {busy ? "Logging in..." : "Log in"}
            </button>

            <p className="pt-1 text-center text-sm italic text-neutral-500">
              Do not share your login credentials with anyone.
            </p>
            <p className="text-center text-sm text-neutral-600">
              New salesperson?{" "}
              <Link to="/staff-signup" className="font-bold text-primary hover:underline">
                Request staff access
              </Link>
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
