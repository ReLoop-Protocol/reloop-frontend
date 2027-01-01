import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "stellar-xdr", test: /node_modules[\\/]@stellar[\\/]stellar-sdk[\\/]lib[\\/]esm[\\/]xdr[\\/]/ },
            { name: "stellar-base", test: /node_modules[\\/]@stellar[\\/]stellar-sdk[\\/]lib[\\/]esm[\\/]base[\\/]/ },
            { name: "stellar-rpc", test: /node_modules[\\/]@stellar[\\/]stellar-sdk[\\/]lib[\\/]esm[\\/]rpc[\\/]/ },
            { name: "stellar-contract", test: /node_modules[\\/]@stellar[\\/]stellar-sdk[\\/]lib[\\/]esm[\\/]contract[\\/]/ },
          ],
        },
      },
    },
  },
})
