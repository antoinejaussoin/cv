const KEEPALIVE_MS = 15_000;

export function longJsonResponse(work: () => Promise<unknown>): Response {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const stopTimer = () => {
        if (timer) {
          clearInterval(timer);
          timer = undefined;
        }
      };

      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
          stopTimer();
        }
      };

      const finish = () => {
        if (closed) return;
        closed = true;
        stopTimer();
        try {
          controller.close();
        } catch {
          // The client disconnected while Claude was still working.
        }
      };

      send(" ");
      timer = setInterval(() => {
        send(" ");
      }, KEEPALIVE_MS);

      void work()
        .then((value) => {
          send(JSON.stringify(value));
        })
        .catch((error) => {
          const message =
            error instanceof Error ? error.message : "Claude request failed";
          send(JSON.stringify({ error: message }));
        })
        .finally(() => {
          finish();
        });
    },
    cancel() {
      closed = true;
      if (timer) {
        clearInterval(timer);
        timer = undefined;
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
