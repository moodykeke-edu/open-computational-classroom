import {build} from "esbuild";
import {readFile, readdir, writeFile} from "node:fs/promises";
import {basename, dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));
const read=path=>readFile(join(root,path),"utf8");
const {packages}=JSON.parse(await read("package-lock.json"));
const notices=new Map();
for(const [path,pkg] of Object.entries(packages)){
  if(!path || pkg.dev)continue;
  const name=path.split("node_modules/").at(-1);
  const files=(await readdir(join(root,path))).filter(f=>/^(?:licen[sc]e|notice|copying)(?:[-.].*)?$/i.test(f));
  if(!files.length)throw new Error("Missing license for "+name);
  const texts=await Promise.all(files.sort().map(file=>read(join(path,file))));
  notices.set(path,name+" "+pkg.version+" · "+pkg.license+"\n\n"+texts.map(s=>s.trim()).join("\n\n"));
}

// KaTeX's npm package ships the OFL notice in each font's name table.
// vendor/OFL.txt is the text from https://openfontlicense.org/documents/OFL.txt.
const fontDir="node_modules/katex/dist/fonts";
const files=(await readdir(join(root,fontDir))).filter(f=>f.endsWith(".woff2")).sort();
const families=[...new Set(files.map(f=>basename(f).split("-")[0]))];
const fontLicense=[
  "KaTeX fonts · SIL OFL 1.1",
  "Copyright (c) 2009-2010, Design Science, Inc. (<www.mathjax.org>)",
  "Copyright (c) 2014-2018 Khan Academy (<www.khanacademy.org>)",
  "Reserved Font Names: "+families.join(", ")+".",
  "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
  "",(await read("vendor/OFL.txt")).trim()
].join("\n");
const fonts=new Map();
for(const f of files){
  const bytes=await readFile(join(root,fontDir,f));
  if(bytes.toString("ascii",0,4)!=="wOF2")throw new Error("Expected WOFF2: "+f);
  fonts.set(f,bytes.toString("base64"));
}
const seen=new Set();
const css=(await read("node_modules/katex/dist/katex.min.css")).replace(
  /src:url\(fonts\/([\w-]+\.woff2)\)[^;}]+/g,(_,file)=>{
    if(!fonts.has(file))throw new Error("Missing KaTeX font: "+file);
    seen.add(file);
    return 'src:url("data:font/woff2;base64,'+fonts.get(file)+'") format("woff2")';
  });
if(!fonts.size || seen.size!==fonts.size || /@import|url\((?!"data:font\/woff2;base64,)/i.test(css))
  throw new Error("KaTeX CSS does not embed every font locally");
const styles="/*! "+notices.get("node_modules/katex")+"\n\n"+fontLicense+" */\n"+css+
  "\n.katex-display{overflow-x:auto;overflow-y:hidden;padding:.15em 0}"+
  ".occ-tex-error{color:#ad3723;white-space:pre-wrap;overflow-wrap:anywhere}";
if(/<\/style/i.test(styles))throw new Error("Unsafe embedded style");

const result=await build({
  absWorkingDir:root,entryPoints:["editor-engine.mjs"],outfile:"vendor/editor.js",
  bundle:true,format:"iife",globalName:"OCCEditor",platform:"browser",target:"es2021",
  minify:true,metafile:true,write:false,legalComments:"inline",charset:"utf8",
  banner:{js:"/*! OCC offline editor · third-party licenses in vendor/NOTICE.txt */"},
  plugins:[{
    name:"offline-katex",
    setup(builder){
      builder.onLoad({filter:/[\\/]katex\.min\.css$/},()=>({contents:styles,loader:"text"}));
    }
  }]
});
if(result.outputFiles.length!==1)throw new Error("Expected a single editor script");
const script=result.outputFiles[0].text;
if(/<\/script/i.test(script))throw new Error("Unsafe embedded script");
const bundled=new Set();
for(const [file,{bytesInOutput}] of Object.entries(result.metafile.outputs["vendor/editor.js"].inputs)){
  if(!file.startsWith("node_modules/") || !bytesInOutput)continue;
  let dir=dirname(file).replaceAll("\\","/");
  while(dir.includes("/") && !notices.has(dir))dir=dir.slice(0,dir.lastIndexOf("/"));
  if(!notices.has(dir))throw new Error("Unlicensed editor dependency: "+file);
  bundled.add(dir);
}
const notice=[
  "OCC offline Markdown editor",
  "Third-party code in editor.js and the embedded KaTeX fonts.",
  ...Array.from(bundled).sort().map(path=>notices.get(path)),
  fontLicense
].join("\n\n");
await writeFile(join(root,"vendor/editor.js"),script);
await writeFile(join(root,"vendor/NOTICE.txt"),notice+"\n");
console.log("OCCEditor · "+Buffer.byteLength(script)+" bytes · "+bundled.size+
  " packages · "+files.length+" local WOFF2 files");
