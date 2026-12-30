import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig({
  base: './',
  plugins: [react(), basicSsl()],
  server: { host: '0.0.0.0', port: 5173 },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          supabase: ['@supabase/supabase-js'],
          biomes: [
            './src/game/earthBiomes.ts',
            './src/game/biomes/earthShared.ts',
            './src/game/biomes/forestBiome.ts',
            './src/game/biomes/desertBiome.ts',
            './src/game/biomes/mountainBiome.ts',
            './src/game/biomes/cityBiome.ts',
            './src/game/exoticBiomes.ts',
            './src/game/marsBiome.ts',
            './src/game/worldProps.ts',
            './src/game/biomeTextures.ts',
          ],
          audio: ['./src/game/audio.ts'],
        },
      },
    },
  },
});
