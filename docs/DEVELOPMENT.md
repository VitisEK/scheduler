# Vývoj integrace Scheduler

## Stav projektu

Repozitář obsahuje první MVP integrace v `custom_components/profile_scheduler`:
deterministické jádro, HA backend, nativní entity, JSON websocket API a frontendový panel.
Testy jsou v `tests`, CI v `.github/workflows/checks.yml`. Výsledky skutečně provedených
kontrol a jejich omezení jsou v [VALIDATION.md](VALIDATION.md).

## Rozdělení práce

Hlavní agent řídí zadání, rozhraní, společné soubory a výslednou kontrolu.
Role jsou projektové TOML soubory v `.codex/agents/`:

| Role | Odpovědnost | Zápis |
| --- | --- | --- |
| `ha_architect` | Architektura, kompatibilita, časové a provozní chování | Bez úprav souborů |
| `scheduler_engine` | Výpočet termínů a opakování | Přidělené soubory jádra |
| `ha_integration` | Config flow, lifecycle, entity, storage, akce HA | Přidělené soubory integrace |
| `ha_ux_ui` | Návrh a kontrola ovládání panelu na mobilu i desktopu, přístupnost a texty | Přidělený frontend a jeho testy |
| `ha_tests` | Deterministické testy a regrese | Přidělené testy a fixtures |
| `ha_reviewer` | Nezávislá kontrola správnosti a rizik | Bez úprav souborů |

Model a úroveň uvažování se dědí z hlavní relace. Limit je tři současní subagenti;
konkrétní klient nebo spravované nastavení může limit snížit. Omezení zápisu u rolí
jsou instrukce, nikoli samostatný bezpečnostní sandbox.

U větší funkce nejprve sjednoťte rozhraní a akceptační kritéria. Potom lze oddělit
jádro, HA adaptér a testy do různých souborů. Testy vycházejí ze stejného kontraktu.
Reviewer dostane hotový společný diff. Hlavní agent vyřeší nálezy a ověří výsledek.
Malé změny řeší jeden agent.

## Použití v Codexu

Otevřete tuto složku jako projekt a spusťte novou relaci Codexu, aby načetla nové
projektové nastavení a role. Projektová konfigurace vyžaduje důvěryhodný projekt;
spravované zásady klienta mají přednost. Dostupnost vlastních rolí ověřte v nové relaci.
Pokud je daný klient nepodporuje, `AGENTS.md` stále popisuje pracovní postup a hlavní
agent může zadat stejnou roli běžnému subagentovi. Nevytvářejte globální výjimky oprávnění.

Příklady zadání:

```text
Použij ha_architect pro návrh MVP scheduleru. Sepiš otevřená rozhodnutí,
navrhni rozhraní a akceptační kritéria. Implementaci zatím nevytvářej.
```

```text
Implementuj domluvenou funkci. Rozděl samostatné soubory mezi scheduler_engine,
ha_integration a ha_tests. Po integraci změn použij ha_reviewer,
vyřeš nálezy a spusť dostupné kontroly.
```

## Architektura MVP a přijatá rozhodnutí

1. **Jádro `engine.py`:** čisté výpočty nad předaným časem, bez HA a bez I/O.
2. **HA adaptér:** config flow, `ConfigEntry.runtime_data`, verzovaný Store, callback na nejbližší
   hranici, standardní Script pro vykonání akcí; žádná vygenerovaná YAML automatizace.
3. **Panel `frontend/panel.js`:** vlastní osa a struktura profilů/řádků, nativní `ha-form`,
   `ha-selector` pro entity a akce, `ha-dialog`, HA motivy. Není potřeba npm build při instalaci.
4. **API:** administrátorské websocket příkazy `profile_scheduler/get`, `/save`,
   `/validate`, `/set_profile`, `/set_enabled`. Validace návrh nezapisuje.
   Optimistická revize brání přepsání z jiného editoru.
5. **Správa:** jedna config entry, nativní switch, select a senzory; soukromé plány
   může měnit administrátor nebo systémová automatizace.
