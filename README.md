# Profile Scheduler pro Home Assistant

Scheduler uspořádává entity a profily do témat. Každé téma má vlastní aktivní
profil a barevné časové úseky v denní ose 00:00–24:00. Hodnoty mají textové
popisky, takže význam plánu nezávisí na rozlišení barev.

Plány se ukládají jako strukturovaná data. Integrace přímo vykonává standardní
HA akce; negeneruje množství YAML automatizací a scén.

## Požadavky a instalace

- Cílová a testovací verze: **Home Assistant 2026.10.4**, Python **3.14.2+**.
- Jde o rané MVP instalovatelné přes HACS jako vlastní repozitář. Starší verze HA nejsou podporované.
- Používá doménu `profile_scheduler`, aby nekolidovalo s existujícím projektem `scheduler`.

### Instalace přes HACS

1. V HACS otevřete nabídku **⋮ → Vlastní repozitáře / Custom repositories**.
2. Zadejte adresu **`https://github.com/VitisEK/scheduler`**.
3. Zvolte typ **Integrace / Integration** a klikněte na **Přidat**.
4. Vyhledejte **Profile Scheduler**, otevřete jej a zvolte **Stáhnout / Download**.
   Pokud je nabídnuta verze, použijte **main**; repozitář zatím nevydává releases.
5. Restartujte Home Assistant.
6. V **Nastavení → Zařízení a služby → Přidat integraci** vyhledejte **Profile Scheduler**.
7. Otevřete **Scheduler** v postranní nabídce.

HACS stáhne celou integraci včetně `frontend/panel.js`. Není potřeba přidávat kartu,
Lovelace resource ani další frontendový repozitář. Aktualizace instalujte přes HACS
a potom restartujte HA. HACS zajišťuje stažení souborů; první konfiguraci integrace
je potřeba dokončit v **Zařízení a služby**. Pokud už máte ruční instalaci této domény,
neodebírejte kvůli přechodu config entry v HA: její odebrání by smazalo uložené plány.

