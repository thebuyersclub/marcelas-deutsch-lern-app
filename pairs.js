(() => {
 'use strict';
 const errors=document.querySelector('#splash #foxly-errors');
 if(!errors || document.getElementById('ferilo-games')) return;
 const entry=document.createElement('button');
 entry.id='ferilo-games';
 entry.type='button';
 entry.className='foxly-mode';
 entry.style.cssText='padding:12px 5%;min-height:92px';
 entry.innerHTML='<span class="foxly-mode-copy"><strong>Spiele</strong><span lang="cs">Hry</span></span><svg width="76" height="66" viewBox="0 0 76 66" aria-hidden="true"><g transform="rotate(-16 24 32)"><rect x="7" y="6" width="38" height="51" rx="7" fill="#ffdf92"/><text x="15" y="40" font-size="26" fill="#704427">A</text></g><g transform="rotate(13 49 34)"><rect x="29" y="9" width="38" height="51" rx="7" fill="#fffbed"/><path fill="#ed7452" d="M48 27C25 19 39 55 48 48C57 55 71 19 48 27"/><path fill="#519243" d="M48 26Q47 15 58 16Q57 25 48 26"/></g></svg>';
 errors.before(entry);
 const style=document.createElement('style');
 style.textContent=`
 body:has(#fg[open]){overflow:hidden}
 #fg{box-sizing:border-box;position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);border:none;background:#fff9eb;color:#174e49;font:700 16px/1.27 system-ui}
 #fg[open]{display:flex;flex-direction:column}
 #fg *{box-sizing:border-box}
 #fg header,#fg footer{display:flex;align-items:center;gap:5px;padding:6px;justify-content:center;background:#155954;color:white;flex:none}
 #fg header b{flex:1;max-width:620px;font-size:clamp(14px,4vw,20px)}
 #fg small{display:block;font:600 .83em/1.25 system-ui;opacity:.87}
 #fg main{overflow:auto;overscroll-behavior:contain;flex:1;margin:auto;width:min(100%,720px);padding:8px}
 #fg button,#fg label{font:inherit;cursor:pointer;color:inherit;background:white;border:1px solid #d5e0d7;border-radius:13px;padding:10px;min-height:44px;touch-action:manipulation}
 #fg header button{width:44px;color:white;background:#ffffff16;font-size:21px;padding:0}
 #fg header span{font-size:13px;white-space:nowrap;color:#c5ffbb}
 #fg header span+span{color:#ffd0c3}
 #fg footer button,#fg main>button{width:min(100%,700px);background:#20736b;color:white;margin:4px auto;display:block}
 #fg button:disabled{opacity:.55}
 #fg label{display:flex;gap:10px;align-items:center;margin-bottom:6px;overflow-wrap:anywhere}
 #fg label.all-chapters{background:#ffdf92}
 #fg input{flex:none;width:22px;height:22px;accent-color:#176d62}
 #fg section{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;width:min(100%,495px);margin-inline:auto}
 #fg section button,#fg aside button{padding:3px;overflow-wrap:anywhere;hyphens:auto;font-size:clamp(13px,3.8vw,17px);height:clamp(80px,24vw,120px);min-height:0;max-height:120px;max-width:120px;min-width:0;width:100%;overflow:hidden;box-shadow:0 2px #cbd9ce}
 #fg section button:nth-child(3n){background:#e2f2ef}
 #fg section button:nth-child(5n){background:#ffedc8}
 #fg [aria-pressed=true]{outline:3px solid #ec9a17;outline-offset:-3px}
 #fg i{font:normal clamp(34px,10vw,64px)/1.2 system-ui}
 #fg aside{position:sticky;top:0;z-index:1;height:0;text-align:center;pointer-events:none}
 #fg aside button{pointer-events:auto;box-shadow:0 3px 12px #164c4644}
 #fg aside i{font-size:30px}
 #fg .times{display:flex;justify-content:space-around;gap:6px;padding:8px 4px;font-size:14px;text-align:center;background:#ffedc8}
 #fg .times strong{display:block;font-size:19px;font-variant-numeric:tabular-nums}
 #fg .reward{position:absolute;inset:0;display:grid;place-content:center;text-align:center;z-index:5;background:#12393780}
 #fg .reward div{background:#fff9eb;border-radius:26px;padding:16px;box-shadow:0 6px 24px #12393750;max-width:92vw;overflow-wrap:anywhere;font-size:24px}
 #fg .reward img{display:block;width:calc((clamp(128px,45vw,176px) - 8px)*1.27);aspect-ratio:127/136;object-fit:contain;margin:auto}
 @media(max-height:740px){#fg .reward img{width:137.16px}}
 #fg .reward span{display:block;font-size:20px;margin:6px}
 #fg .reward span.symbol{font-size:clamp(50px,10vh,90px)}
 #fg .word-picture{display:block;width:100%;aspect-ratio:1;background-size:600% 600%;background-repeat:no-repeat;border-radius:6px;margin:auto}
 #fg .reward .word-picture{width:clamp(94px,27vw,140px);margin:7px auto}
 #fg .word-stack{background:#ffdf92!important;color:#174e49;border:2px solid #d89236;box-shadow:0 3px #be782b;position:relative;font-weight:850}
 #fg aside{text-align:left;width:min(100%,495px);margin-inline:auto}
 #fg aside .word-stack{width:calc((100% - 15px)/4)}
 #fg .word-stack{line-height:1.15;overflow:auto;scrollbar-width:thin}
 #fg .difficulty-picker{border:0;margin:0 0 10px;padding:0;min-width:0}
 #fg .difficulty-picker legend{font-weight:850;font-size:15px;margin-bottom:5px}
 #fg .difficulty-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
 @media(min-width:650px){#fg .difficulty-options{grid-template-columns:repeat(4,minmax(0,1fr))}}
 #fg .difficulty-options button{padding:7px;line-height:1.15;text-align:center;min-height:64px}
 #fg .difficulty-options button[aria-pressed=true]{background:#e2f2ef;outline:2px solid #20736b;outline-offset:-2px}
 #fg .difficulty-options button small{margin-top:3px}
 #fg .difficulty-options button .count{font-size:11px;color:#35605b}
 
 #fg p{padding:10px}
 `;
 const dlg=document.createElement('dialog');
 dlg.id='fg';
 document.head.append(style);
 document.body.append(dlg);
 const uid=()=>window.marcelaAuth?.user()?.uid;
 let owner,back,revision=0,selected=new Set();
 const difficulties=[
   {id:'easy',de:'Leicht',cs:'Lehká',cards:20},
   {id:'medium',de:'Mittel',cs:'Střední',cards:40},
   {id:'hard',de:'Schwer',cs:'Těžká',cards:60},
   {id:'expert',de:'Experte',cs:'Expertní',cards:80}
 ];
 let difficulty=difficulties[1];
 const difficultyKey=()=> 'ferilo.pairs.difficulty.1.'+JSON.stringify(owner);
 function loadDifficulty(){
   try{difficulty=difficulties.find(x=>x.id===localStorage.getItem(difficultyKey()))||difficulties[1]}catch{difficulty=difficulties[1]}
 }
 function chooseDifficulty(value){
   difficulty=value;
   try{if(owner)localStorage.setItem(difficultyKey(),value.id)}catch{}
 }

 const $=q=>dlg.querySelector(q);
 function screen(title,cs,previous){
   revision++;
   back=previous;
   dlg.innerHTML='<header><b></b><button aria-label="Zurück / Zpět"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19 19 5M8 5h11v11"/></svg></button></header><main></main>';
   $('header b').innerHTML=title+'<small lang="cs">'+cs+'</small>';
   $('header button').onclick=previous;
   dlg.setAttribute('aria-label',title);
   return $('main');
 }
 dlg.oncancel=e=>{e.preventDefault();back()};
 dlg.onclose=()=>{revision++;dlg.replaceChildren()};
 entry.onclick=()=>{
   owner=uid();
   loadDifficulty();
   selected=new Set();
   menu();
   dlg.showModal();
 };
 function menu(){
   const main=screen('Spiele','Hry',()=>dlg.close());
   main.innerHTML='<button>Finde das Paar!<small lang="cs">Najdi dvojici!</small></button>';
   $('main button').onclick=choose;
 }
 // The index contains only hashes of normalized word/meaning pairs, and the atlas tile numbers.
 const imageIndex={"fdf3b49e":[1,1],"a7d6025b":[2,2],"d3b44a4b":[3,3],"d7ca2859":[4,4],"7056f8af":[5,5],"e31e83a6":[6,6],"70bd1571":[7,7],"29b701d6":[8,8],"bdf9a235":[9,9],"12bdfe88":[10,10],"b87c851d":[11,11],"340ca700":[12,12],"8fbf42d0":[13,13],"951affaa":[14,14],"81f1c474":[15,15],"05bddb90":[16,16],"a29de2ff":[17,17],"16d94873":[18,18],"535bc1b9":[19,19],"2e27a640":[20,20],"dd39e19b":[21,21],"8d8d7e77":[22,22],"fae06e18":[23,23],"f3b6dbed":[24,24],"d6eda060":[25,25],"c4e9e48a":[26,26],"72b84d85":[27,27],"47a5e877":[28,28],"d577bf67":[29,29],"40e88b2c":[30,30],"ba283504":[31,31],"4f28a364":[32,32],"734fb9e5":[33,33],"b7a290e3":[34,34],"385fcb00":[35,35],"c9388bf5":[36,36],"42d4251a":[37,37],"a85e370d":[38,38],"838ae4a6":[39,39],"dde3fc8d":[40,40],"bb3aecb3":[41,41],"de6a21f2":[42,42],"31a97823":[43,43],"eb958c36":[44,44],"ad5986b3":[45,45],"c43b8164":[46,46],"71ed78e8":[47,47],"b169da80":[48,48],"7f92d63b":[49,49],"2633f49a":[50,50],"84696ec6":[51,51],"4e066d4e":[52,52],"1c987918":[53,53],"d2ebaa2b":[54,54],"8b71a3be":[55,55],"e112f859":[56,56],"ea47d3b9":[57,57],"0c67889b":[58,58],"c374a2a1":[59,59],"9228bf84":[60,60],"852734ef":[61,61],"9722297f":[62,62],"f15bf08c":[63,62],"1a7b850c":[64,64],"3a3b99a2":[65,65],"7685b399":[66,66],"2081b0a5":[67,67],"a284a147":[68,68],"8c6f1625":[69,69],"863aa10c":[70,70],"cc73edaa":[71,71],"adb7af10":[72,72],"2b70f033":[73,73],"ed40c5e9":[74,74],"122ba698":[75,75],"91d5059f":[76,76],"52174742":[77,77],"a68a7ce9":[78,78],"d0abdd64":[79,79],"a5afcb82":[80,80],"48610e07":[81,81],"49195fef":[82,82],"38b5ca5d":[83,83],"ae336206":[84,84],"4a40796e":[85,85],"9346512e":[86,86],"af513097":[87,87],"04483c61":[88,88],"6654147f":[89,89],"0cc30cb5":[90,90],"502491e6":[91,91],"75b2ede8":[92,92],"f8e5efff":[93,93],"784d6ec0":[94,94],"1f40bf88":[95,95],"bcfffe14":[96,96],"7e944e11":[97,97],"7713cc58":[98,98],"bb5cf359":[99,99],"9db480aa":[100,100],"08a9b04d":[101,101],"c4c91598":[102,102],"5481f2a9":[103,103],"7acff705":[104,104],"2ca4a466":[105,105],"892b9e90":[106,106],"397f9f6e":[107,107],"b92ffc54":[108,108],"fb21d010":[109,109],"9fd639c9":[110,110],"45b7a91b":[111,111],"19845b5c":[112,112],"83151273":[113,113],"0ed71d0f":[114,114],"8fe01017":[115,115],"dba9d928":[116,116],"4c70f48d":[117,117],"942c760b":[118,118],"6a6faa41":[119,119],"b51b6a8c":[120,120],"68857226":[121,121],"8e7ad904":[122,122],"335c7650":[123,123],"76e89822":[124,124],"a88f0d87":[125,125],"774fb86c":[126,126],"a1f0e4b0":[127,127],"b72dc2c6":[128,128],"0f2abc2b":[129,129],"4a7c198c":[130,130],"9c5d1253":[131,131],"976cfba9":[132,132],"d8c473c5":[133,133],"72b04161":[134,134],"df663ab5":[135,135],"340d0484":[136,136],"881b2937":[137,137],"a4e46b77":[138,138],"5827738e":[139,139],"6429d7a3":[140,140],"ac508692":[141,141],"06744179":[142,142],"b225f207":[143,143],"71d84ec6":[144,144],"29f57cbb":[145,145],"3a567855":[146,146],"090c6978":[147,147],"5837ff61":[148,148],"6e995516":[149,149],"ad4594a7":[150,150],"fbcc84aa":[151,151],"b908aa30":[152,152],"30ce7af5":[153,153],"1a73c89d":[154,154],"f3f4c099":[155,155],"d553ab4b":[156,156],"d765c86f":[157,157],"4144aea4":[158,158],"4ca47f44":[159,159],"156d7d15":[160,160],"2f90d665":[161,161],"0721ba91":[162,160],"76779fdc":[163,163],"1b1dec7d":[164,164],"a09ae424":[165,165],"049bfe5d":[166,166],"9eb1237f":[167,167],"2e828903":[168,168],"dd6066e6":[169,169],"19e24a50":[170,170],"328e34f4":[171,171],"ec8a3270":[172,172],"67e95352":[173,173],"e5f54579":[174,174],"63120aa7":[175,175],"4002ee88":[176,176],"cf3eba6d":[177,177],"67f95792":[178,178],"d6d6b1e8":[179,179],"e88e7a1f":[180,180],"6dd4e8dd":[181,181],"17cca60f":[182,182],"4ca51770":[183,183],"82adfae0":[184,184],"c3072f86":[185,185],"c8ff2462":[186,186],"7d776fc2":[187,187],"848a548d":[188,188],"866b1831":[189,189],"0ccf3813":[190,190],"b984cf6f":[191,191],"22a5faa2":[192,192],"a3ff4d18":[193,193],"5d861945":[194,194],"4004b72e":[195,195],"c9d93865":[196,196],"8366dbe4":[197,197],"7e342575":[198,198],"762ca9d2":[199,199],"baa089ea":[200,200],"4885a3d5":[201,201],"fa67e3be":[202,202],"88b61c3c":[203,203],"32d9b465":[204,204],"0416edb2":[205,205],"277c05ed":[206,206],"2bce6c92":[207,207],"10dfd3ee":[208,208],"900c63db":[209,209],"28de2272":[210,210],"e1493bcf":[211,211],"7ada6f1a":[212,212],"14b8ab68":[213,213],"1ccd1fbf":[214,214],"ae1dfde3":[215,215],"09c60534":[216,216],"46f04960":[217,217],"b3c73c6d":[218,218],"8533e147":[219,219],"68fccca4":[220,220],"846a82dd":[221,221],"059800a9":[222,222],"313f37b9":[223,223],"62c9ce4b":[224,224],"6e97d9b6":[225,225],"b4d1b8a9":[226,226],"3444a3fe":[227,227],"162add24":[228,228],"2fe629a1":[229,229],"01817735":[230,230],"737ec412":[231,231],"ee1e341d":[232,232],"1ef1836f":[233,233],"ab131ecb":[234,234],"b7b254c6":[235,235],"e82ed943":[236,236],"67cd2467":[237,237],"1018660d":[238,238],"4e5cbbe5":[239,239],"83d885b2":[240,240],"651a755b":[241,241],"acae7c7a":[242,242],"a534290c":[243,242],"30300bef":[244,244],"f8245afe":[245,245],"2df1c907":[246,246],"bdd44a73":[247,247],"a6f817f0":[248,248],"2b7036fb":[249,249],"1562e36c":[250,250],"e484a5d5":[251,251],"52c777fd":[252,252],"c897bdff":[253,253],"1e33b23f":[254,254],"2caa7283":[255,255],"bc02358c":[256,256],"c6a9cec9":[257,257],"d12aa10d":[258,258],"97a0f372":[259,259],"3fbf00bb":[260,260],"698c551f":[261,261],"68cfd338":[262,262],"773a2d40":[263,263],"a90bac80":[264,264],"eb6349ce":[265,265],"377c012c":[266,266],"0124de91":[267,267],"fcc68867":[268,268],"6762016b":[269,269],"12e3e672":[270,270],"755a2449":[271,271],"ce50cb62":[272,272],"91cd3ac8":[273,273],"3603796c":[274,274],"5addb251":[275,275],"b2b1c4be":[276,276],"dd04b089":[277,277],"66b3ea13":[278,278],"633699ff":[279,279],"638c6423":[280,280],"e1db35b6":[281,281],"e0210e25":[282,282],"a14e293c":[283,283],"d3ac0746":[284,284],"ac6e9c7f":[285,285],"13cf1fef":[286,286],"84bda79d":[287,287],"c49ef6ea":[288,288],"b18f26b7":[289,289],"bed91cfc":[290,290],"125a8e21":[291,291],"6650fda6":[292,292],"d6ba3e7c":[293,293],"dd481412":[294,294],"dab234e6":[295,295],"9316b47a":[296,296],"392e020a":[297,297],"2c7c9b7e":[298,298],"7f8f53d5":[299,299],"3e867a4b":[300,300],"976aec91":[301,301],"c61e78cd":[302,302],"92fa4efa":[303,303],"e3f9efcb":[304,304],"bc3a3bc1":[305,305],"65a53fe5":[306,306],"d58fcc3c":[307,307],"d27e4698":[308,308],"c631bb43":[309,309],"afb944bd":[310,310],"3e74aa04":[311,311],"1b94f04f":[312,312],"f77f4cd3":[313,313],"108bfdad":[314,314],"b9df83c2":[315,315],"738c8737":[316,316],"9f7e61c4":[317,317],"24a26c1d":[318,318],"eb4b0ed2":[319,319],"c0086512":[320,320],"9736cb99":[321,321],"23ea48e4":[322,322],"5a3459ce":[323,323],"b7638781":[324,323],"ec2020c5":[325,325],"377f0d51":[326,326],"c4ac9576":[327,327],"31708b90":[328,328],"7bd48ca0":[329,329],"0b03b282":[330,330],"9783fbf8":[331,331],"8555118c":[332,332],"bab87892":[333,333],"b8d278ce":[334,334],"5a32673a":[335,335],"fdba0d64":[336,336],"16c7d4a9":[337,337],"0d86566a":[338,338],"06e0c0f6":[339,339],"7a1b93bb":[340,340],"ed79c3a9":[341,341],"c72848e1":[342,342],"3dd01c53":[343,343],"dc4971e9":[344,344],"1b2888cb":[345,345],"3dd7e102":[346,346],"db2a3b98":[347,347],"a64fe4d1":[348,348],"224b2594":[349,349],"dfde1c65":[350,350],"ed00edbe":[351,351],"61e74470":[352,352],"37b5d5e9":[353,353],"94672cbe":[354,354],"a8211bab":[355,355],"fcad7b75":[356,356],"4234cae1":[357,357],"4b4fc8f0":[358,358],"6e65621d":[359,359],"77cd8ff7":[360,358],"c38a40ea":[361,361],"1e26d360":[362,362],"c61d03d1":[363,363],"df66e7cf":[364,364],"f5b48a84":[365,365],"1ecb2c7e":[366,366],"e7f4babb":[367,367],"9dc219fd":[368,368],"bd9ddfec":[369,369],"6bb966d0":[370,370],"2d718ac4":[371,371],"cb582ae2":[372,372],"50fe6860":[373,373],"fa63468c":[374,374],"a5a8f9f6":[375,375],"bcd96472":[376,376],"66131675":[377,377],"02e066e2":[378,378],"2314eb20":[379,379],"8a467327":[380,380],"49ffbe07":[381,381],"307ba87c":[382,382],"48c4e95d":[383,383],"408ddcc7":[384,384],"2e3d0cc4":[385,385],"2a5cbd92":[386,386],"afbff7b4":[387,387],"bdf2c320":[388,388],"803f34ad":[389,389],"9d32f201":[390,390],"eaf8ea61":[391,391],"6e55a8b0":[392,392],"92888ee9":[393,393],"ae091ffd":[394,394],"e5da9acd":[395,395],"0bc0cc0b":[396,396],"581c30c8":[397,397],"c863852e":[398,398],"19cb09dc":[399,399],"88b67047":[400,400],"7fb81d5f":[401,401],"f08d00ea":[402,402],"3fa6789b":[403,403],"bccee5af":[404,404],"ee543d38":[405,405],"9591a457":[406,406],"f007f252":[407,407],"501e9700":[408,408],"07e338e6":[409,409],"7678f006":[410,410],"a7554aad":[411,411],"3221c72d":[412,412],"cfeb43a4":[413,413],"38d9adb0":[414,414],"b5791f10":[415,415],"818da646":[416,416],"15601e14":[417,417],"682cfbff":[418,418],"93abecba":[419,419],"d40ccff3":[420,420],"17a058dc":[421,421],"0391720c":[422,422],"7b8f9cf4":[423,423],"0352c020":[424,424],"25139ae1":[425,425],"1e551473":[426,426],"adbf3f89":[427,427],"73c97a09":[428,428],"6e256e33":[429,429],"5dc87b7a":[430,430],"0e2fc035":[431,431],"4067801a":[432,432],"468ee507":[433,433],"0652e7a3":[434,434],"aa00a2ea":[435,435],"d8d99728":[436,436],"74638ee3":[437,437],"297166b1":[438,438],"1d18f65c":[439,439],"ed6c2569":[440,440],"7ddbc6dd":[441,441],"b4cf248d":[442,442],"b6bfec20":[443,443],"124e00a5":[444,444],"26147b3e":[445,445],"072f711a":[446,446],"4be5fa3c":[447,447],"e62e40a6":[448,448],"76ac220c":[449,449],"7c5f4a0d":[450,450],"b466f869":[451,451],"e1e0b913":[452,452],"c157052a":[453,453],"fe7bbb46":[454,454],"7263e7ab":[455,455],"57fe2bda":[456,456],"17be41d9":[457,457],"69ab738c":[458,458],"a9ac87d3":[459,459],"9f20ccc4":[460,460],"79aa3b82":[461,461],"30607f8c":[462,462],"c82e98f7":[463,463],"30c84a66":[464,464],"762bbb23":[465,465],"4fd89cbe":[466,466],"4657802b":[467,467],"f668c225":[468,468],"87548251":[469,469],"a84150d2":[470,470],"034620a0":[471,471],"2ea7b7c9":[472,472],"9fb2a4ef":[473,473],"09c86fbf":[474,474],"86d0a288":[475,475],"48adc81d":[476,476],"24b926bf":[477,477],"71db92cb":[478,478],"081f9b06":[479,479],"9a9a2159":[480,480],"7493a700":[481,481],"405a9b61":[482,482],"3a906335":[483,483],"e925c166":[484,484],"af223fb6":[485,485],"ae722f22":[486,486],"b5de79d7":[487,487],"d0cd6e9b":[488,488],"6c78e2f5":[489,489],"034ad64d":[490,490],"93a00152":[491,491],"530bd218":[492,492],"5226663d":[493,493],"f85df2d9":[494,494],"402f7163":[495,495],"e59bb9e3":[496,496],"c4cbc4b5":[497,497],"24676f4c":[498,498],"42bcccf5":[499,499],"8bf1b412":[500,500],"2ed95708":[501,501],"6e0a4167":[502,502],"8557ee82":[503,503],"2aebae2b":[504,504],"892af39f":[505,505],"4f5c28f6":[506,506],"9d156206":[507,507],"5d8d9542":[508,508],"c80e291b":[509,509],"b55ad04a":[510,510],"b5284671":[511,511],"534c0342":[512,512],"87baace9":[513,513],"d4ca6fb8":[514,514],"54a81397":[515,515],"c55c379a":[516,516],"adbcd002":[517,517],"680aea08":[518,518],"e7234690":[519,519],"704f2987":[520,520],"b6e7855b":[521,521],"22cf41ea":[522,522],"046014c7":[523,523],"246028c7":[524,524],"65dfed80":[525,525],"613f234c":[526,526],"28e60c20":[527,527],"c57f8bec":[528,528],"42ad87f9":[529,529],"499cde22":[530,530],"90c3a67e":[531,531],"97f1d10c":[532,532],"cc71e135":[533,533],"5c2c0611":[534,534],"2b1c0821":[535,535],"ae3c7321":[536,536],"bdb54340":[537,537],"27478145":[538,538],"ace73062":[539,539],"86f4fdd6":[540,540],"4e53566b":[541,541],"8294c2d1":[542,542],"7693112a":[543,543],"19b82e79":[544,544],"63ed0167":[545,545],"d1aa5248":[546,546],"af12b54f":[547,547],"59e5fe42":[548,548],"0dfbc7d2":[549,549],"58287eaf":[550,550],"e6ba10e7":[551,551],"fc5b3b7f":[552,552],"4142e05f":[553,553],"43b57c11":[554,554],"fa61d958":[555,555],"f374441c":[556,556],"7f78ca35":[557,557],"47972ad7":[558,558],"6dfbc1c9":[559,559],"b19ab5b4":[560,560],"c233d842":[561,561],"75f6b53a":[562,562],"900a2ac2":[563,563],"12e40bf9":[564,564],"ee7f528f":[565,565],"a1a2de43":[566,566],"5f353e6d":[567,567],"aa465e37":[568,568],"32b3d3be":[569,569],"35542c25":[570,570],"4a8a68b5":[571,571],"94937809":[572,572],"416f20cc":[573,573],"245d59a0":[574,574],"026e6092":[575,575],"84c91450":[576,576],"bf9fad42":[577,577],"f2cec674":[578,578],"70aedf51":[579,579],"4d0be850":[580,580],"2f17816a":[581,581],"bfde0b50":[582,582],"e82d7897":[583,582],"ef99be04":[584,584],"2ad9c510":[585,585],"d899737c":[586,586],"74603cc6":[587,587],"9f645791":[588,588],"1324e63b":[589,589],"a6e0cd52":[590,590],"f0a78b89":[591,591],"c698b12f":[592,592],"2122a1d5":[593,593],"70a633e2":[594,594],"4ec4520e":[595,595],"aed97a01":[596,596],"42ca1890":[597,597],"8fc6c7ae":[598,598],"460c5ab0":[599,599],"4b9cd579":[600,600],"178e39ff":[601,601],"e1191db4":[602,602],"2fe36d49":[603,603],"4c1eb565":[604,604],"e72dfacf":[605,605],"2e7c9965":[606,606],"2c0b186b":[607,607],"16b5f4ce":[608,608],"ea04fcb9":[609,609],"8e985a97":[610,610],"0b7bc9c4":[611,611],"1d3b0cf5":[612,612],"790070e3":[613,613],"6452a990":[614,614],"8bbcb9a0":[615,615],"b4482986":[616,616],"bf531822":[617,617],"28a95952":[618,618],"5ef5069d":[619,619],"e044260d":[620,620],"58770c99":[621,621],"8a252fff":[622,622],"eeaa5353":[623,623],"4d89e263":[624,624],"6ce4746b":[625,625],"4fbb917e":[626,626],"5c9a7e5c":[627,627],"5e9deb01":[628,628],"d9cbd5b5":[629,629],"d628d8cf":[630,630],"61db6e02":[631,631],"b686dfe3":[632,632],"52f584d3":[633,633],"e4ba2256":[634,634],"9d83e61c":[635,635],"4b63d102":[636,636],"21e4bc71":[637,637],"8ad8b8e6":[638,638],"a5883a10":[639,639],"bb25fff5":[640,640],"631c84c4":[641,641],"48a9c424":[642,642],"ed893f61":[643,643],"86dc5119":[644,644],"dd83c070":[645,645],"488d23b2":[646,646],"b60f8b25":[647,647],"ab295a2d":[648,648],"cddd0b57":[649,649],"087615b6":[650,650],"902407ed":[651,651],"c8ea8390":[652,652],"5b3dfb13":[653,653],"7dd35925":[654,654],"5f1ff68d":[655,655],"0d4481cf":[656,656],"c9df131b":[657,657],"324fb9c0":[658,658],"482e8f54":[659,659],"a68ae2a4":[660,660],"262f7262":[661,661],"cf742f96":[662,662],"56c1b0e9":[663,663],"b0eeb4f6":[664,664],"4a6f4de7":[665,665],"d6a797c4":[666,666],"fe70f100":[667,667],"fb39522c":[668,668],"2f8c1a23":[669,669],"607c3df7":[670,670],"fd6f17ed":[671,671],"76eee7dd":[672,672],"42a011e2":[673,673],"0441045a":[674,674],"90fe80c2":[675,675],"1cc1b442":[676,676],"2e547a2f":[677,677],"36cb3440":[678,678],"10e41345":[679,679],"c4d44316":[680,680],"3747ac26":[681,681],"f3417618":[682,682],"18c00393":[683,683],"ce091582":[684,684],"23d4d383":[685,685],"3578acaf":[686,686],"c5fb9cb1":[687,687],"aafe67d9":[688,688],"0fcc47dc":[689,689],"e8fcfb3c":[690,690],"737e388f":[691,691],"6df7530d":[692,692],"4824fd6c":[693,693],"7f2a7b59":[694,694],"9b14ea55":[695,695],"141f023b":[696,696],"ce71b86e":[697,697],"5e065d1d":[698,698],"eda836f7":[699,699],"acac2642":[700,700],"6fe5e92e":[701,701],"cd28e353":[702,702],"d3067304":[703,703],"58f9880a":[704,704],"cc25c9ed":[705,705],"46210224":[706,706],"65429276":[707,707],"923f60b2":[708,708],"901cd8dd":[709,709],"07c1a059":[710,710],"c747b56a":[711,711],"389efd93":[712,712],"177482f2":[713,713],"350be7a8":[714,714],"d405f4dc":[715,715]};
 const clean=s=>String(s||'').normalize('NFC').trim().replace(/\s+/g,' ');
 const normalized=s=>clean(s).toLowerCase();
 const key=s=>normalized(s).replace(/^(der|die|das) /,'').replace(/[.!?]+$/,'');
 function meaningKey(de,cz){
   const bytes=new TextEncoder().encode(normalized(de)+'\u001f'+normalized(cz));
   let h=2166136261;
   for(const b of bytes)h=Math.imul(h^b,16777619)>>>0;
   return h.toString(16).padStart(8,'0');
 }
 function pictureUrl(w){return 'pictograms/atlas-'+String(Math.floor((w.tile-1)/36)+1).padStart(2,'0')+'.webp'}
 function picture(w){
   const tile=w.tile-1, pos=tile%36;
   const el=document.createElement('span');
   el.className='word-picture';
   el.setAttribute('role','img');
   el.setAttribute('aria-label','Bild / Obrázek');
   el.style.backgroundImage='url("'+pictureUrl(w)+'")';
   el.style.backgroundPosition=((pos%6)*20)+'% '+(Math.floor(pos/6)*20)+'%';
   return el;
 }
 function pool(chapters){
   const words=new Map();
   const missing=new Set();
   for(const ch of chapters)for(const v of ch.vocab||[]){
     const de=clean(v.de),id=meaningKey(de,v.cz),word=key(de),item=imageIndex[id];
     if(!word||!v.cz||words.has(id))continue;
     if(!item){missing.add(id);continue}
     words.set(id,{id,de,word,tile:item[0],face:item[1]});
   }
   words.missing=missing.size;
   return words;
 }
 function roundCapacity(){return difficulty.cards-1;}
 function takeRound(words, unseen, repeats=[],capacity=roundCapacity()){
   const round=[], usedWords=new Set(),usedFaces=new Set();
   const accept=id=>{
     const w=words.get(id);
     if(!w||usedWords.has(w.word)||usedFaces.has(w.face))return false;
     usedWords.add(w.word);usedFaces.add(w.face);round.push(id);return true;
   };
   for(const id of unseen){if(round.length===capacity)break;accept(id)}
   for(const id of repeats){if(round.length===capacity)break;accept(id)}
   return round.length<3?round:round.slice(0,round.length-((round.length+1)%4));
 }
  const mascot=new Image();
 mascot.src='ferilo-treffer.webp';
 const records=n=>'ferilo.times.3.'+JSON.stringify([owner,[...selected].sort(),difficulty.id,n]);
 const format=ms=>Number.isFinite(ms)?Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+','+Math.floor(ms%1000/100):'—';
 function readTimes(n){
   try{return (owner&&JSON.parse(localStorage.getItem(records(n))))||{}}catch{return {}}
 }
 function times(n,result=readTimes(n)){
   $('.times')?.remove();
   $('header').insertAdjacentHTML('afterend','<div class="times"><div>Letzte Zeit<small lang="cs">Poslední čas</small><strong>'+format(result.last)+'</strong></div><div>Bestzeit<small lang="cs">Nejlepší čas</small><strong>'+format(result.best)+'</strong></div></div>');
 }
 function choose(){
   const main=screen('Kapitel auswählen','Vyber kapitoly',menu);
   const chapters=(_cache.chapters||[]).filter(ch=>ch.vocab?.length);
   function row(label){
     const el=document.createElement('label');
     el.innerHTML='<input type="checkbox"><div></div>';
     el.lastChild.textContent=label;
     main.append(el);
     return el.firstChild;
   }
   const all=row('Alle Kapitel / Všechny kapitoly');
   all.parentElement.classList.add('all-chapters');
   const boxes=chapters.map(ch=>{
     const box=row(ch.name);
     box.checked=selected.has(ch.id);
     box.onchange=update;
     return box;
   });
   all.onchange=()=>{boxes.forEach(b=>b.checked=all.checked);update()};
   const field=document.createElement('fieldset');
   field.className='difficulty-picker';
   field.innerHTML='<legend>Schwierigkeit / Obtížnost</legend><div class="difficulty-options"></div>';
   const options=field.lastElementChild;
   const difficultyButtons=difficulties.map(option=>{
     const button=document.createElement('button');
     button.type='button';
     button.dataset.difficulty=option.id;
     button.innerHTML='<strong>'+option.de+'</strong><small lang="cs">'+option.cs+'</small><small class="count">'+option.cards+' Karten / karet</small>';
     button.onclick=()=>{chooseDifficulty(option);update()};
     options.append(button);
     return button;
   });
   main.insertBefore(field,main.firstChild);

   dlg.insertAdjacentHTML('beforeend','<footer><button></button></footer>');
   function update(){
     const chosen=chapters.filter((ch,i)=>boxes[i].checked);
     selected=new Set(chosen.map(ch=>ch.id));
     all.checked=!!chosen.length&&chosen.length===boxes.length;
     all.indeterminate=!!chosen.length&&!all.checked;
     all.disabled=!boxes.length;
     difficultyButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(difficulties[i]===difficulty)));
     const words=pool(chosen),count=takeRound(words,[...words.keys()]).length,n=count*2;
     const start=$('footer button');
     times(n);
     start.disabled=!n;
     start.innerHTML=n?'Spiel starten · '+(count+1)+' Karten<small lang="cs">Spustit hru · '+(count+1)+' karet</small>':!chapters.length||chosen.length?'Keine Karten verfügbar / Žádné dostupné karty':'Kapitel auswählen / Vyber kapitoly';
     $('main .missing-images')?.remove();
     if(words.missing){const note=document.createElement('small');note.className='missing-images';note.textContent=words.missing+' Vokabeln ohne Piktogramm / slov bez obrázku';main.append(note)}
     start.onclick=()=>play(words);
   }
   update();
 }
 function shuffle(list){
   for(let i=list.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));
     [list[i],list[j]]=[list[j],list[i]];
   }
   return list;
 }
 async function play(words){
   if(owner!==uid())return dlg.close();
   const storage='ferilo.pairs.2.'+JSON.stringify([owner,[...selected].sort()]);
   let seen=new Set();
   try{if(owner)seen=new Set(JSON.parse(localStorage.getItem(storage)||'[]'))}catch{}
   const ids=[...words.keys()];
   const unseen=shuffle(ids.filter(id=>!seen.has(id)));
   const repeats=shuffle(ids.filter(id=>seen.has(id)));
   const round=takeRound(words,unseen,repeats);
   if(!round.length)return choose();
   const selectedNew=round.filter(id=>!seen.has(id));
   selectedNew.forEach(id=>seen.add(id));
   if(ids.every(id=>seen.has(id))){
     seen.clear();
     round.filter(id=>!selectedNew.includes(id)).forEach(id=>seen.add(id));
   }
    const loading=screen('Finde das Paar!','Najdi dvojici!',choose),loadingToken=revision;
   loading.textContent='Bilder werden geladen… / Načítání obrázků…';
   try{
     await Promise.all([...new Set(round.map(id=>pictureUrl(words.get(id))))].map(src=>new Promise((resolve,reject)=>{
       const image=new Image();image.onload=resolve;image.onerror=reject;image.src=src;
     })));
   }catch{
     if(loadingToken===revision&&dlg.open){
       loading.textContent='Bilder konnten nicht geladen werden. / Obrázky se nepodařilo načíst.';
       const retry=document.createElement('button');retry.textContent='Erneut versuchen / Zkusit znovu';
       retry.onclick=()=>play(words);loading.append(retry);
     }
     return;
   }
   if(loadingToken!==revision||!dlg.open||owner!==uid())return;
   const main=screen('Finde das Paar!','Najdi dvojici!',choose);
   const token=revision;
   let started=performance.now();
   $('header b').insertAdjacentHTML('afterend','<span>✓ 0%</span><span>○ 100%</span><button aria-label="Hilfe / Nápověda">?</button>');
   main.innerHTML='<aside></aside><section></section>';
   const grid=$('section'),preview=$('aside');
   let busy=false,done=0;
   const queue=shuffle([...round]);
   $('header button').onclick=()=>{
     if(busy)return;
     const help=$('main p');
     if(help)return help.remove();
     grid.insertAdjacentHTML('beforebegin','<p>Finde das Bild zum Wort oben links. Tippe auf die Wortkarte, um zum nächsten Wort zu wechseln. Gefundene Paare verschwinden aus dem Spiel.<br><br>Najdi obrázek ke slovu vlevo nahoře. Klepnutím na kartičku se slovem přejdeš k dalšímu slovu. Nalezené dvojice ze hry zmizí.</p>');
     main.scrollTop=0;
     $('main p').onclick=()=>$('main p')?.remove();
   };
   const wordCard=document.createElement('button');
   wordCard.type='button';
   wordCard.className='word-stack';
   wordCard.lang='de';
   const floating=wordCard.cloneNode();
   const rotate=()=>{
     if(busy||!queue.length)return;
     if(owner!==uid())return dlg.close();
     queue.push(queue.shift());
     updateWord();
   };
   wordCard.onclick=floating.onclick=rotate;
   preview.append(floating);
   grid.append(wordCard);
   function updateWord(){
     const word=words.get(queue[0]);
     for(const el of [wordCard,floating]){
       el.textContent=word?.de||'';
       // Keep even compound nouns and longer phrases within the fixed-size card.
       const len=(word?.de||'').length;
       el.style.fontSize=len>42?'clamp(10px,2.8vw,13px)':len>22?'clamp(11px,3.2vw,15px)':'clamp(13px,3.8vw,17px)';
       el.setAttribute('aria-label',(word?.de||'')+' · Nächstes Wort / Další slovo');
     }
     pin();
   }
   function pin(){
     const a=wordCard.getBoundingClientRect(),b=main.getBoundingClientRect();
     preview.hidden=!queue.length||(a.bottom>b.top&&a.top<b.bottom);
   }
   main.onscroll=pin;
   const cards=shuffle([...round]);
   for(const id of cards){
     const w=words.get(id),card=document.createElement('button');
     card.type='button';
     card.dataset.word=id;
     card.append(picture(w));
     grid.append(card);
     card.onclick=async()=>{
       if(busy||!queue.length)return;
       if(owner!==uid())return dlg.close();
       busy=true;
       const hit=performance.now(),ok=queue[0]===id;
       await card.animate(ok?[{background:'#8edea8'},{opacity:0,transform:'scale(.7)'}]:[{background:'#ffaaa5',transform:'translateX(-2px)'},{background:'#ffaaa5',transform:'translateX(2px)'}],{duration:280}).finished.catch(()=>{});
       if(token!==revision||!dlg.open)return;
       if(owner!==uid())return dlg.close();
       if(!ok){busy=false;return}
       const reward=document.createElement('div');
       reward.className='reward';
       reward.setAttribute('role','status');
       reward.innerHTML='<div><img src="ferilo-treffer.webp" alt=""><span></span><b></b></div>';
       reward.querySelector('span').replaceWith(picture(w));
       reward.querySelector('b').textContent=w.de;
       dlg.append(reward);
       await reward.animate([{opacity:0},{opacity:1,offset:.08},{opacity:1,offset:.92},{opacity:0}],{duration:1250}).finished.catch(()=>{});
       reward.remove();
       if(token!==revision||!dlg.open)return;
       if(owner!==uid())return dlg.close();
       started+=performance.now()-hit;
       queue.shift();
       card.remove();
       busy=false;
       const percent=Math.round(++done*100/round.length);
       $('header span').textContent='✓ '+percent+'%';
       $('header span+span').textContent='○ '+(100-percent)+'%';
       if(done===round.length){
         const n=round.length*2,elapsed=Math.round(performance.now()-started);
         const result={last:elapsed,best:Math.min(elapsed,readTimes(n).best??Infinity)};
         try{if(owner)localStorage.setItem(records(n),JSON.stringify(result))}catch{}
         try{if(owner)localStorage.setItem(storage,JSON.stringify([...seen]))}catch{}
         screen('Geschafft!','Hotovo!',choose).innerHTML='<button>Noch einmal<small lang="cs">Hrát znovu</small></button><button>Kapitel auswählen<small lang="cs">Vyber kapitoly</small></button>';
         times(n,result);
         $('main button').onclick=()=>play(words);
         $('main button+button').onclick=choose;
       }else updateWord();
     };
   }
   updateWord();
 }
})();