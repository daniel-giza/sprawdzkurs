/* SprawdźKurs: zapis na piątkowe zestawienie „Kursy na weekend po podatku” (szkic do akceptacji Daniela, 10.12.2026).
   Adres trafia na listę dopiero po kliknięciu „Potwierdzam” w mailu (podwójne potwierdzenie).
   Wysyłka i baza: funkcja Edge „zest” (supabase/functions/zest). Ten plik niczego nie zapisuje w przeglądarce. */
(function(){
  var URL_F='https://ovtdvigcacwtzvafujst.supabase.co/functions/v1/zest';
  var RE=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function post(b){return fetch(URL_F,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})
    .then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok&&!j.s)throw r.status;return j.s})})}
  function blok(id){ /* HTML formularza do wstawienia (np. pod wynikiem kuponu); id = przedrostek identyfikatorów */
    return '<div class="zf" id="'+id+'f" role="form" aria-label="Zapis na piątkowe zestawienie">'+
      '<label class="zl" for="'+id+'em">Twój e-mail</label><input class="zi" id="'+id+'em" type="email" autocomplete="email" inputmode="email" placeholder="np. jan@poczta.pl">'+
      '<label class="zc"><input type="checkbox" id="'+id+'z1"><span>Chcę dostawać od SprawdźKurs piątkowe zestawienie kursów e-mailem. Zgodę mogę wycofać w każdej chwili linkiem w mailu.</span></label>'+
      '<label class="zc"><input type="checkbox" id="'+id+'z2"><span>Mam ukończone 18 lat.</span></label>'+
      '<button class="zb" type="button">Zapisz mnie</button>'+
      '<p class="zn">Wyślemy mail z potwierdzeniem. <a href="/prywatnosc.html#zestawienie">Polityka prywatności</a></p>'+
      '<p class="zm" role="status" aria-live="polite"></p></div>';
    /* div, nie form: blok bywa wstawiany wewnątrz innego formularza strony */
  }
  function formularz(f,zrodlo){
    if(!f||f.dataset.zest)return;f.dataset.zest='1';
    var q=function(s){return f.querySelector(s)},em=q('input[type=email]'),ck=f.querySelectorAll('input[type=checkbox]'),btn=q('button'),msg=q('[role=status]');
    function m(c,t){msg.className=msg.className.replace(/\s*(ok|er)\b/g,'')+(c?' '+c:'');msg.textContent=t}
    function wyslij(e){if(e)e.preventDefault();var v=em.value.trim();
      if(!RE.test(v)){m('er','Wpisz poprawny adres e-mail.');em.focus();return}
      if(!ck[0].checked||!ck[1].checked){m('er','Zaznacz obie zgody, żeby się zapisać.');return}
      btn.disabled=true;m('','Zapisuję…');
      post({a:'zapisz',email:v,zrodlo:zrodlo,zgoda:true,wiek:true}).then(function(s){
        if(s==='wyslano'){window.skRuch&&skRuch('zapis_email_start',{gdzie:zrodlo});m('ok','Sprawdź skrzynkę: wysłaliśmy link do potwierdzenia. Bez kliknięcia nie wyślemy zestawienia.');em.disabled=true;ck.forEach(function(c){c.disabled=true})}
        else if(s==='juz'){m('ok','Ten adres jest już zapisany. Zestawienie przychodzi w piątki o 12:00.');}
        else if(s==='pozniej'){btn.disabled=false;m('er','Dużo zapisów naraz. Spróbuj za minutę.')}
        else {btn.disabled=false;m('er','Nie udało się zapisać. Spróbuj za chwilę.')}
      }).catch(function(){btn.disabled=false;m('er','Nie udało się zapisać. Spróbuj za chwilę.')});
    }
    if(f.tagName==='FORM')f.addEventListener('submit',wyslij);
    else{btn.addEventListener('click',function(){wyslij()});em.addEventListener('keydown',function(e){if(e.key==='Enter')wyslij(e)})}
  }
  window.ZEST={blok:blok,formularz:formularz,akcja:function(a,t){return post({a:a,t:t})}};
})();
