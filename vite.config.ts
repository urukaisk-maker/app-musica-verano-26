import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Hosts permitidos además de localhost: la vista previa de la sandbox usa *.e2b.app.
const allowedHosts = ['localhost', '.e2b.app'];

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts,
  },
});
