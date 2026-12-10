import Image from "next/image";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { configProblems } from "@/lib/env";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  if (await isAdmin()) redirect("/");
  const problems = configProblems();
  return (
    <div className="bg-velvet flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-ivory p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image src="/brand/kridaan-logo-mark.webp" alt="" width={643} height={410} className="h-20 w-auto" priority />
          <h1 className="mt-2 font-serif text-2xl font-bold text-maroon-800">KRIDAAN Admin</h1>
          <p className="text-sm text-muted">Sign in to manage your website</p>
        </div>
        {problems.length > 0 && (
          <ul className="mb-4 space-y-1 rounded-xl bg-maroon-100/70 p-3 text-xs text-maroon-800">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        <LoginForm next={typeof next === "string" ? next : "/"} />
      </div>
    </div>
  );
}
