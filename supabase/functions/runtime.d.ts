// Server runtime globals used by the edge function when checked outside Deno.
declare namespace Deno {
    function serve(handler: (request: Request) => Response | Promise<Response>): void;
    namespace env {
        function get(key: string): string | undefined;
    }
}
