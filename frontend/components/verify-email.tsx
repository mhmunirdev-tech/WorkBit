"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api } from "../lib/api";
import { showToast } from "../lib/toast";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { AuthShowcase } from "./auth-showcase";
import { PasswordInput } from "./ui/password-input";

export function VerifyEmail({
  email: initialEmail,
  isNewRegistration,
}: {
  email: string;
  isNewRegistration: boolean;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"pending" | "success">("pending");
  const [message, setMessage] = useState("");

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      const invalidField = form.querySelector(":invalid");
      const message = invalidField instanceof HTMLInputElement && invalidField.type === "email"
        ? "Enter a valid email address."
        : invalidField instanceof HTMLInputElement && invalidField.name === "password"
          ? "Choose a strong password with at least eight characters."
          : invalidField instanceof HTMLInputElement && invalidField.name === "confirm_password"
            ? "Confirm your password."
            : "Enter the six-digit verification code.";
      setMessage(message);
      return;
    }
    if (isNewRegistration && password !== confirmPassword) {
      setMessage("Your passwords do not match.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await api<{ message: string }>("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({
          email,
          code,
          ...(isNewRegistration
            ? { password, confirm_password: confirmPassword }
            : {}),
        }),
      });
      setState("success");
      setMessage(result.message);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Your email could not be verified.";
      setMessage(message);
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    if (!email.trim()) {
      const message = "Enter the email address you used to create your account.";
      setMessage(message);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await api<{ message: string }>("/auth/request-verification", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setMessage(result.message);
      showToast({
        title: "Verification code sent",
        description: result.message,
        variant: "success",
        kind: "otp-sent",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "A new verification code could not be requested.";
      setMessage(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-layout">
      <AuthShowcase />
      <Card className="auth-card auth-form-panel" asChild><section aria-live="polite">
        <p className="eyebrow">EMAIL VERIFICATION</p>
        <h1>{state === "success" ? "Email verified" : "Enter your verification code"}</h1>
        <p>
          {state === "success"
            ? "Your email address is verified. You can now sign in."
            : "Enter the six-digit code we sent to your email address. The code expires after 10 minutes."}
        </p>
        {state === "pending" && (
          <form className="auth-form" onSubmit={(event) => void verify(event)} noValidate>
            <Label>
              Email address
              <Input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Label>
            <Label>
              Six-digit code
              <Input
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                minLength={6}
                maxLength={6}
                required
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className="verification-code-input"
              />
            </Label>
            {isNewRegistration && (
              <>
                <Label>
                  Choose a password
                  <PasswordInput
                    name="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </Label>
                <Label>
                  Confirm password
                  <PasswordInput
                    name="confirm_password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                  />
                </Label>
              </>
            )}
            <Button className="primary" disabled={busy || code.length !== 6}>
              {busy ? "Please wait…" : "Verify email"}
            </Button>
          </form>
        )}
        {message && (
          <Alert className="form-message" role={state === "success" ? "status" : "alert"}>
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}
        {state === "pending" ? (
          <Button className="text-link" variant="link" type="button" onClick={() => void resendCode()} disabled={busy}>
            Resend verification code
          </Button>
        ) : (
          <Button className="verify-login-link" asChild><Link href="/login">Continue to sign in</Link></Button>
        )}
        <p><Link href="/login">Return to sign in</Link></p>
      </section></Card>
      </div>
    </main>
  );
}
