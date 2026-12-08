import {defineConfig} from 'vite';
import {liveMiddleware} from './scripts/live-service.mjs';
export default defineConfig({plugins:[{name:'canvas-analysis',configureServer(server){server.middlewares.use(liveMiddleware)},configurePreviewServer(server){server.middlewares.use(liveMiddleware)}}],server:{host:'127.0.0.1',port:5207,strictPort:true},preview:{host:'127.0.0.1',port:5207,strictPort:true},build:{chunkSizeWarningLimit:1500}});
