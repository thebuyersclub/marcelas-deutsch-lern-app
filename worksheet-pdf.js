/* Dependency-free A4 image-PDF: browser Canvas provides full Czech/German Unicode glyphs. */
(function(root){'use strict';
 const W=595.28,H=841.89,M=38,S=2.4,encoder=new TextEncoder();
 const ascii=s=>encoder.encode(s);
 function buildPDF(images){
  const chunks=[],offsets=[0];let cursor=0;
  const push=b=>{if(typeof b==='string')b=ascii(b);chunks.push(b);cursor+=b.length;};
  const object=(n,body,bytes)=>{offsets[n]=cursor;push(n+' 0 obj\n'+body);if(bytes){push('\nstream\n');push(bytes);push('\nendstream');}push('\nendobj\n');};
  push('%PDF-1.4\n% Foxly\n');object(1,'<< /Type /Catalog /Pages 2 0 R >>');
  object(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>`${3+3*i} 0 R`).join(' ')+'] >>');
  images.forEach((im,i)=>{const page=3+i*3,img=page+1,stream=page+2;
   object(page,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im ${img} 0 R >> >> /Contents ${stream} 0 R >>`);
   object(img,`<< /Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>`,im.bytes);
   const content=ascii(`q\n${W} 0 0 ${H} 0 0 cm\n/Im Do\nQ`);object(stream,`<< /Length ${content.length} >>`,content);
  });
  const xref=cursor;push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const result=new Uint8Array(cursor);let p=0;for(const b of chunks){result.set(b,p);p+=b.length;}return result;
 }
 function wrap(ctx,value,width){const lines=[];for(const para of String(value).split('\n')){let line='';for(const word of para.split(/\s+/)){const trial=line?line+' '+word:word;if(ctx.measureText(trial).width<=width){line=trial;continue;}if(line)lines.push(line);line='';let rest=word;while(ctx.measureText(rest).width>width){let n=1;while(n<rest.length&&ctx.measureText(rest.slice(0,n+1)).width<=width)n++;lines.push(rest.slice(0,n));rest=rest.slice(n);}line=rest;}lines.push(line);}return lines;}
 const choiceLabel=i=>i<26?String.fromCharCode(65+i)+')':String(i+1)+')';
 // Keep short options together on one line; leave long choices intact across
 // wrapped lines. The same neutral typography is used for every option.
 function choiceLines(ctx,choices,width){
  const lines=[];let line='Auswahl / Výběr:';
  for(const [i,value] of choices.entries()){
   const option=choiceLabel(i)+' '+value,trial=line+(i?'   |   ':' ')+option;
   if(ctx.measureText(trial).width<=width){line=trial;continue;}
   if(line)lines.push(line);
   const broken=wrap(ctx,option,width);lines.push(...broken.slice(0,-1));line=broken.at(-1);
  }
  if(line)lines.push(line);return lines;
 }
 const makeCanvas=()=>{const c=document.createElement('canvas');c.width=Math.round(W*S);c.height=Math.round(H*S);return c;};
 function image(canvas,quality){const url=canvas.toDataURL('image/jpeg',quality),data=atob(url.split(',')[1]);return{width:canvas.width,height:canvas.height,bytes:Uint8Array.from(data,x=>x.charCodeAt(0))};}
 function render({chapter,tasks,code,solutions=false,canvasFactory=makeCanvas,quality=.74}){
  if(!tasks.length||tasks.length>50)throw Error('Ungültige Anzahl Aufgaben.');
  const pages=[],legacy=String(code).startsWith('FW1-');let canvas,ctx,y,page=0;
  const font=(size,bold=false)=>{ctx.font=(bold?'bold ':'')+size+'px Arial, sans-serif';};
  const rule=(x1,y1,x2,y2)=>{ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
  const write=(value,x,top,size=11,bold=false,max=W-2*M)=>{font(size,bold);const lines=wrap(ctx,value,max);lines.forEach((l,i)=>ctx.fillText(l,x,top+i*(size+3)));return lines.length*(size+3);};
  function finish(){if(!canvas)return;rule(M,H-38,W-M,H-38);write('FOXLY · Deutsch lernen | Seite '+page,M,H-23,9);pages.push(image(canvas,quality));canvas=null;}
  function start(){if(canvas)finish();page++;canvas=canvasFactory();ctx=canvas.getContext('2d');ctx.scale(canvas.width/W,canvas.height/H);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.fillStyle='#000';ctx.strokeStyle='#000';ctx.textBaseline='alphabetic';
   write('FOXLY',M,49,22,true);write(solutions?'Lösungsblatt / Řešení':'Übungsblatt / Pracovní list',M,73,17,true);let yy=94;yy+=write(chapter,M,yy,11,true);yy+=write('Arbeitsblattcode: '+code+' · '+tasks.length+' Aufgaben',M,yy+3,12,true);yy+=write(solutions?(legacy?'Markiere falsche Nummern. Hänge ihre F2-Codes mit + an den Arbeitsblattcode.':'Markiere die falschen Aufgaben. Gib Arbeitsblattcode und Fehlercodes ein, z. B. '+code+':A03,A08 (Beispiel).'):'Bearbeite die Aufgaben. Prüfe danach mit dem separaten Lösungsblatt.',M,yy+4,10);y=yy+12;rule(M,y,W-M,y);y+=17;
  }
  start();
  tasks.forEach((task,i)=>{
   const taskCode='A'+String(i+1).padStart(2,'0');const lead=(solutions?'[  ] ':'')+(i+1)+'. '+task.topic+(legacy?'':' · '+taskCode);
   const choices=Array.isArray(task.choices)&&task.choices.length>1?task.choices:[];
   const answerIndex=choices.indexOf(task.answer);
   const text=solutions?(answerIndex>=0?choiceLabel(answerIndex)+' '+task.answer:task.answer):task.kind==='fill'&&!choices.length?task.prompt+'\nFreie Antwort / Volná odpověď.':task.prompt;
   font(10,true);let heading=wrap(ctx,lead,W-2*M).length*13;font(11);let body=wrap(ctx,text,W-2*M-12).length*14;
   font(10);const bank=!solutions&&choices.length?choiceLines(ctx,choices,W-2*M-12):[];
   const bankHeight=bank.length?bank.length*13+4:0;
   const lines=solutions?0:task.kind==='sentorder'||task.kind==='sentences'||task.kind==='qa'?2:1;
   const height=heading+body+bankHeight+lines*21+(solutions&&legacy?17:0)+10;
   if(height>H-180)throw Error('Eine Aufgabe ist zu lang für ein A4-Blatt. Bitte wähle andere Inhalte.');
   if(y+height>H-55)start();
   if(y+height>H-55)throw Error('Eine Aufgabe ist zu lang für ein A4-Blatt. Bitte wähle andere Inhalte.');
   y+=write(lead,M,y,10,true);y+=write(text,M+12,y+1,11,false,W-2*M-12);
   if(bank.length){font(10);y+=4;for(const line of bank){ctx.fillText(line,M+12,y);y+=13;}}
   if(solutions){if(legacy)y+=write('Lerncode: '+task.code,M+12,y+4,9);}
   else for(let j=0;j<lines;j++){rule(M+12,y+11,W-M,y+11);y+=21;}
   y+=10;
  });
  if(solutions){const note=legacy?'Arbeitsblatt fertig? Öffne Meine Fehler üben → dieses Kapitel. Gib den FW1-Code ein, hänge bei Fehlern ihre F2-Codes mit + an und drücke Fertig. Es zählt eine Minute je Aufgabe; gleiche Codes werden nicht erneut angerechnet.':'Arbeitsblatt fertig? Öffne Meine Fehler üben → dieses Kapitel. Gib '+code+' und die dreistelligen Codes falscher Aufgaben ein (z. B. '+code+':A03,A08). Die Hilfe (?) in Foxly erklärt auch fehlerfreie Blätter. Mit Fertig wird das Arbeitsblatt einmalig abgeschlossen.';font(10);if(y+wrap(ctx,note,W-2*M).length*13+28>H-55)start();rule(M,y,W-M,y);write(note,M,y+16,10,true);}
  finish();return {bytes:buildPDF(pages),pageCount:pages.length};
 }
 const api={buildPDF,render};if(typeof module==='object')module.exports=api;else root.foxlyWorksheetPDF=api;
})(typeof window==='object'?window:globalThis);

