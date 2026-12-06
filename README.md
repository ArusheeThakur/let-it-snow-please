# Let it snow, please.

A Christmas village sewn from scraps, waiting for a white Christmas. Stage 1 is an interactive 3D tableau. Drag the globe or focus it and use the arrow keys to look around.

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Run `npm run build` for a production build and `npm run preview` to inspect it locally. The project ships its own fonts and generates the scene geometry and fabric textures in the browser.

## GitHub Pages

Set the repository’s Pages source to **GitHub Actions**. The Pages workflow builds and deploys pushes to `main` using the `/let-it-snow-please/` project path.