Postup přidání vychází z [oficiálního návodu HACS pro vlastní repozitáře](https://hacs.dev/docs/faq/custom_repositories/).

### Ruční instalace

1. Stáhněte tento repozitář a zkopírujte celou složku
   `custom_components/profile_scheduler` do `/config/custom_components/profile_scheduler`
   ve vašem HA. Výsledkem musí být například
   `/config/custom_components/profile_scheduler/manifest.json` a `frontend/panel.js`.
2. Restartujte Home Assistant.
3. V **Nastavení → Zařízení a služby → Přidat integraci** vyhledejte **Profile Scheduler**.
4. Otevřete **Scheduler** v postranní nabídce. Editor je dostupný administrátorům.
5. Pokud panel požádá o načtení standardních editorů, otevřete běžný přehled HA,
   vraťte se do Scheduleru a použijte **Znovu načíst editory**. Toto může být nutné
   po novém načtení prohlížeče. Nevyžaduje se přidávání Lovelace resources ani YAML konfigurace.

### První otevření a řešení potíží

Pokud panel požádá o načtení editorů, otevřete běžný přehled HA a vraťte se do Scheduleru.
Pokud integrace po instalaci není v seznamu, ověřte cestu, restart HA a případně
obnovte prohlížeč bez mezipaměti. Chyby načtení integrace hledejte v systémových protokolech HA.

## První plán

1. Vytvořte téma, například **Topení**, a v záložce **Entity** přidejte řádky s entitami.
2. V záložce **Profily** vytvořte profil, například **Doma**, a zvolte stejný plán pro každý den nebo
   samostatné plány podle dne v týdnu. Profily používají řádky daného tématu.
3. V záložce **Plán** vyberte profil a den plánu a přidejte časový úsek.
   V části **Hodnoty entit** můžete nastavit cílovou teplotu, zapnutí či vypnutí,
   hodnotu z nabídky nebo číslo podle toho, co entita podporuje. Nastavení vytvoří
   odpovídající akci Home Assistantu. Další akce můžete přidat v nativním editoru.
   Cílové entity řádku předvyplní první ručně přidanou akci; v editoru
   akcí lze cíle dále upravit. Při změně entit řádku se přepíší přímé cíle,
   které přesně odpovídají původnímu seznamu entit řádku. Jiné cíle, oblasti
   a vnořené skripty se nepřepisují; zkontrolujte je v editoru akcí.
4. Dialog uzavřete tlačítkem **Použít změny**. Návrh zapište do HA tlačítkem
   **Uložit plán**. V záložce **Profily** vyberte aktivní profil tématu. Každé téma lze ovládat zvlášť
   také z automatizace pomocí příslušné entity výběru v HA.
5. Zapněte plánovač. Při zapnutí se ihned použijí aktuální stavové úseky.

Profily se automaticky nepřepínají podle dne. Týdenní plán určuje, co dělá
zvolený profil v jednotlivých dnech. Při převodu na denní plán v dialogu vyberte
zdrojový den a potvrďte nahrazení týdne. Noční úsek se v týdenní ose zobrazí
i v následujícím dni. **Vypnout** zastaví plánovač a ponechá návrh k dokončení.

## Podporované akce

| Použití | Příklady standardních HA akcí | Režim |
| --- | --- | --- |
| Topení | `climate.set_temperature`, `climate.set_hvac_mode` | Stav |
| Světla | `light.turn_on` s jasem/barvou, `light.turn_off` | Stav |
| Přepínače | `switch.turn_on`, `switch.turn_off` | Stav |
| Nabíjení auta | Akce, které poskytuje vaše EV integrace; často switch, number nebo select | Stav pro podporované nastavovací akce, jinak jednorázově |
| Scény | `scene.turn_on` | Jednorázově |
| Skripty | `script.turn_on` nebo konkrétní `script.*` | Jednorázově |
| Další sekvence | Standardní HA akce, podmínky, čekání a další konstrukce editoru | Jednorázově |

**Stav** je pro opakovatelné nastavení absolutních hodnot. Backend přijímá jen
známé nastavovací akce s konkrétními cíli a bez šablon; přepnutí typu toggle,
relativní změny jasu, scény, skripty a obecné sekvence patří do režimu
**Jednorázově**. Editor standardně nabízí i tyto akce; při uložení nevhodného
stavového bloku integrace vysvětlí, že je nutné změnit režim.

Nabíjení auta není nová EV integrace: scheduler používá akce a parametry existující
integrace vozu nebo nabíječky. Zachovává jejich rozsahy a validaci v HA.

## Čas a vykonávání

- Úseky jsou **včetně začátku a bez konce**: 06:00–22:00 platí od 06:00 do 21:59…
  Čas 24:00 je možný jako konec. Noční úsek 22:00–06:00 pokračuje přes půlnoc.
- Na konci úseku se automaticky neposílá opačná akce. Například pro vypnutí světla
  v 22:00 vytvořte další úsek se začátkem 22:00 a akcí `light.turn_off`.
- Úseky jednoho řádku se nesmějí překrývat. Nevytvářejte v různých řádcích
  protichůdné akce pro stejné zařízení.
- Aktivní profil se vybírá pro každé téma nezávisle ručně nebo automatizací.
- O půlnoci se vyhodnotí plán následujícího dne v rámci aktivního profilu.
- Po restartu, opětovném zapnutí, uložení plánu, změně profilu nebo časového pásma
  se dopočítají a nastaví pouze právě platné **stavové** úseky.
- **Jednorázové** úseky se při obnově ani ruční změně profilu nepřehrávají. Spouštějí se
  jen na naplánované hranici; výpadek a zpoždění o minutu nebo více se nedohánějí.
- Platí časové pásmo nastavené v HA. Při jarní změně času se neexistující hranice
  posune na první platnou minutu. Úsek celý uvnitř vynechané hodiny se neprovede.
  Při podzimním opakování hodiny se hranice provede pouze při prvním výskytu.
- Každé téma má vlastní sériovou frontu. Bloky přijaté při stejném přechodu se
  provedou podle pořadí řádků v tématu: dokončí se standardní HA sekvence celého
  bloku a až pak může začít další blok. Různá témata mohou běžet souběžně.
- V **Upravit téma → Prodleva mezi bloky tématu (sekundy)** lze nastavit odstup
  od dokončení jednoho bloku do začátku následujícího. První blok začíná ihned;
  výchozí hodnota u nových i stávajících témat je **0 s**. Nastavení se ukládá
  s tématem jako `block_delay`, povolený rozsah je 0–3600 s.
- Další časová hranice zachová čekající i běžící bloky, které stále platí.
  Nahrazený nebo skončený blok se vyřadí; nové požadavky se přidají za platné
  čekající požadavky. Jednorázový blok přijatý včas může čekat déle než minutu,
  pokud stále platí. Obnova ho nově nezařazuje. Změna profilu zruší práci svého
  tématu, vypnutí zruší všechny fronty. Chyba bloku se zaznamená a fronta pokračuje.
- Běžné HA sekvence mají limit 60 sekund a chyby se u nich automaticky neopakují.
  Již vykonané účinky ani samostatně spuštěný skript přes `script.turn_on` nelze vrátit.
  Stejně jako v automatizaci `script.turn_on` nečeká na dokončení spuštěného skriptu;
  pro takové čekání použijte jeho přímé volání `script.nazev`.
- Vypnutí nebo odebrání integrace zruší čekající úlohy; zařízení zůstanou v posledním
  nastaveném stavu. Scheduler neposkytuje záruku exactly-once při pádu HA.

Vybrané termohlavice lze zapojit do [společné fronty s potvrzením z MQTT](docs/decisions/zigbee-thermostats.md).
Fronta je volitelná a vyžaduje ověřený zdroj reportů z hlavice.
Potvrzované termohlavice také respektují sériové pořadí tématu; jeho blok čeká na
ukončení potvrzování včetně případných stávajících pokusů. Odstup této transportní
fronty se zachovává nezávisle na prodlevě tématu.

V editoru stavového úseku jedné termohlavice lze nastavit **Prodlevu mezi
povely hlavice** (0–30 s). Při kladné hodnotě se režim vložený do akce pro
teplotu odešle samostatně. Každý povel vyčká předchozího a nastaveného odstupu.
Nula zachovává původní zpracování. U hlavice s potvrzováním platí větší
z prodlevy úseku a minimálního odstupu transportní fronty.

### Pozdější ověření tématu Topení

Pro první odsouhlasené živé ověření nastavte tématu **Topení** prodlevu **20 s**
a ponechte podlahovku jako první řádek. Při přechodu profilu **Doma** v 06:30
se podlahovka spustí ihned, po dokončení jejího bloku a 20 s začne první hlavice,
potom další hlavice stejným způsobem. Pokud akce končí okamžitě, začátky vycházejí
přibližně na 06:30:00, 06:30:20, 06:30:40, 06:31:00 a 06:31:20.
Při delší sekvenci nebo potvrzování zařízení se následující blok posune odpovídajícím
způsobem. Toto nastavení není aplikováno automaticky podle názvu tématu.

## Správa a data

Integrace vytvoří standardní HA entity: přepínač zapnutí, výběr profilu pro
každé téma a senzor nejbližšího vyhodnocení. Nejbližší termín může být půlnoc,
i když tehdy nebude potřeba odeslat akci. Panel stav obnovuje nejvýše
po 30 sekundách, pokud není rozepsaná změna nebo otevřený dialog.

Plán a jeho revize se ukládají přes `homeassistant.helpers.storage.Store` do HA
`.storage/profile_scheduler.<entry_id>`. Soubory neupravujte ručně; zahrňte je do
zálohy HA. Samotný reload nebo restart data ponechá, odebrání integrace plány smaže.
MVP podporuje jednu instanci integrace.

Při převodu staršího úložiště vznikne téma **Migrated** se zachovanými profily,
řádky a akcemi. Dříve ručně zvolený profil zůstane aktivní. Pokud byl zapnutý
automatický výběr podle dne, po převodu žádný profil aktivní není a je třeba jej
zvolit ručně nebo automatizací. Původní automatické přepínání profilů podle dnů
se již nepoužívá.

## Rozsah a známá omezení

Vlastní je denní časová osa, model profilů a jejich vazba na vykonávání. HA poskytuje
konfigurační dialog, formuláře, výběr entit, editor akcí s našeptáváním, motivy,
běh sekvencí, storage, entity a plánování callbacků. Panel má české a anglické texty;
nativní editory přebírají jazyk HA. Frontendové komponenty HA nejsou stabilní externí
API, proto je jejich kompatibilita soustředěná do malé načítací vrstvy a má být
ověřená při aktualizacích HA.

MVP zatím nenabízí přetahování bloků, kalendářní výjimky dovolené podle dat,
historii vykonání ani export/import v UI. Jednorázové akce lze nastavit na začátek
libovolného úseku; šířka bloku neznamená opakování akce během jeho trvání.
Akce plánu nemají reloadovat ani odebírat samotnou integraci; nepřímé řízení jejího
lifecycle skriptem zatím není podporované.

## Vývoj

Viz [architektura a vývoj](docs/DEVELOPMENT.md), [výsledek ověřování](docs/VALIDATION.md)
a [pravidla agentů](AGENTS.md). Zdrojové soubory jsou přímo instalovatelné bez sestavení
frontendu. Testy frontendového průchodu používají zástupné nativní prvky a nenahrazují
kontrolu ve skutečném HA prohlížeči.
