# Ověření MVP

## Lokální ověření sériových témat — 2. 12. 2026

Ve WSL Ubuntu 24.04, Pythonu 3.14.7 a izolovaném testovacím HA 2026.10.4 prošlo:

- **121 Python testů** (`python -m pytest -q --tb=short --timeout=45`).
- **19 frontendových testů** (`npm test`), včetně uložení a opětovného načtení prodlevy tématu.
- **Ruff check, Ruff format a mypy** (13 zdrojových souborů).

Nové regrese zahrnují téma Topení / profil Doma s podlahovkou a čtyřmi hlavicemi:
pořadí viditelných řádků, první blok ihned, 20 s od dokončení jednoho bloku do
spuštění dalšího, čekání na celou nativní sekvenci i při výchozí prodlevě 0 s,
souběh dvou témat, zachování platných čekajících i běžících bloků přes další
hranici, vyřazení nahrazeného bloku a pokračování po chybě. Jednorázový blok
přijatý na hranici zůstane ve frontě, pokud je stále platný; obnova jej nově nespouští.
Ověřeno je i vypnutí, změna profilu, zachování druhého tématu, cooldown nečinné
fronty, zpětná kompatibilita chybějícího nastavení a jeho uložení přes HA Store.

Původní MQTT regrese byly přizpůsobeny novému pořadí bloků: podlahovka musí být
první řádek, pokud má běžet první. Potvrzování a jeho stávající pokusy se dokončí
uvnitř aktuálního bloku; hlavice již nepředbíhají čekající běžné akce tématu.
Smíšené bloky zachovávají celé původní pořadí nativních akcí.

Všechny služby a MQTT reporty v testech jsou syntetické. Změna nebyla nasazená
do živého Home Assistantu a nebyl změněn jeho plán, nastavení prodlevy ani teploty.
20 s bylo použito pouze v lokálních testech a v návodu pro pozdější odsouhlasené ověření.

## Místní kontroly

- Čisté plánovací jádro: **18 testů prošlo** (půlnoc, noční úseky, profily, DST,
  výlučný konec intervalu, přepočet časového pásma a výkon při 2 000 blocích).
- Frontend: **3 testy prošly** (vytvoření profilu → entity/akce → úsek → uložení
  a aktivace, zachování otevřeného editoru, vysvětlení studeného načtení HA prvků).
- Ruff check a Ruff format check: prošly. Python 3.14 kompilace zdrojů: prošla.
- Plné HA testy nelze spustit na nativním Windows: HA runner vyžaduje `fcntl`.
  Připravené prostředí používá Python 3.14.10, HA 2026.10.4 a testovací plugin 0.13.375.

## Linux CI

Ověřeno 16. 11. 2026 na Linuxu, Pythonu 3.14.10 a HA 2026.10.4:

- **44 Python testů prošlo**: 18 testů čistého jádra a 26 HA integračních scénářů.
- **3 frontendové testy prošly**.
- **Ruff, kontrola formátování, mypy a hassfest prošly**; mypy zkontrolovalo 11 zdrojových souborů.

Úspěšný běh: [Checks 43961725276](https://github.com/VitisEK/scheduler/actions/runs/43961725276),
implementační commit `f79a417f99ff656b603791a9cbe938957fb9f8ab`.
Následná změna této dokumentace nemění ověřený kód.

HA testy používají skutečné config entries, Store, Script, časové callbacky a nativní
entity. Ověřují obnovu po uložení/restartu/zapnutí, ruční i automatické profily,
půlnoc, jednorázové akce bez přehrání při obnově, revize a oprávnění, staré callbacky
a vypnutí scheduleru jeho vlastní akcí. Scénáře světla, přepínače, nabíjecího proudu
a režimu, scény a obou způsobů volání skriptu ověřují také předání cíle a parametrů.
Vedlejší účinky služeb jsou nahrazené syntetickými koncovými body.

Testy používají syntetické služby a řízený čas. Nebyla ovládaná skutečná domácnost.
Frontendový test používá jsdom a zástupné nativní prvky; nezaručuje kompatibilitu
vnitřního vykreslování komponent ve skutečném prohlížeči HA.
Ruční instalace a proklikání celé aplikace ve skutečném HA prohlížeči nebyly provedené.
Frontendová rozhraní byla navíc porovnána se zdroji frontendové verze `20260930.5`,
kterou používá cílový HA; návod popisuje možné první načtení editorů přes přehled.

## Témata a samostatné profily

Při vývoji nové verze byly na Linuxu s Pythonem 3.14.10 a HA 2026.10.4 spuštěny
Python integrační testy, frontendové testy, Ruff a mypy. Testy používají syntetické
služby a náhražky frontendových komponent; instalace do skutečného HA a ovládání
reálných zařízení nebyly provedeny. Starý automatický výběr profilu podle dne se
při migraci vypne a integrace zobrazí upozornění.
