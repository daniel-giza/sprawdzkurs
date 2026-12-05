/* serie.js — dział „Statystyki i serie” (5.12.2026).
   Kontrakt: jedyny global window.SER. SER.serie(m) zwraca HTML dla meczu m (pola h, a, l) albo ''.
   Dane: jedno wywołanie RPC ser_karty (cache w bazie, odświeżany 2× dziennie). Po wczytaniu zdarzenie 'ser:gotowe' na document. */
(function(){
  'use strict';
  var API='https://ovtdvigcacwtzvafujst.supabase.co/rest/v1/rpc/ser_karty',KEY='sb_publishable_HC24eiWrHcgfdU69__nsow_rYltQECw';
  var D=null,META=null,TAX=1/0.88-1;
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var p1=function(v){return Number(v).toLocaleString('pl-PL',{minimumFractionDigits:1,maximumFractionDigits:1})};
  var pl=function(n,a,b,c){var d=n%10,s=n%100;return n===1?a:(d>=2&&d<=4&&(s<12||s>14))?b:c};
  var meczy=function(n){return pl(n,'mecz','mecze','meczów')};
  /* typ: [opis serii, co sprawdzamy po serii] */
  var T={
    bez_wygranej:['bez wygranej','wygrywały'],wygrane:['wygranych z rzędu','wygrywały'],
    bez_porazki:['bez porażki','przegrywały'],porazki:['porażek z rzędu','przegrywały'],
    remisy:['remisów z rzędu','remisowały'],bez_remisu:['bez remisu','remisowały'],
    over25:['z ponad 2,5 gola','grały mecz z ponad 2,5 gola'],under25:['z najwyżej 2 golami','grały mecz z ponad 2,5 gola'],
    btts:['w których strzelały obie drużyny','grały mecz, w którym strzelały obie'],bez_btts:['w których jedna strona nie strzeliła','grały mecz, w którym strzelały obie']
  };
  var CSS='.ser{margin:8px 0 0;border-top:1px solid var(--line,#e2e8f0);padding-top:6px;font-size:13px;line-height:1.45;color:var(--ink,#0f172a)}'+
    '.ser summary{cursor:pointer;list-style:none;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-weight:600;font-size:13px;padding:4px 0;min-height:32px}'+
    '.ser summary::-webkit-details-marker{display:none}.ser summary .sgo{margin-left:auto;color:var(--b,#1d4ed8);font-weight:600;white-space:nowrap}'+
    '.ser .sfm{display:inline-flex;gap:2px;align-items:center;font-weight:500;color:var(--mut,#475569);min-width:0;max-width:100%;overflow:hidden}'+
    '.ser .sfm b{font-weight:600;color:var(--ink,#0f172a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:110px;margin-right:3px}@media(min-width:700px){.ser .sfm b{max-width:200px}}'+
    '#ser-tip{position:absolute;z-index:9999;background:#0f172a;color:#fff;font-size:13px;line-height:1.4;padding:8px 10px;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.25)}'+
    '.ser i{cursor:pointer;font-style:normal;display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:4px;font-size:12px;font-weight:700;color:#fff}'+
    '.ser i.W{background:#15803d}.ser i.R{background:#64748b}.ser i.P{background:#b91c1c}'+
    '.ser .stm{margin:8px 0 2px;font-weight:600}.ser ul{margin:2px 0 0;padding:0 0 0 16px}.ser li{margin:4px 0}'+
    '.ser .spr{display:block;color:var(--mut,#475569)}.ser .sno{color:var(--mut,#475569);margin:8px 0 0;font-size:12px}'+
    '.ser .sv{font-weight:600;color:var(--ink,#0f172a)}';
  function css(){if(document.getElementById('ser-css'))return;var s=document.createElement('style');s.id='ser-css';s.textContent=CSS;document.head.appendChild(s)}
  function werdykt(x){
    var n=x[5],cz=x[6],p=x[7],ci=x[8];
    if(!n||n<200||p==null||cz==null)return 'Za mało podobnych przypadków, by coś z tego wnioskować.';
    var d=cz-p;
    var b=x[4]==='btts';
    if(ci!=null&&Math.abs(d)<=ci)return b?'Tyle samo co średnio w lidze: seria nic nie zmienia.':'Kurs już uwzględnia tę serię: różnica mieści się w granicach przypadku.';
    if(d<0)return 'Po takiej serii zdarzało się to rzadziej, niż '+(b?'średnio w lidze':'zakładał kurs')+'. To nie jest typ.';
    if(p>0&&cz/p-1<TAX)return 'Różnica jest za mała, żeby po podatku 12% coś z niej zostało.';
    return 'Odchylenie widoczne w danych, ale sprawdzamy kilkaset takich układów, więc część musi wyjść przypadkiem. To nie jest typ.';
  }
  function linia(x){
    var t=T[x[0]];if(!t)return '';
    var dl=x[3],gdzie=x[1]==='s'?(x[2]?' u siebie':' na wyjeździe'):'';
    var Z={wygrane:['wygrana','wygrane','wygranych'],porazki:['porażka','porażki','porażek'],remisy:['remis','remisy','remisów']}[x[0]];
    var opis=Z?dl+' '+pl(dl,Z[0],Z[1],Z[2])+' z rzędu'+gdzie:x[0]==='bez_wygranej'||x[0]==='bez_porazki'||x[0]==='bez_remisu'?dl+' '+meczy(dl)+' '+t[0]+gdzie:dl+' '+meczy(dl)+gdzie+' '+t[0];
    var po=dl>=10?'po 10 i więcej takich meczach':'po '+dl+' takich meczach';
    var ref=x[4]==='btts'?'średnia ligi':'kurs zakładał';
    var prz=(x[5]&&x[6]!=null&&x[7]!=null)?'<span class="spr">W historii '+po+' drużyny '+t[1]+' w <span class="sv">'+p1(x[6])+'%</span> przypadków, '+ref+' <span class="sv">'+p1(x[7])+'%</span> ('+x[5].toLocaleString('pl-PL')+' przypadków). '+werdykt(x)+'</span>':'';
    return '<li><b>'+opis+'</b>'+prz+'</li>';
  }
  function druzyna(nazwa,dom){
    var k=D&&D[nazwa];if(!k)return null;
    var s=(k.s||[]).filter(function(x){return x[1]==='o'||x[2]===dom}).slice(0,3);
    return {k:k,s:s};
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
    var blok=function(nazwa,x){
      if(!x)return '<p class="stm">'+esc(nazwa)+'</p><p class="sno">Brak tej drużyny w naszej historii.</p>';
      if(!x.k.a)return '<p class="stm">'+esc(nazwa)+'</p><p class="sno">Ostatni mecz w naszej bazie: '+esc(x.k.o||'–')+'. Za stare dane, serii nie pokazujemy.</p>';
      return '<p class="stm">'+esc(nazwa)+(nazwa===m.h?' (gra u siebie)':' (gra na wyjeździe)')+'</p>'+(x.s.length?'<ul>'+x.s.map(linia).join('')+'</ul>':'<p class="sno">Brak serii dłuższych niż 2 mecze.</p>');
    };
    return '<details class="ser"><summary>'+forma(m.h,H&&H.k)+forma(m.a,A&&A.k)+'<span class="sgo">Serie i prawda o nich ›</span></summary>'+
      blok(m.h,H)+blok(m.a,A)+
      '<p class="sno">Serie liczymy z meczów ligowych (bez pucharów). Prawda z '+(META?META.n.toLocaleString('pl-PL'):'ponad 200 tys.')+' meczów z 38 lig od '+(META&&META.od?META.od.slice(0,4):'2005')+' r. Kurs = kurs zamknięcia Pinnacle albo średni kurs rynku, bez marży. Stan danych: '+(META&&META.stan?new Date(META.stan).toLocaleDateString('pl-PL'):'–')+'. To nie są typy. 18+</p></details>';
  }
  var SER=window.SER={serie:serie,dane:function(){return D},ready:null};

  /* Filtr serii dla listy nadchodzących meczów (wyszukiwarka). Użycie:
     1) wstaw SER.filtrHTML() do wiersza filtrów, 2) w render(): r=r.filter(SER.pasuje), 3) raz: SER.podepnij(render). */
  var OPC=[['bez_wygranej','bez wygranej'],['wygrane','wygrane z rzędu'],['bez_porazki','bez porażki'],['porazki','porażki z rzędu'],
    ['remisy','remisy z rzędu'],['bez_remisu','bez remisu'],['over25','ponad 2,5 gola z rzędu'],['under25','najwyżej 2 gole z rzędu'],
    ['btts','obie strzelały z rzędu'],['bez_btts','jedna strona bez gola z rzędu']];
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
    .then(function(j){D=(j&&j.d)||{};META={n:j.meczow,od:j.od,stan:j.stan};document.dispatchEvent(new Event('ser:gotowe'));return D})
    .catch(function(e){D=null;if(window.console)console.warn('serie.js:',e.message)});
})();
