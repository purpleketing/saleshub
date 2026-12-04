import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { Logo } from "@/components/brand/Brand";

export const metadata = { title: "Sign in | Purple Sales Presentation" };

/** Only same-site relative paths are allowed as a post-login destination. */
function safeRedirect(from: string | string[] | undefined): string {
  const value = Array.isArray(from) ? from[0] : from;
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) return "/";
  return value;
}

const ERROR_COPY: Record<string, string> = {
  AccessDenied: "Your account does not have access. Ask an administrator to add you.",
  OAuthAccountNotLinked: "This email is linked to a different sign-in method. Ask an administrator for help.",
  Configuration: "Sign-in is not configured yet. Check the Google credentials in the environment.",
};

export default async function LoginPage(props: PageProps<"/login">) {
  const params = await props.searchParams;
  const destination = safeRedirect(params.from);

  // A valid session skips the login screen. A stale cookie does not.
  const session = await auth();
  if (session?.user) redirect(destination);

  const errorKey = Array.isArray(params.error) ? params.error[0] : params.error;
  const errorMessage = errorKey ? (ERROR_COPY[errorKey] ?? "Sign-in failed. Try again in a moment.") : null;

  return (
    <main className="grid flex-1 grid-cols-1 lg:grid-cols-2">
      <section className="flex items-center justify-center bg-paper px-8 py-16">
        <div className="w-full max-w-sm">
          <Logo variant="color" width={236} />
          <h1 className="mt-12 text-4xl font-extrabold text-purple">Sign in.</h1>
          <p className="mt-3 leading-relaxed text-ink/70">
            Use your Purple Google account. Access is limited to people an administrator has added.
          </p>

          {errorMessage ? (
            <p role="alert" className="mt-6 rounded-xl bg-mist px-4 py-3 text-sm text-purple-deep ring-1 ring-purple-t1">
              {errorMessage}
            </p>
          ) : null}

          <form
            className="mt-8"
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: destination });
            }}
          >
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-3 rounded-xl bg-purple px-6 py-4 font-extrabold text-paper hover:bg-purple-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 rounded-full bg-paper p-0.5">
                <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z" />
                <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
                <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8z" />
                <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
              </svg>
              Continue with Google
            </button>
          </form>
        </div>
      </section>

      <section
        aria-hidden="true"
        className="hidden items-end p-16 text-paper lg:flex"
        style={{ background: "var(--gradient-panel)" }}
      >
        <p className="max-w-md text-4xl font-extrabold leading-tight">Present Purple to every client, with the right prices every time.</p>
      </section>
    </main>
  );
}
