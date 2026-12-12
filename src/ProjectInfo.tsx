import { useId, useState } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ProjectInfo() {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();

  return (
    <section aria-label="About this project" className="mt-10 border-t pt-3">
      <h2>
        <Button
          variant="ghost"
          className="h-auto w-full justify-start py-3 text-base"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded(!expanded)}
        >
          <BookOpen aria-hidden="true" />
          About this project
          <ChevronDown aria-hidden="true" className={expanded ? "ml-auto rotate-180" : "ml-auto"} />
        </Button>
      </h2>
      <div id={contentId} hidden={!expanded} className="max-w-prose space-y-3 px-4 pt-2 pb-4 text-sm leading-relaxed text-muted-foreground">
        <p>We built Courtside to learn full-stack development by taking one tennis reservation from a click in the browser to a saved booking.</p>
        <p><strong className="text-foreground">From React to Node.js.</strong> The React form sends the selected session to an Express API written in TypeScript. The server validates the request and saves the reservation in SQLite or PostgreSQL.</p>
        <p><strong className="text-foreground">Two players, one slot.</strong> Both players can see the same hour as available. A database constraint allows only one booking per court and start time. The other player gets an HTTP 409 conflict and can choose another session.</p>
        <p><strong className="text-foreground">Testing concurrency.</strong> We send two competing requests for the same slot, then reopen the database and check that exactly one reservation survived.</p>
      </div>
    </section>
  );
}
