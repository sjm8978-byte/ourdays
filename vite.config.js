import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {VitePWA} from 'vite-plugin-pwa';
export default defineConfig({plugins:[react(),VitePWA({registerType:'autoUpdate',includeAssets:['icon.svg'],manifest:{name:'우리의 하루 - 부부 캘린더',short_name:'우리의 하루',description:'함께 쓰는 캘린더와 할 일',theme_color:'#f6f0e5',background_color:'#f6f0e5',display:'standalone',start_url:'./',scope:'./',icons:[{src:'icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}]}})]});
