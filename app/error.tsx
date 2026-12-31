"use client";

import { ErrorScreen } from "@/components/error-screen";

// Anything else that fails, including the app layout itself (for example the profile lookup).
export default function RootError(props: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <ErrorScreen {...props} />
    </div>
  );
}
