import {build} from 'esbuild'
import fs from 'node:fs'
fs.rmSync('dist',{recursive:true,force:true})
fs.cpSync('public','dist',{recursive:true})
await build({entryPoints:['main.ts'],loader:{'.html':'text'},bundle:true,minify:true,target:'es2016',outfile:'dist/app.js',tsconfigRaw:{compilerOptions:{experimentalDecorators:true}},define:{ngDevMode:'false'}})
fs.writeFileSync('dist/sw.js',"const prefix='kotoba-'+self.registration.scope, key=prefix+'"+Date.now()+"',files="+JSON.stringify(['./',...fs.readdirSync('dist').filter(s=>s!=='ja').map(s=>'./'+s)])+';\n'+fs.readFileSync('worker.js'))
