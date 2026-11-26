// Minimal layout for pages guests open without logging in.
export const dynamic = "force-dynamic";

export default function PublicLayout({ children }) {
  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12">{children}</main>
    </div>
  );
}
