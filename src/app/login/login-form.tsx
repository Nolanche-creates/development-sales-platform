"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { copy } from "@/copy/en";
import { signIn, type LoginState } from "./actions";

export function LoginForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {
    error: params.get("error") === "link" ? copy.login.linkFailed : null,
  });

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="next" value={params.get("next") ?? "/app"} />
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">{copy.login.email}</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          className="rounded-lg border border-foreground/30 px-4 py-3 text-base outline-none focus:border-foreground focus:ring-2 focus:ring-accent"
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">{copy.login.password}</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="rounded-lg border border-foreground/30 px-4 py-3 text-base outline-none focus:border-foreground focus:ring-2 focus:ring-accent"
        />
      </label>
      {state.error && (
        <p role="alert" className="rounded-lg border-l-4 border-foreground bg-accent/30 px-4 py-3 text-sm">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-foreground px-6 py-4 text-base font-semibold text-background disabled:opacity-60"
      >
        {pending ? copy.login.submitting : copy.login.submit}
      </button>
    </form>
  );
}
