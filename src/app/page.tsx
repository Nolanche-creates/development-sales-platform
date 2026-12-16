import Link from "next/link";
import { copy } from "@/copy/en";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col justify-center gap-8 bg-foreground px-6 py-16 text-background">
      <div className="mx-auto w-full max-w-xl">
        <p className="text-sm uppercase tracking-widest text-accent">{copy.platformName}</p>
        <h1 className="mt-4 font-script text-5xl leading-tight sm:text-6xl">{copy.home.title}</h1>
        <p className="mt-6 text-lg text-white/80">{copy.home.intro}</p>
        <Link
          href="/login"
          className="mt-10 inline-block rounded-full bg-accent px-8 py-4 text-lg font-semibold text-foreground"
        >
          {copy.home.signIn}
        </Link>
      </div>
    </main>
  );
}
