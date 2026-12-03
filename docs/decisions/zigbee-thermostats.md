# Potvrzované zápisy termohlavic

Explicitně vybrané entity sdílejí jednu frontu. Výchozí odstup mezi příkazy je
25 sekund. Jedna hlavice má první pokus a nejvýše dvě opakování. Opakování jde
na konec transportní fronty. Nad ní nyní každé téma používá sériovou frontu bloků:
blok se termohlavicí se předá až ve svém pořadí řádků a čeká na potvrzení nebo
vyčerpání pokusů. Další blok stejného tématu tedy nezačne během potvrzování či
opakování předchozího. Termohlavice různých témat mohou čekat v transportní frontě
společně; její omezení fyzických zápisů zůstává zachované.

Požadavek žije po dobu platnosti příslušného stavového úseku. Přechod jiného
řádku ho neruší. Změna úseku, profilu, vypnutí nebo uvolnění integrace zruší
čekání a další zápisy. Už předaný příkaz nelze vzít zpět. Při restartu se
obnoví pouze právě platné úseky. Časy přechodů, půlnoc a DST dál vyhodnocuje
stávající plánovač. Pokud dva aktivní úseky míří na jednu hlavici, přednost má
poslední v pořadí plánu.

Potvrzení vyžaduje čerstvou zprávu o cílové teplotě z vyhrazeného či ověřeného
MQTT tématu pro danou hlavici. Změna stavu entity v HA ani dokončení služby
se k potvrzení nepoužívá. Stejně se posuzuje známý režim pro vynechání
nadbytečných zápisů režimu. Podmínky zdroje zpráv jsou uvedeny v návodu.

## Nastavení pro nasazení

1. Pro každou hlavici ověřte v Zigbee2MQTT IEEE adresu, endpoint, převod hodnoty,
   krok teploty a typ rámce, který po zápisu obsahuje skutečný setpoint.
   Ověřte i zápis stejné hodnoty. Některé hlavice při něm spontánní report
   neposílají. Pro ně je potřeba ověřené čtení po zápisu nebo modelový adaptér.
2. V HA použijte existující MQTT integraci. Nastavte důvěryhodný zdroj na
   vyhrazené MQTT téma pro každou hlavici. Do tohoto tématu smí broker povolit
   publikaci jen danému zdroji. HA a Zigbee2MQTT musí mít synchronizované hodiny.
   Běžné téma stavu Zigbee2MQTT, `last_seen`, MQTT ACK ani stav `climate`
   původ setpointu nedokládají. Samotné vypnutí optimistického stavu nestačí,
   protože běžné téma může slučovat staré hodnoty z cache.
3. Pro standardní ZCL `hvacThermostat.occupiedHeatingSetpoint` je připraven
   [příklad rozšíření](../zigbee2mqtt/thermostat-reports.mjs) pro Zigbee2MQTT
   2.14.3. Při nasazení jej umístěte do `data/external_extensions/`, povolte
   `advanced.enable_external_js`, vyplňte ověřené dvojice IEEE adresy a
   endpointu a restartujte Zigbee2MQTT. Publikované téma je
   `<mqtt.base_topic>/profile_scheduler/thermostat_reports/<ieee>/<endpoint>`.
   Příklad přeposílá skutečné reporty a odpovědi na čtení. Sám o čtení nežádá
   a nesleduje proprietární datapointy ani preset. Pokud hlavice sama nehlásí
   setpoint v požadovaném čase, zajistěte samostatný adaptér s ověřeným
   readbackem. U neověřených hlavic mapování zatím nezapínejte.
4. V nastavení integrace **Profile Scheduler → Konfigurovat** přiřaďte
   každé entitě její téma. Do mapy zahrňte jen termohlavice určené pro frontu,
   podlahovku vynechte. Pro první ověření použijte odstup 25 sekund a čekání
   25 sekund. Pokud model potvrzuje pomaleji, upravte limit podle naměřené
   odezvy. Prázdná mapa `{}` frontu vypne.
5. Ve stavovém úseku použijte `climate.set_temperature` s pevnou hodnotou
   `temperature` a explicitními ID entit. Případný režim zadejte pomocí
   `hvac_mode` v téže akci nebo pomocí `climate.set_hvac_mode` či
   `climate.set_preset_mode` v témže úseku. Nepoužívejte oblast, zařízení,
   šablonu, teplotní rozsah, jednorázový blok ani vnořený skript pro povely,
   které mají jít touto frontou. Smíšená akce s nepřímým cílem `climate`
   zůstane celá běžnou akcí, aby se nezměnilo pořadí povelů. Stejně zůstane nativní
   celá sekvence kombinující jinak oddělitelné termohlavice s běžnými akcemi.

### Formát potvrzení

MQTT zpráva bez retence nese `observed_at` jako čas skutečného příjmu
rámce v unixových sekundách. Dále nese jen hodnoty z tohoto rámce, např.
`{"observed_at": 1795699801.25, "current_heating_setpoint": 23.5}`.
Vlastnost `current_heating_setpoint` je vždy v °C. Fronta při porovnání
převede jednotku cílové teploty Home Assistantu na °C. Volitelné `system_mode` a `preset`
musí mít názvy používané v HA. Fronta přeskočí odpovídající režim, pokud byl
doložen nejvýše před dvěma minutami. Neznámý či odlišný režim pošle.
Shodná teplota pozorovaná po povelu potvrzuje skutečnou hodnotu v danou
chvíli. Spontánní report sám o sobě nemá identifikátor povelu.

### První živé ověření

Při již existujících přechodech v **00:00** a **06:30** sledujte čas odeslání
jednotlivých povelů, příchozí Zigbee rámce, vyhrazená MQTT témata a stav
v panelu Scheduleru. Bez vynucování jiných teplot ověřte, že po 06:30 došly
čerstvé zprávy s **23,5 °C** pro kuchyň, obývák a dětský pokoj a s **22 °C**
pro ložnici. Pro ověření sériové fronty tématu nastavte zvlášť **20 s** v dialogu
**Topení → Upravit téma** a dejte podlahovku jako první řádek. Její blok se pak
spustí v plánovaný čas. Ověřte, že běžný přechod
jiného řádku nezruší stále platný požadavek. Na půlnoci ověřte, že navazující
úsek přebírá řízení a noční úsek přes půlnoc zachová platné požadavky.
Pokud Zigbee2MQTT nahlásí `Busy` nebo `ApsNoAck`, porovnejte počet pokusů
a následné potvrzení nebo chybu v panelu. Takovou chybu při živém ověření
nevyvolávejte uměle. Kontrolu ručního restartu, vypnutí a dalších poruch
pokrývají lokální testy.

Zdroje k mechanismu potvrzení: [Zigbee2MQTT zpracování požadavků](https://github.com/Koenkk/zigbee2mqtt/blob/2.14.3/lib/extension/publish.ts),
[slučování stavu a cache](https://github.com/Koenkk/zigbee2mqtt/blob/2.14.3/lib/controller.ts),
[typy přístupu v exposes](https://www.zigbee2mqtt.io/guide/usage/exposes.html#access)
a [externí rozšíření](https://www.zigbee2mqtt.io/advanced/more/external_extensions.html).
