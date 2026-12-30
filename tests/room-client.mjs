import assert from "node:assert/strict";
import {request} from "node:http";
import {runInNewContext} from "node:vm";

export function visit(room,path,{cookie="",form,origin=room.origin,headers={}}={}){
  return new Promise((resolve,reject)=>{
    const data=form?new URLSearchParams(form).toString():null;
    const req=request(new URL(path,room.origin),{
      method:form?"POST":"GET",headers:{cookie,...(form?{origin,"content-type":"application/x-www-form-urlencoded"}:{}),...headers}
    },res=>{
      res.setEncoding("utf8");
      let html="";
      res.on("data",chunk=>html+=chunk);
      res.on("end",()=>{
        const payload=html.match(/id="snapshot" type="application\/json">([^<]+)</);
        resolve({html,headers:res.headers,status:res.statusCode,data:payload?JSON.parse(payload[1]):null});
      });
    });
    req.on("error",reject);
    req.end(data);
  });
}

export async function login(room,role,code){
  const response=await visit(room,"/"+role,{form:{code}});
  assert.equal(response.status,303);
  assert.equal(response.headers.location,"/"+role);
  const [set]=response.headers["set-cookie"];
  assert.match(set,/HttpOnly; SameSite=Strict/);
  return set.split(";")[0];
}

export function render({html,data},{reload=()=>{},reduce=true}={}){
  const elements=Object.fromEntries([...html.matchAll(/\bid="(\w+)"/g)].map(m=>[m[1],{add(){}}]));
  elements.snapshot.textContent=JSON.stringify(data);
  const script=[...html.matchAll(/<script nonce="[^"]+">([\s\S]*?)<\/script>/g)].at(-1)[1];
  runInNewContext(script,{
    document:{getElementById:id=>elements[id],currentScript:{nonce:"test"}},
    location:{reload},window:{matchMedia:()=>({matches:reduce})},
    setInterval(){},clearInterval(){},Option:class {}
  });
  return elements;
}
