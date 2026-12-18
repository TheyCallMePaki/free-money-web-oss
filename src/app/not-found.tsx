import { Compass } from "lucide-react";

import { EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <EmptyState
      action="Back Home"
      actionHref="/"
      description="That Arena path is not active. Head back home to continue your streak, use Energy, or check Missions."
      icon={Compass}
      title="Page Not Found"
    />
  );
}
