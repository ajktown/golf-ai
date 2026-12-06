# golf-ai

Run `make` or `make help` to list the available commands.

## Run locally

With Node.js 22.13+ and Make installed, run this from the project root.

```sh
make run
```

Open [http://localhost:3000](http://localhost:3000) and select a club to open its shot rating page. Choose a score from 5 (Ideal) to 1 (Really bad). Press Ctrl+C to stop the server.

To check TypeScript and build the Next.js app for production, run `make build`. Both targets install dependencies when needed.

## Deploy to Cloudflare

GitHub Actions builds the site and publishes the static Next.js export in `out/` as the `golf-ai` Cloudflare Worker on each push to `main`. Pull requests targeting `main` build the site and run a Wrangler deployment dry run.

For the first deployment, set up your account's `workers.dev` subdomain in **Workers & Pages**.

Open [Account API tokens](https://dash.cloudflare.com/?to=/:account/api-tokens) for that account and select **Create Token**. Under **Permission policies**, open **Custom**, choose **Edit Cloudflare Workers**, and scope the token to the same account.

In the repository's **Settings → Secrets and variables → Actions**, add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as repository secrets. [Actions secrets](https://github.com/ajktown/golf-ai/settings/secrets/actions)

To redeploy the current version, select **Actions → Cloudflare Workers → Run workflow** on `main`. The successful run's summary shows the public URL.
