/** Toast bildirishnomasi — barcha sahifalarda bir xil ko'rinish. */
export function Toast({ xabar }: { xabar: string | null }) {
  if (!xabar) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-[60] max-w-sm rounded-2xl bg-slate-900 px-4 py-3.5 text-sm text-white shadow-xl dark:bg-white dark:text-slate-900"
    >
      {xabar}
    </div>
  );
}
