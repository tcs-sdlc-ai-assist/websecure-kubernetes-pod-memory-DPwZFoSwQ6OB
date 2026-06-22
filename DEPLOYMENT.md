# Deployment Guide

This document provides detailed instructions for deploying the **WebSecure K8s Memory Dashboard** to production environments. The application is a single-page application (SPA) built with Vite and React, producing static assets that can be served by any static hosting provider.

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [Build Process](#build-process)
- [Vercel Deployment](#vercel-deployment)
  - [Automatic Deployment via Git Integration](#automatic-deployment-via-git-integration)
  - [Manual Deployment via Vercel CLI](#manual-deployment-via-vercel-cli)
  - [SPA Rewrite Configuration](#spa-rewrite-configuration)
  - [Environment Variables on Vercel](#environment-variables-on-vercel)
- [Environment Variables](#environment-variables)
- [CI/CD with GitHub Integration](#cicd-with-github-integration)
  - [GitHub Actions Workflow](#github-actions-workflow)
- [Static Hosting Requirements](#static-hosting-requirements)
- [Alternative Hosting Providers](#alternative-hosting-providers)
  - [Netlify](#netlify)
  - [AWS S3 + CloudFront](#aws-s3--cloudfront)
  - [Nginx](#nginx)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

Before deploying, ensure you have the following:

- [Node.js](https://nodejs.org/) >= 18.x
- npm >= 9.x (or yarn / pnpm)
- A [Vercel](https://vercel.com/) account (for Vercel deployment)
- Git repository hosted on GitHub, GitLab, or Bitbucket (for automatic deployments)

---

## Build Process

The application uses Vite as its build tool. To create a production build:

```bash
# Install dependencies
npm install

# Run the production build
npm run build
```

This produces a `dist/` directory containing the optimized static assets:

```
dist/
├── index.html
├── assets/
│   ├── index-[hash].js
│   ├── index-[hash].css
│   └── ...
└── vite.svg
```

### Build Command

| Command | Description |
|---|---|
| `npm run build` | Runs `vite build`, producing optimized output in `dist/` |
| `npm run preview` | Serves the production build locally for verification |

### Verifying the Build Locally

Before deploying, verify the production build works correctly:

```bash
npm run build
npm run preview
```

The preview server will start at `http://localhost:4173` by default. Navigate to the application and verify:

1. The login page renders at `/login`
2. Authentication works with demo credentials (`admin` / `admin`)
3. All dashboard pages load correctly
4. Client-side routing works (navigating between pages does not produce 404 errors)

---

## Vercel Deployment

### Automatic Deployment via Git Integration

The recommended deployment method is connecting your Git repository to Vercel for automatic deployments on every push.

1. **Push the repository** to GitHub, GitLab, or Bitbucket.

2. **Import the project** in the [Vercel Dashboard](https://vercel.com/new):
   - Click **"Add New…"** → **"Project"**
   - Select your Git provider and authorize access
   - Choose the repository containing the dashboard

3. **Configure the project settings**:
   - **Framework Preset**: Vite (Vercel auto-detects this)
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
   - **Node.js Version**: 18.x or later

4. **Set environment variables** (see [Environment Variables on Vercel](#environment-variables-on-vercel) below).

5. **Deploy**: Click **"Deploy"** and Vercel will build and deploy the application.

Once connected, Vercel will automatically:

- Deploy the `main` (or `master`) branch to production on every push
- Create preview deployments for every pull request
- Provide unique URLs for each deployment

### Manual Deployment via Vercel CLI

For manual deployments without Git integration:

```bash
# Install the Vercel CLI globally
npm install -g vercel

# Login to your Vercel account
vercel login

# Deploy to preview (staging)
vercel

# Deploy to production
vercel --prod
```

The CLI will prompt you for project settings on the first deployment:

- **Set up and deploy?** Yes
- **Which scope?** Select your Vercel account or team
- **Link to existing project?** No (for first deployment)
- **Project name?** `websecure-k8s-memory-dashboard` (or your preferred name)
- **In which directory is your code located?** `./` (project root)
- **Want to modify these settings?** No (Vercel auto-detects Vite)

### SPA Rewrite Configuration

The project includes a `vercel.json` file that configures SPA routing rewrites. This ensures that all client-side routes (e.g., `/dashboard`, `/dashboard/alerts`, `/login`) are served by `index.html` instead of returning 404 errors.

**`vercel.json`:**

```json
{
  "rewrites": [
    {
      "source": "/((?!assets/).*)",
      "destination": "/index.html"
    }
  ]
}
```

**How it works:**

- Any request that does **not** match the `assets/` directory is rewritten to `/index.html`
- Static assets (JavaScript, CSS, images) in the `assets/` directory are served directly
- React Router handles all client-side routing once `index.html` loads

> **Important**: Do not remove or modify `vercel.json` unless you understand the impact on client-side routing. Without these rewrites, navigating directly to `/dashboard/alerts` (or refreshing the page on any route other than `/`) will result in a 404 error.

### Environment Variables on Vercel

Set environment variables in the Vercel Dashboard:

1. Navigate to your project in the [Vercel Dashboard](https://vercel.com/dashboard)
2. Go to **Settings** → **Environment Variables**
3. Add each variable with the appropriate scope:

| Variable | Value | Scope |
|---|---|---|
| `VITE_APP_TITLE` | `WebSecure K8s Memory Dashboard` | Production, Preview, Development |
| `VITE_REFRESH_INTERVAL_MS` | `60000` | Production, Preview, Development |
| `VITE_MOCK_POD_COUNT` | `12` | Production, Preview, Development |
| `VITE_RETENTION_DAYS` | `30` | Production, Preview, Development |

> **Note**: All Vite environment variables must be prefixed with `VITE_` to be exposed to the client-side bundle. Variables without this prefix are not included in the build output.

You can also set environment variables via the Vercel CLI:

```bash
# Add a variable for all environments
vercel env add VITE_APP_TITLE

# Add a variable for production only
vercel env add VITE_REFRESH_INTERVAL_MS production
```

---

## Environment Variables

The application supports the following environment variables, configured via a `.env` file locally or through your hosting provider's environment variable settings.

| Variable | Default | Description |
|---|---|---|
| `VITE_APP_TITLE` | `WebSecure K8s Memory Dashboard` | Application title displayed in the header |
| `VITE_REFRESH_INTERVAL_MS` | `60000` | Auto-refresh interval for metrics polling (milliseconds) |
| `VITE_MOCK_POD_COUNT` | `12` | Number of simulated Kubernetes pods to generate |
| `VITE_RETENTION_DAYS` | `30` | Data retention window in days for alerts and events |

### Local Development

Copy the example environment file and adjust values as needed:

```bash
cp .env.example .env
```

Edit `.env` with your preferred values:

```env
VITE_APP_TITLE=WebSecure K8s Memory Dashboard
VITE_REFRESH_INTERVAL_MS=60000
VITE_MOCK_POD_COUNT=12
VITE_RETENTION_DAYS=30
```

> **Note**: The `.env` file is listed in `.gitignore` and should never be committed to version control. Use `.env.example` as a template for team members.

### How Environment Variables Are Accessed

Environment variables are accessed in the application source code via `import.meta.env`:

```js
const refreshInterval = Number(import.meta.env.VITE_REFRESH_INTERVAL_MS ?? 60000);
const retentionDays = Number(import.meta.env.VITE_RETENTION_DAYS ?? 30);
```

These values are statically replaced at build time by Vite. Changing environment variables requires a new build to take effect.

---

## CI/CD with GitHub Integration

### GitHub Actions Workflow

Below is a recommended GitHub Actions workflow for automated testing and deployment:

```yaml
# .github/workflows/deploy.yml
name: Build, Test & Deploy

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  build-and-test:
    runs-on: ubuntu-latest

    strategy:
      matrix:
        node-version: [18, 20]

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js ${{ matrix.node-version }}
        uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node-version }}
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm run test

      - name: Build production bundle
        run: npm run build
        env:
          VITE_APP_TITLE: WebSecure K8s Memory Dashboard
          VITE_REFRESH_INTERVAL_MS: '60000'
          VITE_MOCK_POD_COUNT: '12'
          VITE_RETENTION_DAYS: '30'

      - name: Upload build artifacts
        if: matrix.node-version == 20 && github.ref == 'refs/heads/main'
        uses: actions/upload-artifact@v4
        with:
          name: dist
          path: dist/
          retention-days: 7
```

### CI/CD Notes

- **Vercel Git Integration** handles deployment automatically when connected. You do not need a separate deployment step in GitHub Actions if using Vercel's built-in Git integration.
- **Pull Request Previews**: Vercel automatically creates preview deployments for every pull request, providing a unique URL for review.
- **Branch Deployments**: Configure branch-specific deployments in Vercel's project settings under **Git** → **Production Branch**.
- **Build Caching**: Vercel caches `node_modules` and build artifacts between deployments for faster builds.
- **Rollbacks**: Vercel supports instant rollbacks to any previous deployment from the dashboard.

### Recommended CI Pipeline Steps

1. **Install** — `npm ci` (uses `package-lock.json` for deterministic installs)
2. **Lint** — Add a lint step if ESLint is configured
3. **Test** — `npm run test` (runs Vitest test suite)
4. **Build** — `npm run build` (produces `dist/` output)
5. **Deploy** — Handled automatically by Vercel Git integration, or manually via `vercel --prod`

---

## Static Hosting Requirements

The WebSecure K8s Memory Dashboard is a client-side SPA with no server-side rendering or API backend. It can be deployed to any static hosting provider that meets the following requirements:

### Minimum Requirements

| Requirement | Details |
|---|---|
| **Static file serving** | Must serve HTML, CSS, JavaScript, and image files from the `dist/` directory |
| **SPA routing / URL rewrites** | All non-asset routes must be rewritten to `index.html` for client-side routing to work |
| **HTTPS** | Recommended for production deployments |
| **Gzip / Brotli compression** | Recommended for optimal performance |
| **Cache headers** | Hashed assets in `dist/assets/` should be served with long-lived cache headers (`Cache-Control: public, max-age=31536000, immutable`). `index.html` should use `Cache-Control: no-cache` to ensure users always get the latest version. |

### SPA Routing Requirement

**This is the most critical requirement.** Because the application uses React Router with client-side routing, the hosting provider must be configured to serve `index.html` for all routes that do not match a static file. Without this configuration:

- Navigating directly to `/dashboard/alerts` will return a 404 error
- Refreshing the page on any route other than `/` will return a 404 error
- Only the root URL (`/`) will work correctly

Every hosting provider has a different mechanism for configuring this. See the [Alternative Hosting Providers](#alternative-hosting-providers) section for provider-specific instructions.

### Build Output

| Property | Value |
|---|---|
| **Build command** | `npm run build` |
| **Output directory** | `dist` |
| **Entry point** | `dist/index.html` |
| **Static assets** | `dist/assets/` (JavaScript, CSS with content hashes) |

---

## Alternative Hosting Providers

### Netlify

Create a `netlify.toml` file in the project root:

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

Or create a `_redirects` file in the `public/` directory:

```
/*    /index.html   200
```

Set environment variables in the Netlify Dashboard under **Site settings** → **Environment variables**.

### AWS S3 + CloudFront

1. **Build** the application: `npm run build`

2. **Upload** the `dist/` directory contents to an S3 bucket configured for static website hosting.

3. **Configure S3 error document**: Set the error document to `index.html` in the S3 bucket's static website hosting settings.

4. **Configure CloudFront**: Create a CloudFront distribution pointing to the S3 bucket. Set up a custom error response:
   - HTTP Error Code: `403` and `404`
   - Response Page Path: `/index.html`
   - HTTP Response Code: `200`

5. **Set environment variables** before building — they are baked into the bundle at build time.

### Nginx

Configure Nginx to serve the `dist/` directory with a fallback to `index.html`:

```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /path/to/dist;
    index index.html;

    # Serve static assets with long cache
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # SPA fallback — serve index.html for all non-file routes
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml;
    gzip_min_length 256;
}
```

---

## Troubleshooting

### 404 Errors on Page Refresh

**Symptom**: Navigating directly to `/dashboard/alerts` or refreshing the page on any route other than `/` returns a 404 error.

**Cause**: The hosting provider is not configured to rewrite non-asset routes to `index.html`.

**Solution**: Ensure your hosting provider has SPA rewrite rules configured. For Vercel, verify that `vercel.json` exists in the project root with the correct rewrite configuration. For other providers, see the [Alternative Hosting Providers](#alternative-hosting-providers) section.

### Environment Variables Not Taking Effect

**Symptom**: Changing environment variables does not change the application behavior.

**Cause**: Vite environment variables are statically replaced at build time. Changes require a new build.

**Solution**: After changing environment variables, run `npm run build` again and redeploy. On Vercel, changing environment variables in the dashboard triggers an automatic redeployment.

### Blank Page After Deployment

**Symptom**: The deployed application shows a blank white page.

**Cause**: Typically caused by incorrect asset paths or a missing `base` configuration in Vite.

**Solution**:
1. Open the browser developer console and check for JavaScript errors
2. Verify that the `dist/` directory was uploaded correctly
3. Ensure the build completed without errors (`npm run build`)
4. If deploying to a subdirectory, add `base: '/subdirectory/'` to `vite.config.js`

### Build Failures

**Symptom**: `npm run build` fails with errors.

**Solution**:
1. Ensure Node.js >= 18.x is installed: `node --version`
2. Delete `node_modules` and reinstall: `rm -rf node_modules && npm install`
3. Check for TypeScript or linting errors in the build output
4. Ensure all environment variables are set correctly

### Tests Failing in CI

**Symptom**: Tests pass locally but fail in CI.

**Solution**:
1. Ensure the CI environment uses the same Node.js version as local development
2. Use `npm ci` instead of `npm install` in CI for deterministic installs
3. Ensure `localStorage` mock is available (provided by `src/test/setup.js`)
4. Check that `ResizeObserver` is mocked for chart component tests