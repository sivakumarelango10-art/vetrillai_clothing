import { forbidden } from "next/navigation";

/** Where src/proxy.ts shows customers who opened an admin address. What they see is src/app/forbidden.tsx. */
export default function AccessRestricted() {
  forbidden();
}
