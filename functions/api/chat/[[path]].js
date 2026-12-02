export async function onRequest(context) {
  const url = new URL(context.request.url);
  // Strip "/api/chat" and forward the exact path + query to Supabase
  const targetPath = url.pathname.replace(/^\/api\/chat/, "") + url.search;
  const supabaseUrl = `https://supabase.co${targetPath}`;

  const headers = new Headers(context.request.headers);
  headers.set("Host", "jaaddwxocvztddrvymdj.supabase.co");

  const response = await fetch(supabaseUrl, {
    method: context.request.method,
    headers,
    body: context.request.method !== "GET" && context.request.method !== "HEAD"
      ? context.request.body
      : undefined
  });

  return new Response(response.body, {
    status: response.status,
    headers: response.headers
  });
}
