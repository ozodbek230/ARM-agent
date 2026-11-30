/** Statik, temaga moslashuvchan fon qatlami.
 *  Harakatlanuvchi blurli dog'lar o'rniga yumshoq gradient "mesh" + nozik chiziqli to'r.
 *  Ranglar `brand/accent/violet` tokenlaridan olinadi — aksent almashsa, fon ham moslashadi. */
export function AppBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="app-bg-mesh absolute inset-0" />
      <div className="app-bg-grid absolute inset-0" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-500/40 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white/60 dark:to-ink-950/80" />
    </div>
  );
}
