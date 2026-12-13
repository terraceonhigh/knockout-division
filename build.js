import {readFileSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
function inline(file){
 const code=readFileSync(file,'utf8').replace(/from\s*["'](\.\/[^"']+\.js)["']/g,(_,p)=>'from "data:text/javascript;base64,'+Buffer.from(inline(join(dirname(file),p))).toString('base64')+'"')
 return code
}
writeFileSync('Knockout.html',readFileSync('index.html','utf8').replace(/<script>[\s\S]*?<\/script>/,()=>'<script type="module">\n/*'+readFileSync('vendor/LICENSE')+'*/\n'+inline('main.js')+'</script>'))
