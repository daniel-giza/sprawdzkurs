/* serie.js — dział „Statystyki i serie” (5.12.2026).
   Kontrakt: jedyny global window.SER. SER.serie(m) zwraca HTML dla meczu m (pola h, a, l) albo ''.
   Dane: jedno wywołanie RPC ser_karty3 (cache w bazie, odświeżany 2× dziennie). Po wczytaniu zdarzenie 'ser:gotowe' na document. */
(function(){
  'use strict';
  var API='https://ovtdvigcacwtzvafujst.supabase.co/rest/v1/rpc/ser_karty3',KEY='sb_publishable_HC24eiWrHcgfdU69__nsow_rYltQECw';
  var D=null,META=null,TAX=1/0.88-1;
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var p1=function(v){return Number(v).toLocaleString('pl-PL',{minimumFractionDigits:1,maximumFractionDigits:1})};
  var pl=function(n,a,b,c){var d=n%10,s=n%100;return n===1?a:(d>=2&&d<=4&&(s<12||s>14))?b:c};
  var meczy=function(n){return pl(n,'mecz','mecze','meczów')};
  /* typ: [opis serii, co sprawdzamy po serii] */
  /* typ: [krótka nazwa, opis serii, co sprawdzamy po serii] */
  var T={
    bez_wygranej:['Bez wygranej','bez wygranej','wygrywały'],wygrane:['Wygrane','wygranych z rzędu','wygrywały'],
    bez_porazki:['Bez porażki','bez porażki','przegrywały'],porazki:['Porażki','porażek z rzędu','przegrywały'],
    remisy:['Remisy','remisów z rzędu','remisowały'],bez_remisu:['Bez remisu','bez remisu','remisowały'],
    over25:['Ponad 2,5 gola','z ponad 2,5 gola','grały mecz z ponad 2,5 gola'],under25:['Najwyżej 2 gole','z najwyżej 2 golami','grały mecz z ponad 2,5 gola'],
    btts:['Obie strzelają','w których strzelały obie drużyny','grały mecz, w którym strzelały obie'],bez_btts:['Nie strzelają obie','w których jedna strona nie strzeliła','grały mecz, w którym strzelały obie'],
    strzela:['Strzela gola','ze strzelonym golem','strzelały gola'],bez_gola:['Bez gola','bez strzelonego gola','strzelały gola'],
    czyste:['Czyste konto','z czystym kontem','zachowały czyste konto'],traci:['Traci gola','ze straconym golem','zachowały czyste konto']
  };
  var NA={wygrana:'wygraną',porazka:'porażkę',remis:'remis',over25:'ponad 2,5 gola'};
  var BAZA={btts:1,strzela:1,czyste:1}; /* bez kursów w historii: porównanie ze średnią ligi */
  var CSS='.ser{margin:8px 0 0;border-top:1px solid var(--line,#e2e8f0);padding-top:6px;font-size:13px;line-height:1.45;color:var(--ink,#0f172a)}'+
    '.ser summary{cursor:pointer;list-style:none;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-weight:600;font-size:13px;padding:4px 0;min-height:32px}'+
    '.ser summary::-webkit-details-marker{display:none}.ser summary .sgo{margin-left:auto;color:var(--b,#1d4ed8);font-weight:600;white-space:nowrap}'+
    '.ser .sfm{display:inline-flex;gap:2px;align-items:center;font-weight:500;color:var(--mut,#475569);min-width:0;max-width:100%;overflow:hidden}'+
    '.ser .sfm b{font-weight:600;color:var(--ink,#0f172a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:110px;margin-right:3px}@media(min-width:700px){.ser .sfm b{max-width:200px}}'+
    '#ser-tip{position:absolute;z-index:9999;background:#0f172a;color:#fff;font-size:13px;line-height:1.4;padding:8px 10px;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.25)}'+
    '.ser i{cursor:pointer;font-style:normal;display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:4px;font-size:12px;font-weight:700;color:#fff}'+
    '.ser i.W{background:#15803d}.ser i.R{background:#64748b}.ser i.P{background:#b91c1c}'+
    '.ser .stm{margin:10px 0 2px;font-weight:700}.ser ul{margin:2px 0 0;padding:0 0 0 16px}.ser li{margin:6px 0}'+
    '.ser .spr{display:block;color:var(--mut,#475569)}.ser .sno{color:var(--mut,#475569);margin:8px 0 0;font-size:12px}'+
    '.ser .sv{font-weight:600;color:var(--ink,#0f172a)}.ser .szw{display:block;margin-top:2px;color:var(--ink,#0f172a)}.ser .szw b{color:#b91c1c}'+
    '.ser table.stb{border-collapse:collapse;width:100%;max-width:440px;margin:4px 0 6px;font-size:13px;font-variant-numeric:tabular-nums}'+
    '.ser .stb th,.ser .stb td{padding:3px 6px;border-bottom:1px solid var(--line,#e2e8f0);text-align:right;font-weight:500}.ser .stb th{font-size:12px;color:var(--mut,#475569);font-weight:600}'+
    '.ser .stb th:first-child,.ser .stb td:first-child{text-align:left}.ser .stb .ty{background:#fef9c3;font-weight:700}'+
    '.ser .sbd{display:inline-block;font-size:12px;font-weight:600;border-radius:999px;padding:0 7px;margin-left:4px;background:#e2e8f0;color:#0f172a}';
  function css(){if(document.getElementById('ser-css'))return;var s=document.createElement('style');s.id='ser-css';s.textContent=CSS;document.head.appendChild(s)}
  /* x = [typ, zakres, strona, dl, cel, n, częstość, p (kurs albo średnia ligi), ±, zwrot po podatku, średni kurs] */
  function werdykt(x){
    var n=x[5],cz=x[6],p=x[7],ci=x[8];
    if(!n||n<200||p==null||cz==null)return 'Za mało podobnych przypadków, by coś z tego wnioskować.';
    var d=cz-p,b=BAZA[x[4]];
    if(ci!=null&&Math.abs(d)<=ci)return b?'Tyle samo co średnio w lidze: seria nic nie zmienia.':'Rynek już wycenił tę serię: różnica mieści się w granicach przypadku.';
    if(d<0)return 'Po takiej serii zdarzało się to rzadziej, niż '+(b?'średnio w lidze':'zakładał kurs')+'. To nie jest typ.';
    if(!b&&p>0&&cz/p-1<TAX)return 'Rynek nie docenił serii o '+p1(d)+' pkt proc., ale to za mało, żeby po podatku 12% coś z tego zostało.';
    if(b)return 'Częściej niż średnio w lidze, ale to głównie siła samej drużyny, nie seria. Bez historycznych kursów nie sprawdzimy, czy rynek to wycenił. To nie jest typ.';
    return 'Odchylenie widoczne w danych, ale sprawdzamy kilkaset takich układów, więc część musi wyjść przypadkiem. To nie jest typ.';
  }
  function zw(v){return (v>0?'+':v<0?'−':'')+p1(Math.abs(v))}
  var BKN={'sts.pl':'STS','efortuna.pl':'Fortuna','superbet.pl':'Superbet','betclic.pl':'Betclic','betfan.pl':'Betfan'};
  var LP={wygrana:['wygranej','wygranych'],porazka:['porażki','porażek'],remis:['remisu','remisów'],over25:['meczu z ponad 2,5 gola','meczów z ponad 2,5 gola']};
  function f1(v){return Number(v).toLocaleString('pl-PL',{maximumFractionDigits:1})}
  function pech(x){ /* x[11] = [oczekiwane wg kursów, było, meczów z kursem, średnia szansa rywala na wygraną %] */
    var q=x[11],l=LP[x[4]];if(!q||!l)return '';
    var e=+q[0],a=+q[1],dz=x[4]==='wygrana'?1:x[4]==='porazka'?-1:0,lo=a<e-1,hi=a>e+1;
    var t=!lo&&!hi?'mniej więcej tyle, ile zakładał rynek: serię tłumaczy siła rywali.':
      dz===0?(lo?'mniej':'więcej')+', niż zakładał rynek.':
      (lo?dz:-dz)>0?(dz>0?'mniej':'więcej')+', niż zakładał rynek: to pech albo słabsza forma, nie tylko siła rywali.':(dz>0?'więcej':'mniej')+', niż zakładał rynek: drużyna gra ponad oczekiwania.';
    var r=q[3]==null?'':' Rywale w tych meczach: średnio '+q[3]+'% szansy na wygraną według kursów ('+(q[3]>=40?'mocni':q[3]<=28?'słabi':'przeciętni')+').';
    return '<span class="spr"><span class="sv">Pech czy forma?</span> W '+(q[2]===1?'1 meczu':q[2]+' meczach')+' serii rynek dawał średnio '+f1(e)+' '+(e%1?l[0]:e===1?l[0]:l[1])+', było '+a+'. To '+t+r+'</span>';
  }
  function dzis(x,m,dom){ /* seria kontra dzisiejszy kurs: kurs bez marży + poprawka z historii serii vs próg po podatku 12% */
    if(!m||x[5]<200||x[6]==null||x[7]==null)return '';
    var o={wygrana:dom?'1':'2',porazka:dom?'2':'1',remis:'X',over25:'O'}[x[4]];if(!o)return '';
    var src=o==='O'?(m.r||{}):(m.k||{}),grp=o==='O'?['O','U']:['1','X','2'],best=0,who='',fp=[];
    Object.keys(BKN).forEach(function(b){var k=src[o+'|'+b];if(k>best){best=k;who=BKN[b]}
      if(grp.every(function(g){return src[g+'|'+b]>1})){var s=grp.reduce(function(t,g){return t+1/src[g+'|'+b]},0);fp.push(1/src[o+'|'+b]/s)}});
    if(!best||!fp.length)return '';
    var p=fp.reduce(function(a,b){return a+b},0)/fp.length*100,adj=p+(x[6]-x[7]),be=100/(best*0.88),d=adj-be;
    var w=d<0?'Po podatku nadal na minus.':Math.abs(x[6]-x[7])<=(x[8]||0)?'Na papierze wystarcza, ale poprawka z historii mieści się w granicach przypadku. To nie jest typ.':'Na papierze wystarcza o '+p1(d)+' pkt proc. Jedna przesłanka to za mało. To nie jest typ.';
    return '<span class="szw"><span class="sv">Dziś:</span> szansa według kursów '+p1(p)+'%, z poprawką z historii serii '+p1(adj)+'%. Najlepszy kurs '+best.toLocaleString('pl-PL',{minimumFractionDigits:2})+' ('+who+'), po podatku 12% '+(best*0.88).toLocaleString('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:2})+', czyli trzeba '+p1(be)+'%. '+w+'</span>';
  }
  function linia(x,m,dom){
    var t=T[x[0]];if(!t)return '';
    var dl=x[3],gdzie=x[1]==='s'?(x[2]==='d'?' u siebie':' na wyjeździe'):' (wszystkie mecze)';
    var Z={wygrane:['wygrana','wygrane','wygranych'],porazki:['porażka','porażki','porażek'],remisy:['remis','remisy','remisów']}[x[0]];
    var opis=Z?dl+' '+pl(dl,Z[0],Z[1],Z[2])+' z rzędu'+gdzie:/^bez_(wygranej|porazki|remisu|gola)$/.test(x[0])?dl+' '+meczy(dl)+' '+t[1]+gdzie:dl+' '+meczy(dl)+' '+t[1]+gdzie;
    var po=(dl>=10?'Po 10 i więcej takich meczach':'Po '+dl+' takich meczach')+(x[1]==='o'?', gdy kolejny mecz był '+(x[2]==='d'?'u siebie':'na wyjeździe')+',':'');
    var ref=BAZA[x[4]]?'średnia ligi':'kurs zakładał';
    var prz=(x[5]&&x[6]!=null&&x[7]!=null)?'<span class="spr">'+po+' drużyny '+t[2]+' w <span class="sv">'+p1(x[6])+'%</span> przypadków, '+ref+' <span class="sv">'+p1(x[7])+'%</span> ('+x[5].toLocaleString('pl-PL')+' przypadków). '+werdykt(x)+'</span>':'';
    var z=(x[9]!=null&&x[10]!=null&&x[5]>=200)?'<span class="szw">Gdyby po każdej takiej serii stawiać na '+NA[x[4]]+' po średnim kursie '+(x[4]==='over25'?'Pinnacle':'rynku')+' ('+Number(x[10]).toLocaleString('pl-PL',{minimumFractionDigits:2})+'), po podatku 12% wynik to <b>'+zw(x[9])+'% stawki</b>.</span>':'';
    return '<li><b>'+opis+'</b>'+prz+pech(x)+z+dzis(x,m,dom)+'</li>';
  }
  function druzyna(nazwa,dom){
    var k=D&&D[nazwa];if(!k)return null;
    var st=dom?'d':'w',P=k.p||{},c=[];
    (k.z||[]).forEach(function(r){
      var a=[['o',r[1]],['s',dom?r[2]:r[3]]];
      a.forEach(function(q){if(q[1]>=3){var v=P[r[0]+'|'+q[0]+'|'+st]||[];c.push([r[0],q[0],st,q[1],v[0],v[1],v[2],v[3],v[4],v[5],v[6],(k.q||{})[r[0]+'|'+(q[0]==='o'?'a':st)]])}});
    });
    c.sort(function(a,b){return b[3]-a[3]});
    return {k:k,s:c.slice(0,3),st:st};
  }
  function tabelka(k,st){
    var z=(k.z||[]).slice(0,8);if(!z.length)return '';
    var c=function(v){return v>=2?v:'–'},h=st==='d'?2:3;
    return '<table class="stb"><thead><tr><th>Seria teraz</th><th>Ogółem</th><th'+(h===2?' class="ty"':'')+'>U siebie</th><th'+(h===3?' class="ty"':'')+'>Na wyjeździe</th></tr></thead><tbody>'+
      z.map(function(r){return '<tr><td>'+esc(T[r[0]]?T[r[0]][0]:r[0])+'</td><td>'+c(r[1])+'</td><td'+(h===2?' class="ty"':'')+'>'+c(r[2])+'</td><td'+(h===3?' class="ty"':'')+'>'+c(r[3])+'</td></tr>'}).join('')+'</tbody></table>';
  }
  var DN=['nd','pn','wt','śr','cz','pt','sob'];
  function opisMeczu(c,x){ /* x=[data,rywal,dom,gf,ga,przerwa] -> „P · sob 22.11 · u siebie · Lech Poznań 0:1 · 14 dni przerwy” */
    var d=new Date(x[0]+'T12:00:00'),dd=('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2);
    var t=c+' · '+DN[d.getDay()]+' '+dd+' · '+(x[2]?'u siebie':'na wyjeździe')+' · '+x[1]+' '+x[3]+':'+x[4];
    if(x[5]!=null)t+=' · '+x[5]+' '+(x[5]===1?'dzień':'dni')+' przerwy';
    return t;
  }
  function forma(nazwa,k){
    var f=(k&&k.a&&k.f)?k.f.split(''):[],fd=(k&&k.fd)||[];
    var it=f.map(function(c,i){var x=fd[i];var t=x?opisMeczu(c,x):(c==='W'?'wygrana':c==='R'?'remis':'porażka');
      return '<i class="'+c+'" tabindex="0" role="button" data-st="'+esc(t)+'" title="'+esc(t)+'" aria-label="'+esc(t)+'">'+c+'</i>'}).reverse();
    return '<span class="sfm"><b>'+esc(nazwa)+'</b>'+(it.length?it.join(''):'brak danych')+'</span>';
  }
  /* dymek po dotknięciu / kliknięciu / najechaniu na kwadracik formy */
  var tip=null;
  function pokaz(e){
    if(!tip){tip=document.createElement('div');tip.id='ser-tip';tip.setAttribute('role','tooltip');document.body.appendChild(tip)}
    tip.textContent=e.getAttribute('data-st')+'. Przerwa liczona od poprzedniego meczu ligowego, bez pucharów.';
    tip.hidden=false;var r=e.getBoundingClientRect(),w=Math.min(300,innerWidth-16);tip.style.width=w+'px';
    var l=Math.max(8,Math.min(r.left+r.width/2-w/2,innerWidth-w-8));tip.style.left=(l+scrollX)+'px';tip.style.top=(r.bottom+6+scrollY)+'px';
  }
  function ukryj(){if(tip)tip.hidden=true}
  document.addEventListener('click',function(ev){var e=ev.target.closest&&ev.target.closest('.ser i[data-st]');
    if(e){ev.preventDefault();ev.stopPropagation();pokaz(e)}else ukryj()},true);
  document.addEventListener('mouseover',function(ev){var e=ev.target.closest&&ev.target.closest('.ser i[data-st]');if(e)pokaz(e)});
  document.addEventListener('mouseout',function(ev){if(ev.target.closest&&ev.target.closest('.ser i[data-st]'))ukryj()});
  document.addEventListener('keydown',function(ev){var e=ev.target.closest&&ev.target.closest('.ser i[data-st]');if(e&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();pokaz(e)}if(ev.key==='Escape')ukryj()});
  addEventListener('scroll',ukryj,{passive:true});
  function serie(m){
    if(!D||!m)return '';
    var H=druzyna(m.h,true),A=druzyna(m.a,false);
    if(!H&&!A)return '';
    css();
    var blok=function(nazwa,x,dom){
      if(!x)return '<p class="stm">'+esc(nazwa)+'</p><p class="sno">Brak tej drużyny w naszej historii.</p>';
      if(!x.k.a)return '<p class="stm">'+esc(nazwa)+'</p><p class="sno">Ostatni mecz w naszej bazie: '+esc(x.k.o||'–')+'. Za stare dane, serii nie pokazujemy.</p>';
      return '<p class="stm">'+esc(nazwa)+' <span class="sbd">'+(dom?'gra u siebie':'gra na wyjeździe')+'</span></p>'+tabelka(x.k,x.st)+
        (x.s.length?'<ul>'+x.s.map(function(y){return linia(y,m,dom)}).join('')+'</ul>':'<p class="sno">Brak serii dłuższych niż 2 mecze, które dotyczą tego meczu.</p>');
    };
    return '<details class="ser"><summary>'+forma(m.h,H&&H.k)+forma(m.a,A&&A.k)+'<span class="sgo">Serie i prawda o nich ›</span></summary>'+
      blok(m.h,H,true)+blok(m.a,A,false)+
      '<p class="sno">Serie liczymy z meczów ligowych (bez pucharów). Prawda z '+(META?META.n.toLocaleString('pl-PL'):'ponad 200 tys.')+' meczów z 38 lig od '+(META&&META.od?META.od.slice(0,4):'2005')+' r. „Kurs zakładał” = kurs zamknięcia Pinnacle albo średni kurs rynku, bez marży. Wynik po podatku liczony po średnim kursie rynku, przed nim odjęte 12% podatku od stawki. Stan danych: '+(META&&META.stan?new Date(META.stan).toLocaleDateString('pl-PL'):'–')+'. To nie są typy. 18+</p></details>';
  }
  var SER=window.SER={serie:serie,dane:function(){return D},ready:null};

  /* Filtr serii dla listy nadchodzących meczów (wyszukiwarka). Użycie:
     1) wstaw SER.filtrHTML() do wiersza filtrów, 2) w render(): r=r.filter(SER.pasuje), 3) raz: SER.podepnij(render). */
  var OPC=[['bez_wygranej','bez wygranej'],['wygrane','wygrane z rzędu'],['bez_porazki','bez porażki'],['porazki','porażki z rzędu'],
    ['remisy','remisy z rzędu'],['bez_remisu','bez remisu'],['over25','ponad 2,5 gola z rzędu'],['under25','najwyżej 2 gole z rzędu'],
    ['btts','obie strzelały z rzędu'],['bez_btts','jedna strona bez gola z rzędu'],
    ['strzela','strzela gola z rzędu'],['bez_gola','bez strzelonego gola'],['czyste','czyste konto z rzędu'],['traci','traci gola z rzędu']];
  function dl(nazwa,typ,zakres,dom){var k=D&&D[nazwa];if(!k||!k.a||!k.x)return 0;return k.x[typ+'|'+(zakres==='s'?(dom?'d':'w'):'o')]||0}
  function pasujeZ(m,typ,n,kto,zakres){
    if(!typ)return true;if(!D)return true;
    var h=kto!=='a'&&dl(m.h,typ,zakres,true)>=n, a=kto!=='h'&&dl(m.a,typ,zakres,false)>=n;
    return h||a;
  }
  function el(id){return document.getElementById(id)}
  SER.filtrHTML=function(){
    return '<label class="fi"><span>Seria drużyny</span><select id="sert"><option value="">dowolna (bez filtra)</option>'+OPC.map(function(o){return '<option value="'+o[0]+'">'+o[1]+'</option>'}).join('')+'</select></label>'+
      '<label class="fi"><span>Seria co najmniej (meczów)</span><select id="sern">'+[2,3,4,5,6,7,8,10].map(function(v){return '<option'+(v===3?' selected':'')+'>'+v+'</option>'}).join('')+'</select></label>'+
      '<label class="fi"><span>Która drużyna</span><select id="serk"><option value="">dowolna</option><option value="h">gospodarze</option><option value="a">goście</option></select></label>'+
      '<label class="fi"><span>Licz mecze</span><select id="serz"><option value="o">wszystkie</option><option value="s">tylko u siebie / na wyjeździe</option></select></label>';
  };
  SER.pasuje=function(m){var t=el('sert');if(!t||!t.value)return true;return pasujeZ(m,t.value,+(el('sern')||{}).value||3,(el('serk')||{}).value||'',(el('serz')||{}).value||'o')};
  SER.pasujeZ=pasujeZ;SER.opcje=OPC;
  SER.podepnij=function(fn){['sert','sern','serk','serz'].forEach(function(id){var e=el(id);if(e)e.addEventListener('change',fn)});if(SER.ready)SER.ready.then(fn)};
  SER.ready=fetch(API,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:'{}'})
    .then(function(r){if(!r.ok)throw new Error('ser '+r.status);return r.json()})
    .then(function(j){D=(j&&j.d)||{};Object.keys(D).forEach(function(n){var k=D[n],x={};(k.z||[]).forEach(function(r){x[r[0]+'|o']=r[1];x[r[0]+'|d']=r[2];x[r[0]+'|w']=r[3]});k.x=x});META={n:j.meczow,od:j.od,stan:j.stan};document.dispatchEvent(new Event('ser:gotowe'));return D})
    .catch(function(e){D=null;if(window.console)console.warn('serie.js:',e.message)});
})();
