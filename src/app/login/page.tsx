import { Suspense } from "react";
import Link from "next/link";
import { copy } from "@/copy/en";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="text-sm uppercase tracking-widest text-muted">
          {copy.platformName}
        </Link>
        <h1 className="mt-2 mb-8 font-script text-5xl">{copy.login.title}</h1>
        <Suspense>
          <LoginForm />
        </Suspense>
        <p className="mt-8 text-sm text-muted">{copy.login.noAccount}</p>
      </div>
    </main>
  );
}
