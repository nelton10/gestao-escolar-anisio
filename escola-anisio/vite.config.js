import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // A propriedade 'base' é OBRIGATÓRIA para o GitHub Pages.
  // TEM de ser exatamente o nome do teu repositório no GitHub, rodeado de barras.
  base: '/escola-anisio/', 
})