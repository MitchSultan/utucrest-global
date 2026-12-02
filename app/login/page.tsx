import Link from "next/link";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-warm-ivory px-5 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-white p-8 shadow-lg md:p-10">
        <Link href="/" className="font-display text-lg font-bold text-deep-teal">
          UtuCrest Global
        </Link>
        <div className="mt-8">
          <LoginForm reason={reason} />
        </div>
      </div>
    </div>
  );
}
