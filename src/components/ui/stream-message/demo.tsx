"use client";

import { useEffect, useState } from "react";
import { StreamMessage } from "./stream-message";

const reply = `Use **Server Components** for anything that only reads data, and drop to a client component only where you need state or event handlers [1].

- Fetch in the server component and pass plain props down, so nothing ships to the browser twice.
- Keep \`"use client"\` at the leaves: a button, a form, a chart [2].
- Wrap slow parts in \`<Suspense>\` so the shell streams first and the rest arrives as it is ready [3].

The result is less JavaScript on the page and a first paint that no longer waits on your slowest query.`;

const sources = [
  { title: "Server and Client Components", url: "https://nextjs.org/docs/app/getting-started/server-and-client-components" },
  { title: "Composition patterns", url: "https://react.dev/reference/rsc/use-client" },
  { title: "Loading UI and streaming", url: "https://vercel.com/docs/streaming" },
];

const tokens = reply.match(/\S+\s*|\s+/g) ?? [];
const THINK = 1600;

export default function Demo() {
  const [run, setRun] = useState(0);
  const [count, setCount] = useState(0);
  const [thinking, setThinking] = useState(true);

  useEffect(() => {
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      // Tokens arrive the way a network delivers them: uneven bursts with pauses between.
      // The component smooths this into an even flow.
      i = Math.min(tokens.length, i + 1 + Math.floor(Math.random() * 4));
      setCount(i);
      if (i < tokens.length) timer = setTimeout(step, 80 + Math.random() * 200);
    };
    const start = setTimeout(() => {
      setThinking(false);
      step();
    }, THINK);
    return () => {
      clearTimeout(start);
      clearTimeout(timer);
    };
  }, [run]);

  const text = tokens.slice(0, count).join("");
  const streaming = thinking || count < tokens.length;

  return (
    <div style={{ width: "min(100%, 560px)", minHeight: 430 }}>
      <StreamMessage
        key={run}
        author={{ name: "Assistant" }}
        reasoning={{
          active: thinking,
          duration: THINK * 2,
          content:
            "They are asking where the client boundary should sit. Answer with the rule, three concrete habits, and why it pays off. Cite the docs for each habit.",
        }}
        text={text}
        streaming={streaming}
        sources={sources}
        onRetry={() => {
          setCount(0);
          setThinking(true);
          setRun((n) => n + 1);
        }}
      />
    </div>
  );
}
