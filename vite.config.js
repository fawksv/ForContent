import {validateSpawnPoints} from './src/survival/config.js';
import {validateHouseLogic} from './src/scenes/house-logic.js';
import {defineConfig} from 'vite';
import fs from 'node:fs/promises';
export default defineConfig({plugins:[{name:'house-level-edits',configureServer(server){server.middlewares.use('/__dev/house-edits',async(req,res,next)=>{if(req.method!=='POST')return next();try{let body='';for await(const chunk of req){body+=chunk;if(body.length>2_000_000)throw Error('配置过大');}const value=JSON.parse(body);if(value.version!==1||!value.components||typeof value.components!=='object')throw Error('无效配置');if(value.spawnPoints)validateSpawnPoints(value.spawnPoints);if(value.logic)validateHouseLogic(value.logic);await fs.writeFile(new URL('./public/assets/house-overrides.json',import.meta.url),JSON.stringify(value,null,2));res.end('saved');}catch(e){res.statusCode=400;res.end(e.message);}});}}],build:{rollupOptions:{output:{manualChunks:{three:['three']}}}}});
