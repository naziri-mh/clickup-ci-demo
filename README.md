# ClickUp → GitHub Actions demo

Move a ClickUp card to **TEST** and watch the tests run on GitHub Actions. When they finish, the card moves itself:
**DONE** if the tests pass, back to **IN PROGRESS** if they fail. Each run leaves a comment with a link on the card.

```mermaid
sequenceDiagram
    participant U as You (ClickUp board)
    participant C as ClickUp
    participant W as Cloudflare Worker (relay)
    participant G as GitHub Actions
    U->>C: drag card to TEST
    C->>W: webhook taskStatusUpdated (signed)
    W->>W: check signature, status == test?
    W->>G: repository_dispatch "clickup-test" (task id)
    G->>C: comment "Tests started" + run link
    G->>G: checkout, mvn verify
    alt tests pass
        G->>C: status DONE + comment "Tests passed"
    else tests fail
        G->>C: status IN PROGRESS + comment "Tests failed"
    end
```

Why a relay? ClickUp sends its own fixed webhook body, while GitHub only starts a workflow from a request
shaped like `{"event_type": ...}`. The Worker (`relay/worker.js`, ~40 lines) checks ClickUp's signature
and translates one request into the other.

## What is where

| Part | Location |
|---|---|
| Board | ClickUp → space **CI Demo** → list **Demo board** (statuses: to do, in progress, test, done) |
| Code under test | `src/main/java/demo/Calculator.java`, tests in `src/test/java/demo/CalculatorTest.java` |
| Workflow | `.github/workflows/clickup-test.yml` |
| Relay | `relay/worker.js`, deployed as a Cloudflare Worker |
| Red-path branch | `demo/broken` (multiply has a bug), used by cards with `[broken]` in the name |

## Run the demo (every time)

Open three windows side by side:

1. **ClickUp:** CI Demo → Demo board (Board view)
2. **Cloudflare:** Workers & Pages → `clickup-ci-relay` → Logs → *Begin log stream*
3. **GitHub:** this repository → Actions

Then:

| Step | You do | You see |
|---|---|---|
| Green path | Drag **Add multiply operation** to TEST | Worker log: `task … -> "test"`, `HTTP 204` · new run in Actions · card comment *Tests started on branch main* · ~40 s later the card jumps to **DONE**, comment *Tests passed (Tests run: 5 …)* |
| Red path | Drag **Release candidate check [broken]** to TEST | Run tests `demo/broken` · `shouldMultiply expected 6 but was 5` · card jumps back to **IN PROGRESS**, comment *Tests failed* |
| Repeat | Move the green card back to IN PROGRESS, then to TEST again | Same flow again |

Nothing runs between demos: the Worker only wakes up when ClickUp calls it, and the workflow only runs when the Worker starts it.

## One-time setup

You need: a GitHub account, a free Cloudflare account, ClickUp (CI Demo space already created).
**Tokens are typed only into the GitHub / Cloudflare secret fields and your own terminal — never into code, commits, chat or screenshots.**

### 1. GitHub repository
```bash
cd clickup-ci-demo
git init -b main
git add . && git commit -m "ClickUp -> GitHub Actions demo"
gh repo create clickup-ci-demo --public --source=. --push   # or create it on github.com and push
./scripts/create-broken-branch.sh                            # creates and pushes demo/broken
```

### 2. Tokens
| Token | Where to create | Settings | Stored in |
|---|---|---|---|
| ClickUp API token (`pk_…`) | ClickUp → Settings → Apps → API Token | – | GitHub repo → Settings → Secrets and variables → Actions → `CLICKUP_TOKEN` |
| GitHub fine-grained token | GitHub → Settings → Developer settings → Fine-grained tokens | Repository access: only `clickup-ci-demo`; Permissions: **Contents: Read and write**; expiry: end of internship | Cloudflare Worker secret `GITHUB_TOKEN` |

### 3. Cloudflare Worker
1. Cloudflare dashboard → Workers & Pages → Create → **Create Worker** → name `clickup-ci-relay` → Deploy.
2. **Edit code** → replace everything with `relay/worker.js` → Deploy.
3. Settings → Variables and Secrets → add:
   - `GITHUB_REPO` (Text): `<your-github-user>/clickup-ci-demo`
   - `TRIGGER_STATUS` (Text): `test`
   - `GITHUB_TOKEN` (Secret): the fine-grained token
4. Open the Worker URL in a browser: it should say *ClickUp -> GitHub relay is running.*

### 4. ClickUp webhook
```bash
export CLICKUP_TOKEN=pk_...      # in your terminal only
./scripts/register-clickup-webhook.sh https://clickup-ci-relay.<subdomain>.workers.dev
```
Copy `"secret"` from the answer into the Worker as Secret `CLICKUP_WEBHOOK_SECRET`. Done.

## Troubleshooting

| Symptom | Check |
|---|---|
| Nothing in the Worker log | `./scripts/list-clickup-webhooks.sh` → `health.status` must be `active`. A suspended webhook can be re-enabled with the ClickUp API (PUT `/webhook/{id}` with `"status": "active"`). |
| Worker log: `Rejected: invalid or missing X-Signature` | `CLICKUP_WEBHOOK_SECRET` does not match the webhook's secret. |
| Worker log: `HTTP 401/403/404` from GitHub | `GITHUB_TOKEN` expired or lacks *Contents: Read and write*, or `GITHUB_REPO` is wrong. |
| Run starts but card does not move | GitHub secret `CLICKUP_TOKEN` missing or wrong; see the failing step in the run log. |
| Want to run without ClickUp | Actions → *ClickUp card tests* → Run workflow → enter a task id. |
