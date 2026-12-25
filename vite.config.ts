import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, fileURLToPath(new URL("./", import.meta.url)), [
		"ORIGIN",
		"PORT",
	]);
	const port = Number(
		new URL(env.ORIGIN || "http://localhost:5174").port || 5174,
	);
	return {
		plugins: [react(), tailwind()],
		server: {
			port,
			strictPort: true,
			proxy: { "/api": "http://127.0.0.1:" + Number(env.PORT || 3000) },
		},
	};
});
