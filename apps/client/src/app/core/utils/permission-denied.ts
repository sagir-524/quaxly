import { toast } from '@spartan-ng/brain/sonner';

/** One toast at a time, however many requests or guards report it at once. */
const TOAST_ID = 'permission-denied';

/** Warns that the user lacks access. Call in the browser only (toasts don't exist during SSR). */
export function notifyPermissionDenied(
  message = "You don't have permission to access that page.",
): void {
  toast.warning(message, { id: TOAST_ID });
}