6. **Distribuce:** HACS vlastní repozitář typu integration, `hacs.json` v kořeni,
   minimální HA 2026.10.4 a instalace z `main` bez povinného release. Veškeré běhové
   soubory včetně panelu musí zůstat v `custom_components/profile_scheduler`.
   Nejde o zařazení do výchozího katalogu HACS. Katalogové kontroly `brands` a `license`
   jsou výslovně vynechané; registrace značky a volba OSI licence jsou samostatné kroky
   před případným zařazením do výchozího katalogu. Licence projektu nebyla změněna.

`scheduler` je obsazen projektem nielsfaber/scheduler-component a `universal_scheduler`
projektem schblondie/universal_scheduler. Pro `profile_scheduler` nebyla nalezena
kolize v HA Core ani veřejném vyhledávání; použita je tato doména.

Časové a provozní chování je podrobně popsané v [README](../README.md): polootevřené
intervaly včetně nočních, noční úseky pokračující do následujícího dne,
samostatný ruční výběr profilu pro každé téma, HA časové pásmo a jeho změny,
posun neexistující hranice na
první platnou minutu a pouze první výskyt opakované hodiny. Stavové akce se při obnově
znovu nastavují, jednorázové se nedohánějí. Úplně vynechaný jarní interval se přeskočí.
Po skončení bloku není implicitní opačná akce. `queueing.py` drží samostatnou
sériovou frontu pro každé téma: aktuální blok se dokončí před dalším, nová současná
dávka má pořadí podle `topic.entities` (stejné jako viditelné řádky). Další hranice
zachová platnou práci; neplatné výskyty zruší. Nové požadavky jdou za zachované FIFO
požadavky. Přijaté jednorázové bloky mohou čekat, ale obnova je znovu nevytváří.
Volitelné `topic.block_delay` je konečné číslo 0–3600 s, bez klíče platí 0 s.
Jde o zpětně kompatibilní doplněk schématu Store v2, bez přepisování uložených plánů.
Interval se měří monotónním časem od dokončení bloku; čekání nezabírá jeho timeout.
Výpadek jednoho bloku nezastaví další řádky. Běžné akce mají limit 60 sekund a
chyby se u nich automaticky neopakují. Čekání a akce respektují zrušení při změně
profilu, vypnutí a unloadu; rozpoznávání vlastních řídicích akcí zachovává jejich kontext.
Volitelnou frontu popisuje [rozhodnutí pro termohlavice](decisions/zigbee-thermostats.md).
Termohlavice se do transportní fronty předají až při spuštění příslušného bloku
tématu a blok vyčká na konec potvrzování. Smíšené bloky, u kterých by oddělení
termohlavic změnilo pořadí ostatních akcí, používají celou nativní HA sekvenci.
Volitelné `command_delay` na stavovém bloku jedné termohlavice určuje odstup
mezi jeho povely v sekundách (0–30). Bez klíče nebo při nule běží původní sekvence.
Při kladné hodnotě se režim vložený do akce pro teplotu odešle samostatně.
Čekání je součástí zrušitelného bloku a prodlužuje jeho časový limit.
Potvrzovaná větev zachová stávající transportní odstup, případně ho prodlouží
podle nastavení bloku, a použije stále stejné potvrzení od zařízení.

Nativní frontendové komponenty se nekopírují. `window.loadCardHelpers()` a button editor
načtou `ha-form`/`ha-selector`; action selector načítá skutečný automatizační editor.
Při studeném přímém otevření panelu může být nutná návštěva přehledu HA. Toto omezení
je viditelné v UI i návodu; nepoužívají se privátní metody routeru ani hashované importy.
Adresa vlastního panelu obsahuje otisk obsahu `panel.js`, aby prohlížeč po jeho
aktualizaci nepoužil starou verzi neslučitelnou s backendem. Soubor se čte mimo
hlavní smyčku HA při registraci panelu.

Změny schématu úložiště vyžadují migraci a odpovídající testy; samotné zvýšení
čísla verze bez migrace není přijatelné.

Významná přijatá rozhodnutí zapisujte stručně s důvodem sem nebo do samostatného ADR
v `docs/decisions/`. Otevřená produktová rozhodnutí nepřevádějte potichu na implementační výchozí hodnoty.

### Návrh panelu

Pro nový ovládací prvek nejprve najděte nejbližší vzor v galerii nebo ve
frontendu podporované verze HA. Záložky Scheduleru vycházejí z Vývojářských
nástrojů a nabídka entit a akcí používá selektory známé ze správce
automatizací. Přebírejte motiv HA pro barvy, typografii a stav zaměření.
Vlastní ovládání navrhujte tam, kde obdobný prvek v HA chybí, jako u časové osy.

