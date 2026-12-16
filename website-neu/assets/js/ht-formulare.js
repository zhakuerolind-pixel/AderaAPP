/* ==========================================================================
   ADERA – Haustechnik: Formulare (R33)
   Lädt erst, wenn man es braucht (site.js, htLade). Zeigt «Störung melden», «Wartung anmelden» und
   «Schnupperlehre anfragen» als Planblatt in einem Dialog, prüft und sendet die Anfrage im Kontakt
   (Planblatt mit Leitung als Fortschritt) und setzt danach den Stempel «Eingegangen».
   Gesendet wird an api/kontakt.php (Schnittstelle «Formulare»): firma, art, vorname, nachname, email,
   datenschutz, hp_adera, nachricht, thema, telefon, plz, ort, extra[…] und bei Störungen fotos[].
   Fotos verkleinert der Browser auf höchstens 2000 px (JPEG) und entfernt dabei EXIF und GPS.
   PLZ und Ort: amtliches Ortschaftenverzeichnis (swisstopo, Stand November 2026), Kantone Aargau und Zürich.
   ========================================================================== */
(function (W, D) {
  'use strict';

  var BODY = D.body;
  var PLZ_AG = '4303Kaiseraugst|4305Olsberg|4310Rheinfelden|4312Magden|4313Möhlin|4314Zeiningen|4315Zuzgen|4316Hellikon|4317Wegenstetten|4322Mumpf|4323Wallbach|4324Obermumpf|4325Schupfart|4332Stein AG|4333Münchwilen AG|4334Sisseln AG|4663Aarburg|4665Oftringen|4800Zofingen|4802Strengelbach|4803Vordemwald|4805Brittnau|4812Mühlethal|4813Uerkheim|4814Bottenwil|4852Rothrist|4853Murgenthal/Riken AG|4856Glashütten|5000Aarau|5004Aarau|5017Barmelweid~SO|5018Erlinsbach|5022Rombach|5023Biberstein|5024Küttigen|5025Asp|5026Densbüren|5027Herznach|5028Ueken|5032Aarau Rohr|5033Buchs AG|5034Suhr|5035Unterentfelden|5036Oberentfelden|5037Muhen|5040Schöftland|5042Hirschthal|5043Holziken|5044Schlossrued|5046Schmiedrued/Walde AG|5053Staffelbach/Wittwil|5054Kirchleerau/Moosleerau|5056Attelwil|5057Reitnau|5058Wiliberg|5062Oberhof|5063Wölflinswil|5064Wittnau|5070Frick|5072Oeschgen|5073Gipf-Oberfrick|5074Eiken|5075Hornussen|5076Bözen|5077Elfingen|5078Effingen|5079Zeihen|5080Laufenburg|5082Kaisten|5083Ittenthal|5084Rheinsulz|5085Sulz AG|5102Rupperswil|5103Wildegg/Möriken AG|5105Auenstein|5106Veltheim AG|5107Schinznach Dorf|5108Oberflachs|5112Thalheim AG|5113Holderbank AG|5116Schinznach Bad|5200Brugg AG|5210Windisch|5212Hausen AG|5213Villnachern|5222Umiken|5223Riniken|5225Bözberg|5233Stilli|5234Villigen|5235Rüfenach AG|5236Remigen|5237Mönthal|5242Birr/Lupfig|5243Mülligen|5244Birrhard|5245Habsburg|5246Scherz|5272Gansingen|5273Oberhofen AG|5274Mettau|5275Etzgen|5276Wil AG|5277Hottwil|5300Turgi|5301Siggenthal Station|5303Würenlingen|5304Endingen|5305Unterendingen|5306Tegerfelden|5312Döttingen|5313Klingnau|5314Kleindöttingen|5315Böttstein|5316Leuggern|5317Hettenschwil|5318Mandach|5322Koblenz|5323Rietheim|5324Full-Reuenthal|5325Leibstadt|5326Schwaderloch|5330Bad Zurzach|5332Rekingen AG|5333Baldingen|5334Böbikon|5400Baden|5404Baden|5405Dättwil AG|5406Rütihof|5408Ennetbaden|5412Gebenstorf/Vogelsang AG|5413Birmenstorf AG|5415Nussbaumen AG/Hertenstein AG/Rieden AG|5416Kirchdorf AG|5417Untersiggenthal|5420Ehrendingen|5423Freienwil|5425Schneisingen|5426Lengnau AG|5430Wettingen|5432Neuenhof|5436Würenlos|5442Fislisbach|5443Niederrohrdorf|5444Künten|5445Eggenwil|5452Oberrohrdorf|5453Remetschwil|5454Bellikon|5462Siglistorf|5463Wislikofen|5464Rümikon AG|5465Mellikon|5466Kaiserstuhl AG|5467Fisibach|5502Hunzenschwil|5503Schafisheim|5504Othmarsingen|5505Brunegg|5506Mägenwil|5507Mellingen|5512Wohlenschwil|5522Tägerig|5524Niederwil AG/Nesselnbach|5525Fischbach-Göslikon|5600Lenzburg/Ammerswil AG|5603Staufen|5604Hendschiken|5605Dottikon|5606Dintikon|5607Hägglingen|5608Stetten AG|5610Wohlen AG|5611Anglikon|5612Villmergen|5613Hilfikon|5614Sarmenstorf|5615Fahrwangen|5616Meisterschwanden|5617Tennwil|5618Bettwil|5619Büttikon AG/Uezwil|5620Bremgarten AG|5621Zufikon|5622Waltenschwil|5623Boswil|5624Bünzen/Waldhäusern AG|5625Kallern|5626Hermetschwil-Staffeln|5627Besenbüren|5628Aristau|5630Muri AG|5632Buttwil|5634Merenschwand|5636Benzenschwil|5637Beinwil (Freiamt)/Geltwil|5642Mühlau|5643Sins/Alikon/Meienberg|5644Auw|5645Aettenschwil/Fenkrieden|5646Abtwil AG|5647Oberrüti|5702Niederlenz|5703Seon|5704Egliswil|5705Hallwil|5706Boniswil|5707Seengen|5708Birrwil|5712Beinwil am See|5722Gränichen|5723Teufenthal AG|5724Dürrenäsch|5725Leutwil|5726Unterkulm|5727Oberkulm|5728Gontenschwil|5732Zetzwil|5733Leimbach AG|5734Reinach AG|5736Burg AG|5737Menziken|5742Kölliken|5745Safenwil|6042Dietwil|8109Kloster Fahr|8905Islisberg/Arni AG|8916Jonen|8917Oberlunkhofen|8918Unterlunkhofen|8919Rottenschwil|8956Killwangen|8957Spreitenbach|8962Bergdietikon|8964Rudolfstetten|8965Berikon|8966Oberwil-Lieli|8967Widen';
  var PLZ_ZH = '8001Zürich|8002Zürich|8003Zürich|8004Zürich|8005Zürich|8006Zürich|8008Zürich|8032Zürich|8037Zürich|8038Zürich|8041Zürich|8044Zürich/Gockhausen|8045Zürich|8046Zürich|8047Zürich|8048Zürich|8049Zürich|8050Zürich|8051Zürich|8052Zürich|8053Zürich|8055Zürich|8057Zürich|8064Zürich|8102Oberengstringen|8103Unterengstringen|8104Weiningen ZH|8105Regensdorf/Watt|8106Adlikon b. Regensdorf|8107Buchs ZH|8108Dällikon|8112Otelfingen|8113Boppelsen|8114Dänikon ZH|8115Hüttikon|8117Fällanden|8118Pfaffhausen|8121Benglen|8122Binz|8123Ebmatingen|8124Maur|8125Zollikerberg|8126Zumikon|8127Forch|8132Egg b. Zürich/Hinteregg|8133Esslingen|8134Adliswil|8135Langnau am Albis/Sihlbrugg Station/Sihlwald|8136Gattikon|8142Uitikon Waldegg|8143Stallikon/Uetliberg|8152Glattbrugg/Opfikon/Glattpark (Opfikon)|8153Rümlang|8154Oberglatt ZH|8155Niederhasli/Nassenwil|8156Oberhasli|8157Dielsdorf|8158Regensberg|8162Steinmaur/Sünikon|8164Bachs|8165Schöfflisdorf/Oberweningen/Schleinikon|8166Niederweningen|8172Niederglatt ZH|8173Neerach|8174Stadel b. Niederglatt|8175Windlach|8180Bülach|8181Höri|8182Hochfelden|8184Bachenbülach|8185Winkel|8187Weiach|8192Glattfelden/Zweidlen|8193Eglisau|8194Hüntwangen|8195Wasterkingen|8196Wil ZH|8197Rafz|8245Feuerthalen|8246Langwiesen|8247Flurlingen|8248Uhwiesen|8302Kloten|8303Bassersdorf|8304Wallisellen|8305Dietlikon|8306Brüttisellen|8307Effretikon/Ottikon b. Kemptthal|8308Illnau/Agasul|8309Nürensdorf|8310Kemptthal/Grafstal|8311Brütten|8312Winterberg ZH|8314Kyburg|8315Lindau|8317Tagelswangen|8320Fehraltorf|8322Madetswil/Gündisau|8330Pfäffikon ZH|8331Auslikon|8332Russikon/Rumlikon|8335Hittnau|8340Hinwil|8342Wernetshausen|8344Bäretswil|8345Adetswil|8352Elsau/Ricketwil (Winterthur)|8353Elgg|8354Hofstetten ZH/Dickbuch|8400Winterthur|8404Winterthur/Reutlingen (Winterthur)/Stadel (Winterthur)|8405Winterthur|8406Winterthur|8408Winterthur|8409Winterthur|8412Aesch (Neftenbach)/Riet (Neftenbach)/Hünikon (Neftenbach)|8413Neftenbach|8414Buch am Irchel|8415Berg am Irchel/Gräslikon|8416Flaach|8418Schlatt ZH|8421Dättlikon|8422Pfungen|8424Embrach|8425Oberembrach|8426Lufingen|8427Freienstein/Rorbas|8428Teufen ZH|8442Hettlingen|8444Henggart|8447Dachsen|8450Andelfingen|8451Kleinandelfingen|8452Adlikon b. Andelfingen|8453Alten|8457Humlikon|8458Dorf|8459Volken|8460Marthalen|8461Oerlingen|8462Rheinau|8463Benken ZH|8464Ellikon am Rhein|8465Rudolfingen/Wildensbuch|8466Trüllikon|8467Truttikon|8468Waltalingen/Guntalingen|8471Rutschwil (Dägerlen)/Dägerlen/Oberwil (Dägerlen)/Berg (Dägerlen)/Bänk (Dägerlen)|8472Seuzach/Unterohringen/Oberohringen|8474Dinhard|8475Ossingen|8476Unterstammheim|8477Oberstammheim|8478Thalheim an der Thur|8479Altikon|8482Sennhof (Winterthur)|8483Kollbrunn|8484Weisslingen/Neschwil/Theilingen|8486Rikon im Tösstal|8487Zell ZH/Rämismühle|8488Turbenthal|8489Wildberg/Schalchen/Ehrikon|8492Wila|8493Saland|8494Bauma|8495Schmidrüti~TG|8496Steg im Tösstal|8497Fischenthal|8498Gibswil|8499Sternenberg~TG|8523Hagenbuch ZH|8542Wiesendangen|8543Bertschikon/Gundetswil/Kefikon ZH|8544Attikon|8545Rickenbach ZH/Rickenbach Sulz|8548Ellikon an der Thur|8600Dübendorf|8602Wangen b. Dübendorf|8603Schwerzenbach|8604Volketswil|8605Gutenswil|8606Nänikon/Greifensee|8607Aathal-Seegräben|8608Bubikon|8610Uster|8614Bertschikon (Gossau ZH)/Sulzbach|8615Wermatswil/Freudwil|8616Riedikon|8617Mönchaltorf|8618Oetwil am See|8620Wetzikon ZH|8623Wetzikon ZH|8624Grüt (Gossau ZH)|8625Gossau ZH|8626Ottikon (Gossau ZH)|8627Grüningen|8630Rüti ZH|8632Tann|8633Wolfhausen|8634Hombrechtikon|8635Dürnten|8636Wald ZH|8637Laupen ZH|8700Küsnacht ZH|8702Zollikon|8703Erlenbach ZH|8704Herrliberg|8706Meilen|8707Uetikon am See|8708Männedorf|8712Stäfa|8713Uerikon|8714Feldbach|8800Thalwil|8802Kilchberg ZH|8803Rüschlikon|8804Au ZH|8805Richterswil|8810Horgen|8815Horgenberg|8816Hirzel|8820Wädenswil|8824Schönenberg ZH|8825Hütten|8833Samstagern|8902Urdorf|8903Birmensdorf ZH|8904Aesch ZH|8906Bonstetten|8907Wettswil|8908Hedingen|8909Zwillikon|8910Affoltern am Albis|8911Rifferswil|8912Obfelden|8913Ottenbach|8914Aeugst am Albis/Aeugstertal|8915Hausen am Albis|8925Ebertswil|8926Kappel am Albis/Hauptikon/Uerzlikon|8932Mettmenstetten|8933Maschwanden|8934Knonau|8942Oberrieden|8951Fahrweid|8952Schlieren|8953Dietikon|8954Geroldswil|8955Oetwil an der Limmat';
  var MONAT = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

  /* ---------- Hilfen ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function trim(v) { return String(v == null ? '' : v).trim(); }
  var nr = 0;
  function neueId(p) { nr += 1; return 'htf-' + p + '-' + nr; }
  function zeitText(d) {
    d = d || new Date();
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + ' · ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function ruhig() { return !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  /* ---------- PLZ: Ort und Kanton ---------- */
  var PLZ = null;
  function plzKarte() {
    if (PLZ) return PLZ;
    PLZ = {};
    [['AG', PLZ_AG], ['ZH', PLZ_ZH]].forEach(function (x) {
      x[1].split('|').forEach(function (e) {
        var m = /^(\d{4})([^~]+)(?:~(.+))?$/.exec(e);
        if (m) PLZ[m[1]] = { kanton: x[0], orte: m[2].split('/'), teils: m[3] || '' };
      });
    });
    return PLZ;
  }
  /* null: keine vierstellige PLZ. Sonst Kanton («AG», «ZH» oder leer, wenn ausserhalb) und Orte. */
  function plz(p) {
    p = String(p || '').replace(/\D/g, '');
    if (p.length !== 4) return null;
    return plzKarte()[p] || { kanton: '', orte: [], teils: '' };
  }
  /* Ort aus der PLZ vorschlagen. Was man selber schreibt, bleibt. Mehrere Orte: Auswahlliste. */
  function plzVerbinden(feldPlz, feldOrt) {
    if (!feldPlz || !feldOrt || feldPlz.hasAttribute('data-plz-an')) return;
    feldPlz.setAttribute('data-plz-an', '');
    var dl = D.createElement('datalist');
    dl.id = neueId('orte');
    feldOrt.parentNode.appendChild(dl);
    feldOrt.setAttribute('list', dl.id);
    feldPlz.addEventListener('input', function () {
      var i = plz(feldPlz.value), auto = feldOrt.getAttribute('data-auto');
      dl.innerHTML = i ? i.orte.map(function (o) { return '<option value="' + esc(o) + '">'; }).join('') : '';
      if (!i || !i.orte.length) return;
      if (!trim(feldOrt.value) || feldOrt.value === auto) {
        feldOrt.value = i.orte[0];
        feldOrt.setAttribute('data-auto', i.orte[0]);
        feldOrt.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  }

  /* ---------- Bausteine ---------- */
  function feld(name, label, o) {
    o = o || {};
    var i = neueId(name), a = (o.pflicht ? ' required' : '') + (o.auto ? ' autocomplete="' + o.auto + '"' : '') + (o.platz ? ' placeholder="' + esc(o.platz) + '"' : '') +
      (o.modus ? ' inputmode="' + o.modus + '"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.muster ? ' pattern="' + o.muster + '"' : '');
    var el = o.typ === 'textarea' ? '<textarea id="' + i + '" name="' + name + '"' + a + '></textarea>'
      : o.typ === 'select' ? '<select id="' + i + '" name="' + name + '"' + a + '>' + o.optionen + '</select>'
      : '<input id="' + i + '" name="' + name + '"' + (o.typ ? ' type="' + o.typ + '"' : '') + a + '>';
    return '<div class="field' + (o.voll ? ' form__full' : '') + (o.klein ? ' field--klein' : '') + '"><label for="' + i + '">' + esc(label) + (o.pflicht ? '*' : '') +
      (o.hinweis ? ' <small>' + esc(o.hinweis) + '</small>' : '') + '</label>' + el + '</div>';
  }
  /* Kacheln: Auswahl als Plansymbole. o.mehrere: Häkchen statt Punkt. */
  function kacheln(name, nrText, titel, optionen, o) {
    o = o || {};
    return '<fieldset class="htd__gruppe" data-gruppe="' + name + '"' + (o.pflicht ? ' data-pflicht' : '') + '>' +
      '<legend><b>' + nrText + '</b>' + esc(titel) + (o.pflicht ? '*' : '') + (o.hinweis ? ' <small>' + esc(o.hinweis) + '</small>' : '') + '</legend>' +
      '<div class="htd__kacheln' + (o.art ? ' htd__kacheln--' + o.art : '') + '">' + optionen.map(function (x) {
        return '<label class="htd__kachel' + (x.klasse ? ' ' + x.klasse : '') + '"><input type="' + (o.mehrere ? 'checkbox' : 'radio') + '" name="' + name + '" value="' + esc(x.wert) + '">' +
          (x.sym || '') + '<span class="htd__kachel-t">' + esc(x.text) + '</span>' + (x.kurz ? '<span class="htd__kurz">' + esc(x.kurz) + '</span>' : '') + '</label>';
      }).join('') + '</div></fieldset>';
  }
  function abschnitt(nrText, titel, inhalt, o) {
    o = o || {};
    return '<fieldset class="htd__abschnitt"><legend><b>' + nrText + '</b>' + esc(titel) + (o.hinweis ? ' <small>' + esc(o.hinweis) + '</small>' : '') + '</legend>' +
      '<div class="form__grid">' + inhalt + '</div></fieldset>';
  }
  function dsg() {
    var i = neueId('dsg');
    return '<div class="check htd__dsg"><input id="' + i + '" type="checkbox" name="datenschutz" value="ja" required><label for="' + i + '">Ich habe die ' +
      '<a href="datenschutz.html#kontaktformular" target="_blank" rel="noopener">Datenschutzerklärung<span class="sr"> (öffnet in neuem Fenster)</span></a> gelesen.*</label></div>';
  }
  function hp() {
    var i = neueId('hp');
    return '<div class="hp" aria-hidden="true"><label for="' + i + '">Bitte leer lassen</label><input id="' + i + '" name="hp_adera" tabindex="-1" autocomplete="off"></div>';
  }
  function fuss(knopf) {
    return '<div class="form__foot"><button class="btn" type="submit"><span class="htd__senden-t">' + esc(knopf) + '</span>' +
      '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12h15M13.5 6l6 6-6 6"/></svg></button><span class="soft">*Pflichtfelder</span></div>' +
      '<p class="form__msg" role="status" hidden></p>';
  }
  function stempelHtml(text) { return '<div class="ht-stempel" aria-hidden="true" hidden><b>' + esc(text || 'Eingegangen') + '</b><span data-stempel-zeit></span></div>'; }
  /* Linienmuster wie in den Plänen (Farben aus gestaltung.css, --pz-*) */
  function linien(a) {
    var L = {
      hvl: '<path class="htl htl--hvl" d="M2 6h36"/><path class="htl htl--hrl" d="M2 14h36"/>',
      pwh: '<path class="htl htl--pwh" d="M2 10h36"/>',
      pwc: '<path class="htl htl--pwc" d="M2 10h36"/>',
      was: '<path class="htl htl--was" d="M2 10h36"/>',
      zul: '<path class="htl htl--zul" d="M2 6h36"/><path class="htl htl--abl" d="M2 14h36"/>'
    };
    return '<svg class="htd__linie" viewBox="0 0 40 20" aria-hidden="true" focusable="false">' + (L[a] || '') + '</svg>';
  }

  /* ---------- Prüfen ---------- */
  var MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function fehler(el, text) {
    var box = el.closest('.field, .check, .htd__gruppe');
    if (!box) return;
    var p = box.querySelector('.field__fehler'), ziel = box.classList.contains('htd__gruppe') ? box : el;
    box.classList.toggle('is-error', !!text);
    if (text) {
      if (!p) { p = D.createElement('p'); p.className = 'field__fehler'; p.id = neueId('fehler'); box.appendChild(p); }
      p.textContent = text;
      if (ziel === el) el.setAttribute('aria-invalid', 'true');
      ziel.setAttribute('aria-describedby', p.id);
    } else {
      if (p) p.parentNode.removeChild(p);
      el.removeAttribute('aria-invalid');
      ziel.removeAttribute('aria-describedby');
    }
  }
  function korrigiert(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var g = t.closest('.htd__gruppe');
    if (g && g.classList.contains('is-error')) fehler(g.querySelector('input'), '');
    else if (t.closest('.field, .check')) fehler(t, '');
    /* alles korrigiert: «Bitte prüfen Sie die markierten Felder» verschwindet (andere Meldungen bleiben) */
    var form = t.closest('form'), msg = form && form.querySelector('.form__msg[data-pruefen]');
    if (msg && !msg.hidden && !form.querySelector('.is-error')) msg.hidden = true;
  }
  /* Gibt das erste falsche Feld zurück (und markiert alle) oder null. du: Texte in der Du-Form. */
  function pruefen(form, du) {
    var erstes = null;
    [].forEach.call(form.querySelectorAll('[data-pflicht]'), function (g) {
      var leer = !g.querySelector('input:checked'), el = g.querySelector('input');
      fehler(el, leer ? (du ? 'Bitte wähl etwas aus.' : 'Bitte wählen Sie etwas aus.') : '');
      if (leer && !erstes) erstes = el;
    });
    [].forEach.call(form.querySelectorAll('input[required], textarea[required], select[required]'), function (el) {
      if (el.closest('[data-pflicht]')) return;
      var v = trim(el.value), leer = el.type === 'checkbox' ? !el.checked : !v;
      var falsch = !leer && ((el.type === 'email' && !MAIL.test(v)) || (el.getAttribute('data-plz') !== null && !/^\d{4}$/.test(v)));
      var text = leer ? (el.type === 'checkbox' ? (du ? 'Bitte bestätige, dass du die Datenschutzerklärung gelesen hast.' : 'Bitte bestätigen Sie, dass Sie die Datenschutzerklärung gelesen haben.') : (du ? 'Bitte ausfüllen.' : 'Bitte ausfüllen.'))
        : falsch ? (el.type === 'email' ? (du ? 'Bitte prüf deine E-Mail-Adresse, zum Beispiel name@beispiel.ch.' : 'Bitte prüfen Sie die E-Mail-Adresse, zum Beispiel name@beispiel.ch.') : 'Bitte eine vierstellige PLZ eingeben.') : '';
      fehler(el, text);
      if (text && !erstes) erstes = el;
    });
    return erstes;
  }
  function holen(el, block) {
    var box = el.closest('.field, .check, .htd__gruppe') || el;
    el.focus({ preventScroll: true });
    box.scrollIntoView({ block: block || 'center', behavior: ruhig() ? 'auto' : 'smooth' });
  }
  function melden(form, art, html, holenJa) {
    var msg = form.querySelector('.form__msg');
    if (!msg) return;
    msg.hidden = false; msg.className = 'form__msg is-' + art; msg.innerHTML = html;
    if (art === 'err' && /markierten Felder/.test(html)) msg.setAttribute('data-pruefen', ''); else msg.removeAttribute('data-pruefen');
    if (!holenJa) return;
    var r = msg.getBoundingClientRect(), h = W.innerHeight || D.documentElement.clientHeight;
    if (r.top < 0 || r.bottom > h) msg.scrollIntoView({ block: 'center', behavior: ruhig() ? 'auto' : 'smooth' });
  }

  /* ---------- Senden ---------- */
  function wert(form, n) { var el = form.elements[n]; return el && el.value !== undefined ? trim(el.value) : ''; }
  function gewaehlt(form, n) { return [].filter.call(form.querySelectorAll('input[name="' + n + '"]'), function (i) { return i.checked; }).map(function (i) { return i.value; }); }
  /* d: { art, thema, felder: {vorname, nachname, email, telefon, plz, ort, nachricht}, extra: [[Bezeichnung, Wert]], fotos: [Blob] }
     Antwort: { ok, vorschau, error } */
  function abschicken(form, d, ctx) {
    if (ctx.vorschau) return Promise.resolve({ ok: true, vorschau: true });
    var fd = new FormData(), btn = form.querySelector('[type=submit]');
    fd.append('firma', 'haustechnik');
    fd.append('art', d.art);
    ['vorname', 'nachname', 'email', 'telefon', 'plz', 'ort', 'nachricht'].forEach(function (n) { if (d.felder[n]) fd.append(n, d.felder[n]); });
    fd.append('datenschutz', 'ja');
    fd.append('hp_adera', wert(form, 'hp_adera'));
    if (d.thema) fd.append('thema', d.thema.slice(0, 100));
    (d.extra || []).filter(function (x) { return trim(x[1]); }).slice(0, 30).forEach(function (x) {
      fd.append('extra[' + String(x[0]).slice(0, 60) + ']', String(x[1]).slice(0, 1000));
    });
    (d.fotos || []).slice(0, 3).forEach(function (b, i) { fd.append('fotos[]', b, 'foto-' + (i + 1) + '.jpg'); });
    if (btn) { btn.disabled = true; btn.classList.add('is-laeuft'); }
    return fetch('api/kontakt.php', { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .catch(function () { return { ok: false }; })
      .then(function (j) { if (btn) { btn.disabled = false; btn.classList.remove('is-laeuft'); } return j || { ok: false }; });
  }
  /* Ging nicht: Grund, E-Mail mit allen Angaben und Telefon */
  var FELDNAME = { vorname: 'Vorname', nachname: 'Nachname', email: 'E-Mail', telefon: 'Telefon', plz: 'PLZ', ort: 'Ort', nachricht: 'Nachricht' };
  function notweg(form, d, ctx, grund) {
    var f = ctx.co.firma, z = [];
    if (d.thema) z.push('Thema: ' + d.thema);
    (d.extra || []).forEach(function (x) { if (trim(x[1])) z.push(x[0] + ': ' + x[1]); });
    ['nachricht', 'vorname', 'nachname', 'email', 'telefon', 'plz', 'ort'].forEach(function (n) { if (d.felder[n]) z.push(FELDNAME[n] + ': ' + d.felder[n]); });
    if (d.fotos && d.fotos.length) z.push('', 'Fotos bitte an diese E-Mail anhängen.');
    var href = 'mailto:' + f.email + '?subject=' + encodeURIComponent(d.betreff || 'Anfrage') + '&body=' + encodeURIComponent(z.join('\n'));
    var tel = '<a href="' + ctx.tel(f.telefon) + '">' + esc(f.telefon).replace(/ /g, '&nbsp;') + '</a>';
    var text = esc(grund || 'Das konnte nicht gesendet werden.'), mitTel = text.indexOf(esc(f.telefon)) > -1;
    if (mitTel) text = text.split(esc(f.telefon)).join(tel);
    melden(form, 'err', text + ' Sie können uns auch direkt schreiben: <a href="' + esc(href) + '">E-Mail an ' + esc(f.email) + '</a>' + (mitTel ? '.' : ' oder anrufen: ' + tel + '.'), true);
  }
  function stempel(el, an) {
    if (!el) return;
    var z = el.querySelector('[data-stempel-zeit]');
    if (z) z.textContent = zeitText();
    el.hidden = !an;
    el.classList.remove('is-da');
    if (an) { void el.offsetWidth; el.classList.add('is-da'); }
  }

  /* ---------- Fotos: verkleinern, EXIF und GPS weg ---------- */
  var FOTO_MAX = 2000;
  function verkleinern(file) {
    return new Promise(function (ok, nein) {
      function malen(quelle, w, h, fertig) {
        var s = Math.min(1, FOTO_MAX / Math.max(w, h)), c = D.createElement('canvas');
        c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(quelle, 0, 0, c.width, c.height);
        if (fertig) fertig();
        c.toBlob(function (b) { if (b) ok(b); else nein(new Error('leer')); }, 'image/jpeg', 0.85);
      }
      function perBild() {
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () { malen(img, img.naturalWidth, img.naturalHeight, function () { URL.revokeObjectURL(url); }); };
        img.onerror = function () { URL.revokeObjectURL(url); nein(new Error('bild')); };
        img.src = url;
      }
      if (W.createImageBitmap) {
        W.createImageBitmap(file, { imageOrientation: 'from-image' })
          .then(function (bm) { malen(bm, bm.width, bm.height, function () { if (bm.close) bm.close(); }); })
          .catch(perBild);
      } else perBild();
    });
  }
  /* Fotos-Feld: höchstens 3, mit Vorschau und Entfernen. Gibt ein Objekt mit liste() zurück. */
  function fotoFeld(box, form) {
    var input = box.querySelector('input[type=file]'), raster = box.querySelector('.htd__fotos'), knopf = box.querySelector('.htd__foto-neu');
    var info = box.querySelector('.htd__foto-info'), L = [];
    function zeigen() {
      raster.innerHTML = L.map(function (x, i) {
        return '<li class="htd__foto' + (x.blob ? '' : ' is-laeuft') + '">' + (x.url ? '<img src="' + x.url + '" alt="Foto ' + (i + 1) + '">' : '<span>Wird verkleinert …</span>') +
          '<button type="button" class="htd__foto-weg" data-foto="' + i + '"><span class="sr">Foto ' + (i + 1) + ' entfernen</span>' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></li>';
      }).join('');
      knopf.hidden = L.length >= 3;
      info.textContent = L.length ? L.length + ' von 3 Fotos' : '';
    }
    input.addEventListener('change', function () {
      var neu = [].slice.call(input.files || []).slice(0, 3 - L.length);
      input.value = '';
      neu.forEach(function (file) {
        var x = { blob: null, url: '' };
        L.push(x);
        verkleinern(file).then(function (b) { x.blob = b; x.url = URL.createObjectURL(b); zeigen(); })
          .catch(function () {
            L.splice(L.indexOf(x), 1); zeigen();
            info.textContent = 'Dieses Foto kann der Browser nicht lesen. Bitte als JPG oder PNG wählen.';
          });
      });
      zeigen();
    });
    raster.addEventListener('click', function (e) {
      var b = e.target.closest('[data-foto]');
      if (!b) return;
      var x = L.splice(+b.getAttribute('data-foto'), 1)[0];
      if (x && x.url) URL.revokeObjectURL(x.url);
      zeigen();
      knopf.focus();
    });
    return {
      liste: function () { return L.filter(function (x) { return x.blob; }).map(function (x) { return x.blob; }); },
      laeuft: function () { return L.some(function (x) { return !x.blob; }); },
      leeren: function () { L.forEach(function (x) { if (x.url) URL.revokeObjectURL(x.url); }); L = []; zeigen(); }
    };
  }

  /* ---------- Dialoge ---------- */
  function wochen(n) {
    var h = new Date(), d = new Date(h.getFullYear(), h.getMonth(), h.getDate()), out = [], i;
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 7);   /* Montag der nächsten Woche */
    for (i = 0; i < n; i++) {
      var mo = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i * 7), fr = new Date(mo.getFullYear(), mo.getMonth(), mo.getDate() + 4);
      var t = new Date(Date.UTC(mo.getFullYear(), mo.getMonth(), mo.getDate())), tag = t.getUTCDay() || 7;
      t.setUTCDate(t.getUTCDate() + 4 - tag);
      var kw = Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
      var von = mo.getMonth() === fr.getMonth() ? mo.getDate() + '.' : mo.getDate() + '. ' + MONAT[mo.getMonth()] + (mo.getFullYear() !== fr.getFullYear() ? ' ' + mo.getFullYear() : '');
      out.push('KW ' + kw + ' · ' + von + '–' + fr.getDate() + '. ' + MONAT[fr.getMonth()] + ' ' + fr.getFullYear());
    }
    return out;
  }
  function monate(n) {
    var h = new Date(), out = [], i, d;
    for (i = 1; i <= n; i++) { d = new Date(h.getFullYear(), h.getMonth() + i, 1); out.push(MONAT[d.getMonth()] + ' ' + d.getFullYear()); }
    return out;
  }
  var BETROFFEN = [
    { wert: 'Heizung', text: 'Heizung', kurz: 'HVL · HRL', a: 'hvl' },
    { wert: 'Warmwasser', text: 'Warmwasser', kurz: 'PWH', a: 'pwh' },
    { wert: 'Wasser oder Leitung', text: 'Wasser oder Leitung', kurz: 'PWC', a: 'pwc' },
    { wert: 'Abwasser oder Verstopfung', text: 'Abwasser oder Verstopfung', kurz: 'WAS', a: 'was' },
    { wert: 'Lüftung', text: 'Lüftung', kurz: 'ZUL · ABL', a: 'zul' }
  ];
  function kurzAnlage(t) { return /wärmepumpe/i.test(t) ? 'WP' : /lüft/i.test(t) ? 'KWL' : /heiz/i.test(t) ? 'HZG' : ''; }
  function symBeruf(t) { return /sanit/i.test(t) ? 's' : /heiz/i.test(t) ? 'h' : /lüft/i.test(t) ? 'l' : ''; }

  var ARTEN = {
    stoerung: {
      nr: 'S-01', knopf: 'Störung senden', betreff: 'Störung',
      danke: 'Danke. Ihre Meldung ist bei uns angekommen. Wir melden uns so bald wie möglich.',
      inhalt: function (ctx, T) {
        var f = ctx.co.firma, sofort = trim(T.sofort);
        return (sofort ? '<a class="htd__notruf" href="' + ctx.tel(f.telefon) + '"><span>' + esc(sofort) + '</span><b>' + ctx.icon('phone') + esc(f.telefon) + '</b></a>' : '') +
          kacheln('betroffen', '01', 'Was ist betroffen?', BETROFFEN.map(function (x) { return { wert: x.wert, text: x.text, kurz: x.kurz, sym: linien(x.a) }; }), { pflicht: 1, mehrere: 1, hinweis: 'Mehrere möglich', art: 'linien' }) +
          kacheln('dringlichkeit', '02', 'Wie dringend ist es?', [{ wert: 'Heute noch', text: 'Heute noch' }, { wert: 'In den nächsten Tagen', text: 'In den nächsten Tagen' }, { wert: 'Nicht dringend', text: 'Nicht dringend' }], { pflicht: 1, art: 'zeile' }) +
          '<p class="htd__dringend" data-dringend hidden>Am schnellsten geht es am Telefon: <a href="' + ctx.tel(f.telefon) + '">' + esc(f.telefon).replace(/ /g, '&nbsp;') + '</a></p>' +
          abschnitt('03', 'Was ist passiert?', feld('nachricht', 'Beschreibung', { typ: 'textarea', voll: 1, platz: 'Zum Beispiel: Heizung bleibt kalt, Anzeige am Gerät, seit wann' }) +
            '<div class="htd__fotofeld form__full"><p class="htd__foto-k">Fotos <small>bis 3, zum Beispiel die Anzeige am Gerät oder die undichte Stelle</small></p>' +
            '<ul class="htd__fotos"></ul><label class="btn btn--ghost btn--sm htd__foto-neu">' + ctx.htIcon('kamera') + 'Foto hinzufügen' +
            '<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple class="sr"></label>' +
            '<p class="htd__foto-info" role="status"></p><p class="htd__foto-hw">Die Fotos werden vor dem Senden verkleinert, Standortdaten werden entfernt.</p></div>') +
          abschnitt('04', 'Wo?', feld('adresse', 'Strasse und Nr.', { pflicht: 1, voll: 1, auto: 'street-address' }) +
            feld('plz', 'PLZ', { pflicht: 1, auto: 'postal-code', modus: 'numeric', max: 4, klein: 1 }) + feld('ort', 'Ort', { pflicht: 1, auto: 'address-level2' })) +
          abschnitt('05', 'Wer meldet?', feld('vorname', 'Vorname', { pflicht: 1, auto: 'given-name' }) + feld('nachname', 'Nachname', { pflicht: 1, auto: 'family-name' }) +
            feld('telefon', 'Telefon', { pflicht: 1, typ: 'tel', auto: 'tel', hinweis: 'für Rückfragen' }) + feld('email', 'E-Mail', { pflicht: 1, typ: 'email', auto: 'email' }));
      },
      daten: function (form, felder) {
        var b = gewaehlt(form, 'betroffen');
        return { art: 'stoerung', thema: 'Störung: ' + b.join(', '),
          extra: [['Betroffen', b.join(', ')], ['Dringlichkeit', gewaehlt(form, 'dringlichkeit').join('')], ['Adresse', wert(form, 'adresse')]] };
      }
    },
    wartung: {
      nr: 'W-01', knopf: 'Wartung anmelden', betreff: 'Wartung',
      danke: 'Danke. Ihre Anmeldung ist bei uns angekommen. Wir melden uns mit einem Terminvorschlag.',
      inhalt: function (ctx, T) {
        var A = ctx.lines(T.anlagen);
        return kacheln('anlage', '01', 'Welche Anlage?', A.map(function (t) { return { wert: t, text: t, kurz: kurzAnlage(t) }; }), { pflicht: 1, mehrere: 1, hinweis: 'Mehrere möglich', art: 'anlage' }) +
          abschnitt('02', 'Zur Anlage', feld('baujahr', 'Baujahr der Anlage', { modus: 'numeric', max: 4, klein: 1, hinweis: 'falls bekannt' }) +
            feld('hinweis', 'Hersteller oder Typ', { hinweis: 'falls bekannt' })) +
          abschnitt('03', 'Wo?', feld('adresse', 'Strasse und Nr.', { pflicht: 1, voll: 1, auto: 'street-address' }) +
            feld('plz', 'PLZ', { pflicht: 1, auto: 'postal-code', modus: 'numeric', max: 4, klein: 1 }) + feld('ort', 'Ort', { pflicht: 1, auto: 'address-level2' })) +
          kacheln('zeitraum', '04', 'Wann passt es Ihnen?', monate(6).concat(['Möglichst bald']).map(function (t) { return { wert: t, text: t }; }), { mehrere: 1, hinweis: 'Mehrere möglich', art: 'chips' }) +
          abschnitt('05', 'Kontakt', feld('vorname', 'Vorname', { pflicht: 1, auto: 'given-name' }) + feld('nachname', 'Nachname', { pflicht: 1, auto: 'family-name' }) +
            feld('email', 'E-Mail', { pflicht: 1, typ: 'email', auto: 'email' }) + feld('telefon', 'Telefon', { typ: 'tel', auto: 'tel' }) +
            feld('nachricht', 'Bemerkungen', { typ: 'textarea', voll: 1 }));
      },
      daten: function (form) {
        var a = gewaehlt(form, 'anlage');
        return { art: 'wartung', thema: 'Wartung: ' + a.join(', '),
          extra: [['Anlage', a.join(', ')], ['Baujahr der Anlage', wert(form, 'baujahr')], ['Hersteller oder Typ', wert(form, 'hinweis')],
            ['Adresse', wert(form, 'adresse')], ['Wunschzeitraum', gewaehlt(form, 'zeitraum').join(', ')]] };
      }
    },
    schnupperlehre: {
      nr: 'L-01', knopf: 'Anfrage senden', betreff: 'Schnupperlehre', du: true,
      danke: 'Danke. Deine Anfrage ist bei uns angekommen. Wir melden uns bei dir.',
      inhalt: function (ctx, T, J) {
        var B = ctx.lines(J.berufe);
        return kacheln('beruf', '01', 'Welcher Beruf interessiert dich?', B.map(function (t) {
          var s = symBeruf(t);
          return { wert: t, text: t, sym: s ? '<span class="htd__sym htd__sym--' + s + '" aria-hidden="true">' + s.toUpperCase() + '</span>' : '' };
        }).concat([{ wert: 'Weiss ich noch nicht', text: 'Weiss ich noch nicht', sym: '<span class="htd__sym" aria-hidden="true">?</span>' }]), { pflicht: 1, art: 'beruf' }) +
          abschnitt('02', 'Wann hast du Zeit?', feld('woche', 'Wunschwoche', { typ: 'select', voll: 1,
            optionen: '<option value="">Bin flexibel</option>' + wochen(30).map(function (w) { return '<option>' + esc(w) + '</option>'; }).join('') })) +
          abschnitt('03', 'Deine Schule', feld('schule', 'Schule', { pflicht: 1, platz: 'Name und Ort' }) +
            feld('klasse', 'Klasse', { pflicht: 1, platz: 'zum Beispiel 2. Sek oder 3. Bez' })) +
          abschnitt('04', 'Über dich', feld('vorname', 'Vorname', { pflicht: 1, auto: 'given-name' }) + feld('nachname', 'Nachname', { pflicht: 1, auto: 'family-name' }) +
            feld('email', 'E-Mail', { pflicht: 1, typ: 'email', auto: 'email' }) + feld('telefon', 'Telefon', { typ: 'tel', auto: 'tel', hinweis: 'deins oder von deinen Eltern' }) +
            feld('plz', 'PLZ', { auto: 'postal-code', modus: 'numeric', max: 4, klein: 1 }) + feld('ort', 'Wohnort', { auto: 'address-level2' }) +
            feld('nachricht', 'Möchtest du uns noch etwas sagen?', { typ: 'textarea', voll: 1 }));
      },
      daten: function (form) {
        var b = gewaehlt(form, 'beruf').join('');
        return { art: 'schnupperlehre', thema: 'Schnupperlehre: ' + b,
          extra: [['Beruf', b], ['Wunschwoche', wert(form, 'woche') || 'flexibel'], ['Schule', wert(form, 'schule')], ['Klasse', wert(form, 'klasse')]] };
      }
    }
  };

  var DLG = {}, letzter = null;
  function bauen(art, ctx) {
    var A = ARTEN[art], F = ctx.of('formulare'), T = F[art] || {}, J = ctx.of('jobs'), co = ctx.co;
    var titel = trim(T.titel) || A.knopf, tid = neueId('titel');
    var dlg = D.createElement('dialog');
    dlg.className = 'htd htd--' + art;
    dlg.setAttribute('aria-labelledby', tid);
    dlg.setAttribute('data-scroll-nativ', '');
    dlg.innerHTML = '<div class="htd__blatt">' +
      '<div class="htd__kopf"><div class="htd__kopf-zelle htd__kopf-firma"><small>Firma</small>' + esc(co.firma.name) + '</div>' +
        '<div class="htd__kopf-zelle htd__kopf-titel"><small>Planinhalt</small><h2 id="' + tid + '" tabindex="-1">' + esc(titel) + '</h2></div>' +
        '<div class="htd__kopf-zelle htd__kopf-nr"><small>Blatt</small>' + A.nr + '</div>' +
        '<button type="button" class="htd__zu" data-zu><span class="sr">Schliessen</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="htd__inhalt">' + (trim(T.text) ? '<p class="htd__text">' + esc(T.text) + '</p>' : '') +
        '<form class="htd__form" novalidate>' + A.inhalt(ctx, T, J) + hp() + dsg() + fuss(A.knopf) + '</form>' +
        '<div class="htd__danke" hidden><p class="htd__danke-t" tabindex="-1"></p><button type="button" class="btn btn--ghost" data-zu>Schliessen</button></div>' +
        stempelHtml() +
      '</div></div>';
    BODY.appendChild(dlg);
    var form = dlg.querySelector('form'), fotos = dlg.querySelector('.htd__fotofeld') ? fotoFeld(dlg.querySelector('.htd__fotofeld'), form) : null;
    plzVerbinden(form.elements.plz, form.elements.ort);
    if (form.elements.plz) form.elements.plz.setAttribute('data-plz', '');
    form.addEventListener('input', korrigiert);
    form.addEventListener('change', function (e) {
      korrigiert(e);
      if (e.target.name === 'dringlichkeit') { var p = form.querySelector('[data-dringend]'); if (p) p.hidden = e.target.value !== 'Heute noch'; }
    });
    /* Klick neben das Blatt (nur wenn er dort auch begonnen hat, nicht beim Markieren von Text) oder auf «Schliessen» */
    var unten = null;
    dlg.addEventListener('pointerdown', function (e) { unten = e.target; });
    dlg.addEventListener('click', function (e) {
      if ((e.target === dlg && unten === dlg) || e.target.closest('[data-zu]')) dlg.close();
    });
    dlg.addEventListener('close', function () {
      BODY.style.overflow = '';
      if (dlg.classList.contains('is-fertig')) zuruecksetzen();
      var ziel = letzter;
      /* aus dem Handy-Menü geöffnet: das Menü ist inzwischen zu, der Fokus geht auf den Menü-Knopf */
      if (ziel && ziel.closest && ziel.closest('.mnav') && !ziel.closest('.mnav.is-open')) ziel = D.querySelector('.burger') || ziel;
      if (ziel && ziel.focus && D.body.contains(ziel)) ziel.focus({ preventScroll: true });
    });
    function zuruecksetzen() {
      form.reset();
      if (fotos) fotos.leeren();
      [].forEach.call(form.querySelectorAll('.is-error'), function (b) { var el = b.querySelector('input, textarea, select'); if (el) fehler(el, ''); });
      var msg = form.querySelector('.form__msg'); msg.hidden = true;
      var dr = form.querySelector('[data-dringend]'); if (dr) dr.hidden = true;
      form.hidden = false;
      dlg.querySelector('.htd__danke').hidden = true;
      stempel(dlg.querySelector('.ht-stempel'), false);
      dlg.classList.remove('is-fertig');
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var erstes = pruefen(form, A.du);
      if (erstes) { holen(erstes); melden(form, 'err', A.du ? 'Bitte prüf die markierten Felder.' : 'Bitte prüfen Sie die markierten Felder.'); return; }
      if (fotos && fotos.laeuft()) { melden(form, 'err', 'Die Fotos werden noch verkleinert. Bitte einen Moment warten.'); return; }
      var felder = {};
      ['vorname', 'nachname', 'email', 'telefon', 'plz', 'ort', 'nachricht'].forEach(function (n) { felder[n] = wert(form, n); });
      var d = A.daten(form, felder);
      d.felder = felder; d.fotos = fotos ? fotos.liste() : []; d.betreff = A.betreff + (felder.plz ? ' – ' + felder.plz + ' ' + felder.ort : '');
      abschicken(form, d, ctx).then(function (j) {
        if (!j.ok) { notweg(form, d, ctx, j.error); return; }
        var danke = dlg.querySelector('.htd__danke'), dt = danke.querySelector('.htd__danke-t');
        dt.innerHTML = j.vorschau ? 'Vorschau: Hier wird nichts gesendet. Auf der richtigen Website geht die Meldung an ' + esc(co.firma.email) + '.' : esc(A.danke);
        if (art === 'stoerung' && trim(T.sofort)) dt.innerHTML += ' <span class="htd__danke-sofort">' + esc(T.sofort) + ' <a href="' + ctx.tel(co.firma.telefon) + '">' + esc(co.firma.telefon).replace(/ /g, '&nbsp;') + '</a></span>';
        form.hidden = true; danke.hidden = false;
        dlg.classList.add('is-fertig');
        stempel(dlg.querySelector('.ht-stempel'), true);
        dlg.querySelector('.htd__inhalt').scrollTop = 0;
        dt.focus({ preventScroll: true });
      });
    });
    dlg._co = co;
    return dlg;
  }
  function oeffnen(art, opt, ctx) {
    if (!ARTEN[art]) return;
    var probe = D.createElement('dialog');
    if (typeof probe.showModal !== 'function') {   /* sehr alte Browser: zum Kontakt */
      var k = D.getElementById('kontakt');
      if (k) k.scrollIntoView();
      return;
    }
    var dlg = DLG[art];
    if (!dlg || !D.body.contains(dlg) || dlg._co !== ctx.co) {
      if (dlg && dlg.parentNode) dlg.parentNode.removeChild(dlg);
      dlg = DLG[art] = bauen(art, ctx);
    }
    if (opt && opt.beruf) {
      var b = [].filter.call(dlg.querySelectorAll('input[name="beruf"]'), function (i) { return i.value === opt.beruf; })[0];
      if (b) b.checked = true;
    }
    letzter = (opt && opt.von) || D.activeElement;
    if (!dlg.open) dlg.showModal();
    BODY.style.overflow = 'hidden';
    var h = dlg.querySelector('h2');
    if (h) h.focus({ preventScroll: true });
    dlg.querySelector('.htd__inhalt').scrollTop = 0;
  }

  /* ---------- Kontakt: Anfrage als Planblatt ---------- */
  var KF_PFLICHT = ['nachricht', 'vorname', 'nachname', 'email', 'datenschutz'];
  function kontakt(form, ctx, sofortSenden) {
    if (!form.hasAttribute('data-kf-an')) {
      form.setAttribute('data-kf-an', '');
      plzVerbinden(form.elements.plz, form.elements.ort);
      var knoten = [].slice.call(form.querySelectorAll('[data-kf-knoten]')), zahl = form.querySelector('[data-kf-zahl]'), status = form.querySelector('[data-kf-status]');
      var fortschritt = function () {
        var n = 0;
        KF_PFLICHT.forEach(function (name, i) {
          var el = form.elements[name], v = el ? (el.type === 'checkbox' ? el.checked : trim(el.value)) : '';
          var ok = !!v && (name !== 'email' || MAIL.test(v));
          if (ok) n += 1;
          if (knoten[i]) knoten[i].classList.toggle('is-ok', ok);
        });
        form.style.setProperty('--kf-p', (n / KF_PFLICHT.length).toFixed(3));
        if (zahl) zahl.textContent = n + '/' + KF_PFLICHT.length;
        if (status && !form.classList.contains('is-fertig')) status.textContent = n === KF_PFLICHT.length ? 'Bereit' : 'Entwurf';
        form.classList.toggle('is-bereit', n === KF_PFLICHT.length);
      };
      form.addEventListener('input', function (e) { korrigiert(e); fortschritt(); });
      form.addEventListener('change', function (e) { korrigiert(e); fortschritt(); });
      form.addEventListener('submit', function (e) { e.preventDefault(); senden(); });
      form._fortschritt = fortschritt;
      fortschritt();
    }
    function senden() {
      if (form.classList.contains('is-fertig')) return;
      var erstes = pruefen(form);
      if (erstes) { holen(erstes); melden(form, 'err', 'Bitte prüfen Sie die markierten Felder.'); return; }
      var felder = {};
      ['vorname', 'nachname', 'email', 'telefon', 'plz', 'ort', 'nachricht'].forEach(function (n) { felder[n] = wert(form, n); });
      var th = gewaehlt(form, 'kf-thema');
      var d = { art: 'anfrage', thema: th.join(', '), extra: th.length > 1 ? [['Themen', th.join(', ')]] : [], felder: felder,
        betreff: 'Anfrage' + (th.length ? ': ' + th.join(', ') : '') };
      abschicken(form, d, ctx).then(function (j) {
        if (!j.ok) { notweg(form, d, ctx, j.error); return; }
        form.classList.add('is-fertig');
        var st = form.querySelector('[data-kf-status]');
        if (st) st.textContent = 'Eingegangen';
        [].forEach.call(form.querySelectorAll('input, textarea, select, button[type=submit]'), function (el) { el.disabled = true; });
        stempel(form.querySelector('.kf__stempel'), true);
        var z = form.querySelector('.kf__stempel [data-kf-zeit]');
        if (z) z.textContent = zeitText();
        melden(form, 'ok', (j.vorschau ? 'Vorschau: Hier wird nichts gesendet. Auf der richtigen Website geht die Anfrage an ' + esc(ctx.co.firma.email) + '.'
          : 'Danke. Ihre Anfrage ist bei uns angekommen. Wir melden uns so bald wie möglich.') +
          ' <button type="button" class="kf__neu" data-kf-neu>Neue Anfrage</button>', true);
        var neu = form.querySelector('[data-kf-neu]');
        if (neu) neu.addEventListener('click', function () {
          form.reset();
          [].forEach.call(form.querySelectorAll('input, textarea, select, button[type=submit]'), function (el) { el.disabled = false; });
          form.classList.remove('is-fertig');
          stempel(form.querySelector('.kf__stempel'), false);
          var msg = form.querySelector('.form__msg'); msg.hidden = true;
          if (form._fortschritt) form._fortschritt();
          form.elements.nachricht.focus();
        });
      });
    }
    if (sofortSenden) senden();
    return { senden: senden };
  }

  W.AderaHT = {
    oeffnen: oeffnen, kontakt: kontakt, plz: plz, plzVerbinden: plzVerbinden,
    feld: feld, kacheln: kacheln, abschnitt: abschnitt, dsg: dsg, hp: hp, fuss: fuss, stempelHtml: stempelHtml, stempel: stempel,
    pruefen: pruefen, korrigiert: korrigiert, holen: holen, melden: melden, abschicken: abschicken, notweg: notweg, wert: wert, gewaehlt: gewaehlt,
    esc: esc, pad: pad, zeitText: zeitText, ruhig: ruhig
  };
})(window, document);
