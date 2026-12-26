"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { countries, type TCountryCode } from "countries-list";
import { ArrowRight, LockKeyhole, Mail, Smartphone, TicketCheck, UserRound } from "lucide-react";
import { api } from "../lib/api";
import { showToast } from "../lib/toast";
import { AuthShowcase } from "./auth-showcase";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { PasswordInput } from "./ui/password-input";

const countryOptions = Object.entries(countries)
  .filter(([, country]) => country.phone.length > 0)
  .sort(([, first], [, second]) => first.name.localeCompare(second.name));

export function AuthForm({
  mode,
  defaultDestination = "/dashboard",
}: {
  mode: "login" | "register" | "forgot";
  defaultDestination?: string;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [selectedCountry, setSelectedCountry] = useState<TCountryCode>("BD");

  useEffect(() => {
    if (mode === "register") {
      const code = new URLSearchParams(window.location.search).get("referral") ?? "";
      setReferralCode(code);
    }
  }, [mode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      const invalidField = form.querySelector(":invalid");
      const message = invalidField instanceof HTMLInputElement && invalidField.type === "email"
        ? "Enter a valid email address."
        : invalidField instanceof HTMLInputElement && invalidField.type === "password"
          ? "Check the password and make sure it meets the minimum length."
          : "Please complete all required fields with valid information.";
      setMessage(message);
      if (mode === "login") {
        showToast({
          title: "Check your sign-in details",
          description: message,
          variant: "destructive",
          kind: "login-error",
        });
      }
      return;
    }
    const data = new FormData(form);
    if (mode === "register" && data.get("password") !== data.get("confirmPassword")) {
      setMessage("Your passwords do not match.");
      return;
    }
    setBusy(true);
    setMessage("");

    try {
      if (mode === "login") {
        const loginPath = defaultDestination === "/admin" ? "/auth/admin/login" : "/auth/login";
        await api(loginPath, {
          method: "POST",
          body: JSON.stringify({ email: data.get("email"), password: data.get("password") }),
        });
        const requestedPath = new URLSearchParams(window.location.search).get("returnTo");
        const requestedPathname = requestedPath?.split("?")[0].replace(/\/+$/, "") || "";
        const isAdminLogin = defaultDestination === "/admin";
        const safeRequestedPath = isAdminLogin
          ? requestedPathname === "/admin" || requestedPathname.startsWith("/admin/")
            ? requestedPathname === "/admin/login" ? null : requestedPath
            : null
          : requestedPathname === "/login" || requestedPathname === "/admin/login"
            ? null
            : requestedPath;
        const destination =
          safeRequestedPath?.startsWith("/") && !safeRequestedPath.startsWith("//")
            ? safeRequestedPath
            : defaultDestination;
        showToast({
          title: "Signed in",
          description: "Welcome back to WorkBit.",
          variant: "success",
          kind: "login-success",
        });
        router.push(destination);
        return;
      }

      if (mode === "forgot") {
        const result = await api<{ message: string }>("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: data.get("email") }),
        });
        setMessage(result.message);
        return;
      }

      const email = String(data.get("email") ?? "").trim();
        const localPhone = String(data.get("phoneNumber") ?? "").replace(/\D/g, "").replace(/^0/, "");
        const countryData = countries[selectedCountry];
      await api("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: data.get("fullName"),
          email,
          password: data.get("password"),
          confirm_password: data.get("confirmPassword"),
          country: selectedCountry,
          phone_number: localPhone ? `+${countryData.phone[0]}${localPhone}` : null,
          referral_code: referralCode || null,
          terms_accepted: data.get("terms") === "on",
        }),
      });
      showToast({
        title: "Verification code sent",
        description: "Your account is ready. Check your email for the verification code.",
        variant: "success",
        kind: "otp-sent",
      });
      router.push(`/verify-email?email=${encodeURIComponent(email)}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The request could not be completed.";
      setMessage(message);
      if (mode === "login") {
        showToast({
          title: "Sign-in failed",
          description: message,
          variant: "destructive",
          kind: "login-error",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === "login"
      ? "Welcome back"
      : mode === "register"
        ? "Create your account"
        : "Reset your password";

  return (
    <main className={`auth-page auth-page-${mode}`}>
      <div className="auth-layout">
        <AuthShowcase />
        <Card className="auth-card auth-form-panel" asChild><section>
        <Link className="auth-brand-badge" href="/"><i>W</i><span>WorkBit</span></Link>
        <h1>{title}</h1>
        <p className="auth-subtitle">
          {mode === "forgot"
            ? "Enter your email and we’ll send a reset link if the account exists."
            : mode === "register"
              ? "Work. Connect. Earn — with transparent, verified rewards."
              : "Work. Connect. Earn — with transparent, verified rewards."}
        </p>
        <form className="auth-form" onSubmit={submit} noValidate>
          {mode === "register" && (
            <>
              <Label className="auth-field">
                <span className="auth-field-label">Full name</span>
                <span className="auth-input-shell">
                  <UserRound aria-hidden="true" />
                  <Input name="fullName" aria-label="Full name" autoComplete="name" required minLength={2} placeholder="Full name" />
                </span>
              </Label>
              <Label className="auth-field">
                <span className="auth-field-label">Country</span>
                <select
                  className="auth-country-select"
                  value={selectedCountry}
                  onChange={(event) => setSelectedCountry(event.target.value as TCountryCode)}
                  required
                  aria-label="Country"
                >
                  {countryOptions.map(([code, country]) => (
                    <option key={code} value={code}>
                      {country.name} ({code}) +{country.phone[0]}
                    </option>
                  ))}
                </select>
                <input type="hidden" name="country" value={selectedCountry} />
              </Label>
              <Label className="auth-field">
                <span className="auth-field-label">Mobile number</span>
                <span className="auth-phone-control">
                  <span className="auth-phone-prefix" aria-label={`Calling code +${countries[selectedCountry].phone[0]}`}>
                    +{countries[selectedCountry].phone[0]}
                  </span>
                  <Smartphone aria-hidden="true" />
                  <Input
                    name="phoneNumber"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    aria-label="Mobile number"
                    placeholder="Mobile number"
                    maxLength={18}
                    required
                  />
                </span>
              </Label>
            </>
          )}
          <Label className="auth-field">
            <span className="auth-field-label">Email address</span>
            <span className="auth-input-shell">
              <Mail aria-hidden="true" />
              <Input name="email" aria-label="Email address" type="email" autoComplete="email" required placeholder="Email address" />
            </span>
          </Label>
          {mode === "register" && (
            <Label className="auth-field">
              <span className="auth-field-label">Referral code (optional)</span>
              <span className="auth-input-shell">
                <TicketCheck aria-hidden="true" />
                <Input
                  name="referralVisible"
                  value={referralCode}
                  onChange={(event) => setReferralCode(event.target.value)}
                  aria-label="Referral code (optional)"
                  placeholder="Referral code (optional)"
                />
              </span>
            </Label>
          )}
          {mode !== "forgot" && (
            <Label className="auth-field">
              <span className="auth-field-label">Password</span>
              <span className="auth-input-shell">
                <LockKeyhole aria-hidden="true" />
                <PasswordInput name="password" aria-label="Password" autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={8} placeholder="Password" />
              </span>
            </Label>
          )}
          {mode === "register" && (
            <>
              <Label className="auth-field">
                <span className="auth-field-label">Confirm password</span>
                <span className="auth-input-shell">
                  <LockKeyhole aria-hidden="true" />
                  <PasswordInput name="confirmPassword" aria-label="Confirm password" autoComplete="new-password" required minLength={8} placeholder="Confirm password" />
                </span>
              </Label>
              <Label className="check policy-acceptance">
                <Checkbox name="terms" required />
                <span>
                  I accept the <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link>.
                </span>
              </Label>
            </>
          )}
          <Button className="primary" disabled={busy}>
            {busy
              ? "Please wait…"
              : mode === "login"
                ? "Sign in"
                : mode === "register"
                  ? "Create account"
                  : "Send reset link"}
            {mode === "register" && !busy && <ArrowRight aria-hidden="true" />}
          </Button>
        </form>
        {message && <Alert className="form-message" role="status"><AlertDescription>{message}</AlertDescription></Alert>}
        {mode === "login" && (
          defaultDestination === "/admin"
            ? <p><Link href="/forgot-password">Forgot password?</Link> · Admin accounts are provisioned by an authorized administrator. <Link href="/login">User sign in</Link></p>
            : <p><Link href="/forgot-password">Forgot password?</Link> · <Link href="/register">Create an account</Link> · <Link href="/fraud-appeal">Account review appeal</Link></p>
        )}
        {mode === "register" && <p>Already have an account? <Link href="/login">Sign in</Link></p>}
        </section></Card>
      </div>
    </main>
  );
}
