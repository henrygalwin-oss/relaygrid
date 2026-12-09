import { CommandWorkspace } from "@/components/layout/CommandWorkspace";
import { SwarmProvider } from "@/components/providers/SwarmProvider";

export default function HomePage() {
  return (
    <SwarmProvider>
      <CommandWorkspace />
    </SwarmProvider>
  );
}
