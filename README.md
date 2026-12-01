# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react) uses Oxc
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-swc) uses SWC

## React Compiler

The React Compiler is not enabled in this project. To add it, see [React Compiler installation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. See the [TypeScript template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for more information.

---
# Culture Carnivals – project notes
- `index.html` – page shell (header, footer, splash, cookie banner)
- `src/app.js` – site logic: pages, events, forms, admin dashboard, analytics hooks
- `src/index.css` – all styles
- Settings are at the top of `src/app.js`: `EMAIL`, `WA`, `IG`, `GA_ID`, `PIXEL_ID`, `LOGO_SRC`.
- Logo: put your master logo in `public/` (e.g. `public/logo.png`) and set `LOGO_SRC="/logo.png"`.
- Run: `npm install` then `npm run dev`; production build: `npm run build`.
- Admin (`/#admin`) and form submissions are stored in the browser only (demo). A real backend is needed for shared admin, emails and payments.
