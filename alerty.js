/* alerty.js — alerty zmiany kursu (push w przeglądarce, 5.12.2026).
   Kontrakt: jedyny global window.ALR.
   ALR.przycisk(m, typ) -> HTML przycisku „Obserwuj kurs” dla meczu m (pole f = id meczu). typ: '1X2' (domyślnie, cały mecz) albo klucz rynku ('1','X','2','O','U','T','N','1X','O15', 'HO05'…).
   ALR.podepnij() -> jeden nasłuch kliknięć na document (wołać raz; bezpieczne wielokrotnie).
   ALR.odswiez() -> odświeża stan przycisków po ponownym renderze.
   Przy starcie nic nie pobiera z sieci (prerender), sieć tylko po kliknięciu.
   Treść powiadomień: wyłącznie informacja o zmianie kursu i porównanie wszystkich bukmacherów po podatku, nigdy typ. 18+. */
(function(){
  'use strict';
  if(window.ALR)return;
  var RPC='https://ovtdvigcacwtzvafujst.supabase.co/rest/v1/rpc/',KEY='sb_publishable_HC24eiWrHcgfdU69__nsow_rYltQECw';
  var VAPID='BBQxlN0EUlmwMIXY9nCZfaopD6dwZPJcspCpqne0s41PPZot2SpEgJaFWMoCZLn_XBb64-KekwYdVHjDAUIEXrY';
  var LS='cm-alr',LSP='cm-alr-prog';
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var load=function(k,d){try{var v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v}catch(e){return d}};
  var save=function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
  var lista=function(){var l=load(LS,[]);return Array.isArray(l)?l:[]};
  var klucz=function(f,typ){return f+'|'+(typ||'1X2')};
  var ma=function(f,typ){return lista().indexOf(klucz(f,typ))>=0};
  var ustaw=function(f,typ,on){var l=lista().filter(function(x){return x!==klucz(f,typ)});if(on)l.push(klucz(f,typ));save(LS,l.slice(-80))};
  var ios=function(){return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)};
  var standalone=function(){return (window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true};
  var wspiera=function(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window};

  var CSS='.alr-b{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:6px 12px;border-radius:999px;border:1.5px solid var(--line,#cbd5e1);background:#fff;color:var(--ink,#0f172a);font:600 13px/1.2 inherit;cursor:pointer;white-space:nowrap}'+
    '.alr-b:hover{border-color:var(--b,#1d4ed8)}.alr-b:focus-visible{outline:3px solid var(--b,#1d4ed8);outline-offset:2px}'+
    '.alr-b.on{background:#eef2ff;border-color:var(--b,#1d4ed8);color:var(--b,#1d4ed8)}.alr-b svg{width:16px;height:16px;flex:none}'+
    '.alr-b[disabled]{opacity:.6;cursor:wait}'+
    '#alr-dlg{position:fixed;inset:0;z-index:10000;background:rgba(15,23,42,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px}'+
    '@media(min-width:640px){#alr-dlg{align-items:center}}'+
    '#alr-dlg .bx{background:#fff;color:var(--ink,#0f172a);border-radius:16px;max-width:440px;width:100%;padding:18px 18px 14px;box-shadow:0 10px 40px rgba(0,0,0,.3);font-size:15px;line-height:1.5;max-height:90vh;overflow:auto}'+
    '#alr-dlg h3{margin:0 0 6px;font-size:18px}#alr-dlg p{margin:8px 0}#alr-dlg .mt{color:var(--mut,#475569);font-size:13px}'+
    '#alr-dlg label{display:block;font-weight:600;font-size:14px;margin:12px 0 4px}#alr-dlg select{font:inherit;padding:8px;border-radius:8px;border:1px solid #cbd5e1;width:100%;background:#fff;color:inherit}'+
    '#alr-dlg .rw{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}'+
    '#alr-dlg button{font:600 15px/1 inherit;min-height:44px;padding:10px 16px;border-radius:10px;border:0;cursor:pointer}'+
    '#alr-dlg .ok{background:var(--nav,#0b1220);color:#fff}#alr-dlg .no{background:#f1f5f9;color:var(--ink,#0f172a)}'+
    '#alr-dlg ol{margin:6px 0;padding-left:20px}'+
    '#alr-t{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:10001;background:#0f172a;color:#fff;padding:10px 14px;border-radius:10px;font-size:14px;line-height:1.4;max-width:min(92vw,460px);box-shadow:0 6px 24px rgba(0,0,0,.3)}'+
    '#alr-t a{color:#facc15}';
  var IKO='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  function css(){if(document.getElementById('alr-css'))return;var s=document.createElement('style');s.id='alr-css';s.textContent=CSS;(document.head||document.documentElement).appendChild(s)}

  function przycisk(m,typ){
    if(!m||!m.f)return '';typ=typ||'1X2';
    var on=ma(m.f,typ),co=typ==='1X2'?'kurs':'ten kurs';
    return '<button type="button" class="alr-b'+(on?' on':'')+'" data-alr-f="'+esc(m.f)+'" data-alr-typ="'+esc(typ)+'" aria-pressed="'+on+'" title="Powiadomienie, gdy kurs u któregoś bukmachera się zmieni">'+IKO+'<span>'+(on?'Obserwujesz':'Obserwuj '+co)+'</span></button>';
  }
  function odswiez(root){
    (root||document).querySelectorAll('.alr-b[data-alr-f]').forEach(function(b){
      var on=ma(b.getAttribute('data-alr-f'),b.getAttribute('data-alr-typ')),typ=b.getAttribute('data-alr-typ');
      b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
      var s=b.querySelector('span');if(s)s.textContent=on?'Obserwujesz':'Obserwuj '+(typ==='1X2'?'kurs':'ten kurs');
    });
  }
  var tt=null;
  function toast(html,ms){css();var t=document.getElementById('alr-t');if(!t){t=document.createElement('div');t.id='alr-t';t.setAttribute('role','status');document.body.appendChild(t)}
    t.innerHTML=html;clearTimeout(tt);tt=setTimeout(function(){t.remove()},ms||5000)}
  function zamknij(){var d=document.getElementById('alr-dlg');if(d)d.remove()}
  function okno(html,onOk){
    css();zamknij();var d=document.createElement('div');d.id='alr-dlg';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
    d.innerHTML='<div class="bx">'+html+'</div>';document.body.appendChild(d);
    d.addEventListener('click',function(e){if(e.target===d||e.target.closest('.no'))zamknij();else if(e.target.closest('.ok')&&onOk)onOk(d)});
    d.addEventListener('keydown',function(e){if(e.key==='Escape')zamknij()});
    var f=d.querySelector('.ok,.no');if(f)f.focus();
  }
  function rpc(fn,body){return fetch(RPC+fn,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body||{})}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})}
  function b64(s){var p='='.repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/')),a=new Uint8Array(r.length);for(var i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a}
  function subskrypcja(nowa){
    return navigator.serviceWorker.register('/sw.js').then(function(){return navigator.serviceWorker.ready}).then(function(reg){
      return reg.pushManager.getSubscription().then(function(s){
        if(s||!nowa)return s;
        return reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(VAPID)});
      });
    });
  }
  function obserwuj(f,typ,prog,btn){
    if(btn)btn.disabled=true;
    return subskrypcja(true).then(function(s){
      var j=s.toJSON();
      return rpc('alr_obserwuj',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_f:f,p_typ:typ,p_prog:prog});
    }).then(function(r){
      if(!r||!r.ok)throw new Error((r&&r.blad)||'Nie udało się');
      ustaw(f,typ,true);odswiez();
      if(window.skRuch)window.skRuch('alert_wlacz',{typ:String(typ).slice(0,20),prog:Math.round(prog*100)});
      toast('Obserwujesz. Damy znać, gdy kurs zmieni się o '+Math.round(prog*100)+'% lub więcej. <a href="/alerty.html">Obserwowane kursy</a>',6000);
    }).catch(function(e){
      var m=String(e&&e.message||e);
      if(window.Notification&&Notification.permission==='denied')m='Powiadomienia są zablokowane w ustawieniach przeglądarki dla tej strony. Odblokuj je i spróbuj ponownie.';
      toast(esc(m),7000);
    }).then(function(){if(btn)btn.disabled=false});
  }
  function przestan(f,typ,btn){
    if(btn)btn.disabled=true;
    var done=function(){ustaw(f,typ,false);odswiez();toast('Nie obserwujesz już tego kursu.',3500);if(btn)btn.disabled=false};
    if(!wspiera()){done();return Promise.resolve()}
    return subskrypcja(false).then(function(s){if(!s)return;return rpc('alr_usun',{p_endpoint:s.endpoint,p_f:f,p_typ:typ})}).then(done,function(){if(btn)btn.disabled=false;toast('Nie udało się. Spróbuj za chwilę.',4000)});
  }
  function klik(btn){
    var f=btn.getAttribute('data-alr-f'),typ=btn.getAttribute('data-alr-typ')||'1X2';
    if(ma(f,typ))return przestan(f,typ,btn);
    if(!wspiera()){
      if(ios()&&!standalone())return okno('<h3>Powiadomienia na iPhonie</h3><p>Safari wysyła powiadomienia tylko ze stron dodanych do ekranu początkowego (iOS 16.4 lub nowszy):</p><ol><li>Stuknij <b>Udostępnij</b> (kwadrat ze strzałką).</li><li>Wybierz <b>Do ekranu początkowego</b>.</li><li>Otwórz SprawdźKurs z nowej ikony i stuknij <b>Obserwuj kurs</b> jeszcze raz.</li></ol><p class="mt">18+. Powiadomienia informują o zmianie kursu, nie są typami.</p><div class="rw"><button class="no">Rozumiem</button></div>');
      return okno('<h3>Ta przeglądarka nie obsługuje powiadomień</h3><p>Otwórz SprawdźKurs w Chrome, Edge, Firefox lub Safari na komputerze albo w Chrome na Androidzie.</p><div class="rw"><button class="no">Zamknij</button></div>');
    }
    var prog=+load(LSP,0.03)||0.03;
    if(Notification.permission==='granted'&&lista().length)return obserwuj(f,typ,prog,btn);
    okno('<h3>Obserwuj kurs</h3>'+
      '<p>Wyślemy powiadomienie, gdy kurs na ten mecz zmieni się u któregoś z 5 bukmacherów (STS, Fortuna, Superbet, Betclic, Betfan). W powiadomieniu zobaczysz zmianę i to, gdzie po podatku 12% wypłata jest teraz najwyższa.</p>'+
      '<label for="alr-p">Powiadom przy zmianie o</label><select id="alr-p"><option value="0.02">2% lub więcej</option><option value="0.03">3% lub więcej</option><option value="0.05">5% lub więcej</option><option value="0.1">10% lub więcej</option></select>'+
      '<p class="mt">Najwyżej jedno powiadomienie na mecz co 20 minut, do rozpoczęcia meczu. To informacja o kursach, nie typ ani zachęta do gry. Nie potrzebujesz konta ani e-maila: zapisujemy tylko adres powiadomień Twojej przeglądarki. Wyłączysz je jednym kliknięciem. <a href="/prywatnosc.html#powiadomienia">Prywatność</a>. 18+</p>'+
      '<div class="rw"><button class="no">Anuluj</button><button class="ok">Włącz powiadomienia</button></div>',
      function(d){var p=+d.querySelector('#alr-p').value||0.03;save(LSP,p);zamknij();
        Promise.resolve(Notification.permission==='granted'?'granted':Notification.requestPermission()).then(function(x){
          if(x!=='granted'){toast('Bez zgody na powiadomienia przeglądarka nie pozwoli ich wysłać. Możesz ją dać w ustawieniach strony.',7000);return}
          return obserwuj(f,typ,p,btn);
        });
      });
    var s=document.querySelector('#alr-p');if(s)s.value=String(prog===0.1?'0.1':prog);
  }
  var podpiete=false;
  function podepnij(){
    css();if(podpiete)return;podpiete=true;
    document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.alr-b[data-alr-f]');if(!b)return;e.preventDefault();e.stopPropagation();klik(b)},true);
  }
  window.ALR={przycisk:przycisk,podepnij:podepnij,odswiez:odswiez,wspiera:wspiera,
    _rpc:rpc,_subskrypcja:subskrypcja,_lista:lista,_ustaw:ustaw,_toast:toast};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',css);else css();
})();