Rozlišujte dokumentované rozhraní vlastního panelu od komponent používaných
uvnitř HA. U těch ověřte chování na podporované verzi a dostupnost při přímém
otevření. Například horní lišta použije nativní záložky, jsou-li načtené,
a jinak použije záložky ovladatelné dotykem i klávesnicí.

Při změnách panelu ověřte dotčený postup na úzké i široké obrazovce, ve
světlém i tmavém motivu a s klávesnicí. Zachovejte stav rozpracovaných úprav
při přepínání pohledu. Uvádějte zvlášť ověření s náhražkami komponent a
ověření ve skutečném frontendu HA.

Týdenní osa zobrazuje po půlnoci pokračování v následujícím dni. Úprava
pokračování pracuje s původním úsekem. Převod týdne na denní plán vyžaduje
výslovný výběr zdrojového dne a potvrzení nahrazení ostatních dnů.
Dialogy mění rozpracovaný návrh. Hlavní uložení zapisuje revizi do HA.
Vypnutí je samostatný okamžitý příkaz a zachová návrh. Jeho revizi lze
posunout jen tehdy, pokud se mezitím změnilo pouze zapnutí plánovače.

- [Home Assistant Frontend Design a galerie komponent](https://github.com/home-assistant/developers.home-assistant/blob/master/docs/frontend/design.md)
- [Dokumentované rozhraní vlastního panelu](https://github.com/home-assistant/developers.home-assistant/blob/master/docs/frontend/custom-ui/creating-custom-panels.md)
- [Vývojářské nástroje ve frontendu 20260930.5](https://github.com/home-assistant/frontend/blob/20260930.5/src/panels/config/tools/ha-panel-tools.ts)
- [Selektory Home Assistantu](https://github.com/home-assistant/home-assistant.io/blob/current/source/_docs/blueprint/selectors.markdown)

## Prostředí a kontroly

Nainstalovaný Python na tomto počítači není automaticky kompatibilní s vybraným HA.
Při první implementaci ověřte požadavky HA a testovacího pluginu, vytvořte izolované
prostředí a zapište reprodukovatelné verze závislostí. Pro HA testy a CI preferujte Linux
(například WSL, kontejner nebo Linux CI runner), pokud nativní Windows požadavky nesplní.

Závislosti jsou připnuté v `requirements-dev.txt`: HA 2026.10.4 a testovací plugin
0.13.375 vyžadují Python 3.14.2+. Na Linuxu použijte:

```sh
python3.14 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m ruff check .
python -m ruff format --check .
python -m mypy
python -m pytest -q
npm ci
npm test
```

Na Windows je připravené místní prostředí `.venv-ha` s Pythonem 3.14; stav jeho
kontrol uvádí VALIDATION.md. Čisté jádro lze testovat odděleně příkazem
`python -m unittest discover -s tests -p test_engine.py -v`; Windows potřebuje `tzdata`.
Frontendové testy přes jsdom ověřují průchod vlastním panelem a vazby na nativní
selektory, jejich vnitřní vykreslování nahrazují testovacími prvky. Nejde o browser E2E
test se skutečným HA frontendem.

CI obsahuje Ruff, mypy, pytest, frontendové testy, hassfest a HACS validaci
v `.github/workflows/hacs.yml`. HACS workflow vynechává katalogové kontroly `brands` a `license`.
CI samotné nebylo
ověřené pouhým vytvořením workflow; skutečný výsledek zaznamenejte po spuštění.

## Zdroje

Konfigurace rolí ověřena 16. 11. 2026 proti oficiální dokumentaci; místní CLI hlásí
`0.169.0-alpha.11.1`. Před změnou formátu ověřte podporu používaného klienta.

- [Codex: Subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents)
- [Codex: AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
- [Home Assistant: Integration Quality Scale](https://contributors.home-assistant.io/core/quality-scale/)
- [Home Assistant: Writing tests](https://contributors.home-assistant.io/core/development/tests/)
- [Home Assistant: Blocking operations](https://contributors.home-assistant.io/core/internals/blocking-operations/)
- [Home Assistant: Events](https://contributors.home-assistant.io/core/integrations/events/)
