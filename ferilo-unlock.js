// Dedicated, short-lived worker. Only the authenticated backup document leaves this worker.
'use strict';
importScripts('ferilo-pgp-6.3.3.js','ferilo-zip-2.29.js');
self.onmessage=async({data:{file,pass,bytes}})=>{
 try{
  let armor;
  if(/\.zip$/i.test(file.name)){
   zip.configure({useWebWorkers:false});
   const reader=new zip.ZipReader(new zip.BlobReader(file));
   try{
    const list=(await reader.getEntries()).filter(x=>!x.directory);
    if(list.length!==1||!list[0].filename.endsWith('.asc')||list[0].uncompressedSize>64000)throw Error();
    armor=await list[0].getData(new zip.TextWriter(),{password:pass,checkSignature:true});
   }finally{await reader.close();}
  }else armor=await file.text();
  const key=await openpgp.readPrivateKey({armoredKey:armor});
  const message=await openpgp.readMessage({binaryMessage:bytes});
  const {data}=await openpgp.decrypt({message,decryptionKeys:key,format:'binary'});
  const doc=JSON.parse(new TextDecoder().decode(data));
  if(doc.format!=='ferilo-1'||Object.keys(doc.tables).length!==doc.tableCount||
    Object.values(doc.tables).reduce((n,t)=>n+(Array.isArray(t)?t.length:NaN),0)!==doc.rowCount)throw Error();
  self.postMessage(data,[data.buffer]);
 }catch{self.postMessage(null);}
};
