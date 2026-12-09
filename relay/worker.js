// ClickUp -> GitHub Actions relay (Cloudflare Worker).
//
// ClickUp sends a webhook when a task's status changes. GitHub can only start a workflow from a
// request that has its own shape ({"event_type": ...}), so this Worker translates one into the other:
//
//   ClickUp webhook (taskStatusUpdated) -> verify signature -> status == TRIGGER_STATUS?
//     -> POST https://api.github.com/repos/<GITHUB_REPO>/dispatches  {event_type: "clickup-test"}
//
// Settings (Cloudflare dashboard -> Worker -> Settings -> Variables and Secrets):
//   GITHUB_REPO             plain text, e.g. naziri-mh/clickup-ci-demo
//   TRIGGER_STATUS          plain text, e.g. test
//   GITHUB_TOKEN            secret: fine-grained token, this repo only, "Contents: Read and write"
//   CLICKUP_WEBHOOK_SECRET  secret: the "secret" returned when the ClickUp webhook was created
//
// Watch it live: Worker -> Logs -> Begin log stream (or `npx wrangler tail`).

export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return new Response("ClickUp -> GitHub relay is running.\n");
    }

    const body = await request.text();
    const signature = request.headers.get("X-Signature") || "";
    if (!(await hasValidSignature(body, signature, env.CLICKUP_WEBHOOK_SECRET))) {
      console.log("Rejected: invalid or missing X-Signature");
      return new Response("invalid signature\n", { status: 400 });
    }

    const event = JSON.parse(body);
    const statusChange = (event.history_items || []).find((item) => item.field === "status");
    const newStatus = statusChange?.after?.status?.toLowerCase();
    console.log(`ClickUp ${event.event}: task ${event.task_id} -> "${newStatus}"`);

    // Answer 200 to everything we ignore, so ClickUp does not mark the webhook as failing.
    if (event.event !== "taskStatusUpdated" || newStatus !== (env.TRIGGER_STATUS || "test").toLowerCase()) {
      return new Response("ignored\n");
    }

    const response = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/dispatches`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
        "User-Agent": "clickup-ci-relay",
      },
      body: JSON.stringify({ event_type: "clickup-test", client_payload: { task_id: event.task_id } }),
    });

    // GitHub answers 204 No Content when the workflow run was requested.
    console.log(`GitHub repository_dispatch -> HTTP ${response.status}`);
    if (!response.ok) {
      console.log(await response.text());
      return new Response("github dispatch failed\n", { status: 502 });
    }
    return new Response("workflow started\n");
  },
};

// ClickUp signs every webhook: X-Signature = hex(HMAC-SHA256(raw body, webhook secret)).
export async function hasValidSignature(body, signature, secret) {
  if (!secret || !signature) {
    return false;
  }
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
  const expected = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return constantTimeEquals(expected, signature.toLowerCase());
}

function constantTimeEquals(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
