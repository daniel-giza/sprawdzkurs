/* SprawdźKurs: pomiar ruchu bez cookies (szkic do akceptacji Daniela, 6.12.2026).
   Co wysyłamy: nazwę zdarzenia, ścieżkę strony, domenę strony odsyłającej, parametry UTM,
   klasę ekranu (tel/tablet/komp) i kilka liczb zdarzenia (np. ile meczów w kuponie).
   Czego NIE robimy: żadnych cookies, localStorage, sessionStorage ani identyfikatora gościa;
   nie wysyłamy adresu IP ani przeglądarki (baza ich nie zapisuje), nie łączymy zdarzeń w osobę.
   Szanujemy „Do Not Track” i Global Privacy Control: wtedy nic nie wysyłamy.
   Podgląd bez wysyłania: dopisz do adresu ?ruch=pokaz (lista zdarzeń w rogu ekranu). */
(function(){
  var RPC='https://ovtdvigcacwtzvafujst.supabase.co/rest/v1/rpc/ruch_zapisz',KEY='sb_publishable_HC24eiWrHcgfdU69__nsow_rYltQECw';
  var Q=new URLSearchParams(location.search),POKAZ=Q.get('ruch')==='pokaz';
  var H=location.hostname,PROD=H==='sprawdzkurs.pl'||H==='www.sprawdzkurs.pl';
  var NIE=navigator.webdriver||navigator.doNotTrack==='1'||window.doNotTrack==='1'||navigator.globalPrivacyControl===true;
  var wysylaj=PROD&&!NIE&&!POKAZ;
  function ekran(){var w=window.innerWidth||0;return w<600?'tel':w<1024?'tablet':'komp'}
  function utm(k){var v=Q.get('utm_'+k);return v?v.slice(0,60):null}
  function zrodlo(){
    try{if(!document.referrer)return null;var u=new URL(document.referrer);
      if(u.hostname===H||u.hostname===location.hostname)return 'wewn';
      return u.hostname.replace(/^www\./,'').slice(0,80)}catch(e){return null}
  }
  /* „Wejście” = pierwsza strona wizyty: wejście z zewnątrz lub bez strony odsyłającej, ale nie odświeżenie ani „wstecz”. */
  function wejscie(){
    var r=zrodlo();if(r==='wewn')return false;
    try{var n=performance.getEntriesByType('navigation')[0];if(n&&(n.type==='reload'||n.type==='back_forward'))return false}catch(e){}
    return true;
  }
  var panel=null;
  function pokaz(z,d){
    if(!panel){panel=document.createElement('div');panel.setAttribute('aria-live','polite');
      panel.style.cssText='position:fixed;right:8px;bottom:8px;z-index:99999;max-width:320px;max-height:45vh;overflow:auto;background:#0b1220;color:#f8fafc;font:12px/1.4 ui-monospace,monospace;padding:8px 10px;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.35)';
      panel.innerHTML='<b style="color:#facc15">Pomiar ruchu (podgląd, nic nie wysyłam)</b>';document.body.appendChild(panel)}
    var p=document.createElement('div');p.textContent='• '+z+' '+JSON.stringify(d);panel.appendChild(p);panel.scrollTop=1e6;
  }
  var licz=0;
  function wyslij(z,d){
    d=d||{};
    if(POKAZ){pokaz(z,d);return}
    if(!wysylaj||++licz>60)return; /* bezpiecznik: maks. 60 zdarzeń na jedno otwarcie strony */
    var body={p_z:z,p_s:location.pathname.slice(0,80),p_r:zrodlo(),p_wej:z==='odslona'?wejscie():null,
      p_us:utm('source'),p_um:utm('medium'),p_uc:utm('campaign'),p_e:ekran(),p_d:d};
    try{fetch(RPC,{method:'POST',keepalive:true,headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body)}).catch(function(){})}catch(e){}
  }
  /* Raz na otwarcie strony dla zdarzeń, które mogłyby się powtarzać przy każdym kliknięciu filtra. */
  var raz={};
  function jedenRaz(z,d){if(raz[z])return;raz[z]=1;wyslij(z,d)}
  window.skRuch=wyslij;

  /* Kliknięcia rozpoznawane bez zmian w kodzie stron (nasłuch na całym dokumencie). */
  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target:null;if(!t)return;
    var a=t.closest('a[href]');
    if(a){
      try{var u=new URL(a.href,location.href);
        if(/^https?:$/.test(u.protocol)&&u.hostname!==location.hostname){
          var gdzie=a.classList.contains('xgo')?'przenies_kupon':(a.closest('#slip,#side')?'kupon':(location.pathname.indexOf('/mecz')===0?'analiza':'inne'));
          wyslij('wyjscie',{dom:u.hostname.replace(/^www\./,'').slice(0,60),gdzie:gdzie});
        }}catch(_){}
    }
    var b=t.closest('[data-xb]');if(b)wyslij('kupon_bukmacher',{bk:String(b.getAttribute('data-xb')).slice(0,30)});
    if(t.closest('#savetyp'))wyslij('typ_zapisz',{});
    if(t.closest('#pgo'))wyslij('kupon_wklej',{});
    if(t.closest('#gocalc'))wyslij('kupon_kalkulator',{});
  },true);
  document.addEventListener('change',function(e){
    var t=e.target;if(!t||!t.closest)return;
    if(t.id==='shot')wyslij('kupon_zrzut',{});
    if(t.closest('#mybk'))jedenRaz('moi_bukmacherzy',{n:document.querySelectorAll('#mybk input:checked').length});
    if(t.id==='mb'||t.id==='where'||t.id==='fmb')wyslij('moj_bukmacher',{bk:String(t.value||'wszyscy').slice(0,30),gdzie:t.id});
  },true);
  document.addEventListener('submit',function(e){
    if(e.target&&e.target.id==='form'&&location.pathname.indexOf('/wyszukiwarka')===0)jedenRaz('szukaj',{});
  },true);

  var d0={};var f=Q.get('f');if(f&&location.pathname.indexOf('/mecz')===0)d0.mecz=f.slice(0,40);
  wyslij('odslona',d0);
})();
