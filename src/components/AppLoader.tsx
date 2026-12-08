import logoIcon from "@/assets/bitkern-icon.png";

export function AppLoader() {
  return (
    <div role="status" aria-label="Loading page" className="fixed inset-0 z-50 flex min-h-dvh items-center justify-center bg-background">
      <div className="relative flex size-28 items-center justify-center">
        <div className="absolute inset-0 rounded-full border border-primary/15" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-primary border-r-accent motion-reduce:animate-none" />
        <img src={logoIcon} alt="Bitkern" width={56} height={56} className="size-14 object-contain" />
      </div>
      <span className="sr-only">Loading page</span>
    </div>
  );
}