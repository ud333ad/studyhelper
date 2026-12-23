import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  envDir: '..', // читаем общий .env из корня проекта (в браузер попадают только переменные с VITE_)
  server: { port: 5173, proxy: { '/api': 'http://localhost:3001' } }
});
