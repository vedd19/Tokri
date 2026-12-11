import { ButtonLink, Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Logo />
      <h1 className="mt-8 font-display text-3xl font-bold">We couldn&apos;t find that page</h1>
      <p className="mt-2 max-w-sm text-ink-2">If you scanned a QR code, it may have been replaced. Please ask the staff for help.</p>
      <ButtonLink href="/" className="mt-6">
        Go home
      </ButtonLink>
    </div>
  );
}
