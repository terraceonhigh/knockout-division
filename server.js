import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
createServer(async(req,res)=>{
 const file=req.url.split('?')[0].slice(1)||'index.html'
 try{
 if(!/^(vendor\/)?[\w.-]+\.(html|css|js)$/.test(file))throw Error()
 const data=await readFile(new URL(file,import.meta.url))
 res.setHeader('Content-Type',file.endsWith('js')?'text/javascript':file.endsWith('css')?'text/css':'text/html')
 res.end(data)
 }catch{res.writeHead(404).end()}
}).listen(4190,'127.0.0.1',()=>console.log('http://127.0.0.1:4190'))
