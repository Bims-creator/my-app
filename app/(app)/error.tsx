"use client";

import { ErrorScreen } from "@/components/error-screen";

// A page inside the app failed to load. The header and tab bar stay put.
export default function AppError(props: { error: unknown; retry: () => void }) {
  return <ErrorScreen {...props} />;
}
