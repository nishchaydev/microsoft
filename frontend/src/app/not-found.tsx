export default function NotFound() {
  return (
    <div className="flex h-screen items-center justify-center bg-[var(--bg)]">
      <div className="text-center">
        <p className="text-6xl font-bold text-[var(--text-subtle)]">404</p>
        <p className="mt-2 text-[var(--text-muted)]">Page not found</p>
        <a href="/" className="mt-4 inline-block text-sm text-brand-600 hover:underline">
          Back to dashboard
        </a>
      </div>
    </div>
  );
}
