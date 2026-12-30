// Make each HTML release pin its module graph and stylesheet to the expected bytes.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const docs = new URL('../docs/',import.meta.url);
const html = new URL('index.html',docs);
function revision(file) {
  const bytes=readFileSync(new URL(file,docs));
  const tag=createHash('sha256').update(bytes).digest('hex').slice(0,12);
  return file+'?v='+tag;
}

export function versioned(page){
  const files=readdirSync(new URL('js/',docs)).filter(f=>f.endsWith('.js')).sort();
  const imports=Object.fromEntries(files.map(f=>['./js/'+f,revision('./js/'+f)]));
  const map='<script type="importmap">'+JSON.stringify({imports},null,2)+'</script>';
  return page.replace(/href="style\.css(?:\?v=[a-f0-9]+)?"/,'href="'+revision('style.css')+'"')
    .replace(/(?:<script type="importmap">[\s\S]*?<\/script>\s+)?<script type="module" src="js\/app\.js(?:\?v=[a-f0-9]+)?"><\/script>/,
      map+'\n  <script type="module" src="'+revision('js/app.js')+'"></script>');
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  writeFileSync(html,versioned(readFileSync(html,'utf8')));
}
