# ReceptTár

Magyar nyelvű, saját használatú receptgyűjtemény. Receptek felvétele, szerkesztése és törlése, keresés, kategóriák, kedvencek, adagok átszámítása, képfeltöltés és receptoldalról importálás.

![A ReceptTár kezdőoldala egy mintarecepttel](docs/recepttar.jpg)

A Digitális Műhely YouTube-csatorna első videójában is szerepel. Ingyenes, szabadon használható és átalakítható (MIT-licenc).

> A telepítéshez kell némi számítógépes gyakorlat: a Node.js telepítése és néhány parancs futtatása.

## Telepítés és indítás saját gépen

A letöltött forrás nem tartalmaz mentett recepteket, személyes beállításokat, éles adatbázist, felhőfiók-azonosítót vagy API-kulcsot. Az első indításkor a helyi adatbázis táblái automatikusan létrejönnek; a receptlista üres.

Szükséges: Node.js 22.19 vagy újabb (ajánlott a 24-es) és npm. A helyi futtatás Node.js 24-gyel Windowson, WSL nélkül is ki lett próbálva. Nem szükséges ChatGPT- vagy Cloudflare-fiók a helyi használathoz.

1. Töltsd le vagy klónozd a forrást, és lépj be a mappájába.
2. Telepítsd a rögzített verziójú függőségeket: `npm ci`.
3. Indítsd el: `npm run dev`. Az indítás előtt automatikusan lefut a helyi sémamigráció; ha a CLI rákérdez, hagyd jóvá a helyi adatbázis létrehozását.
4. Böngészőben nyisd meg a terminálban jelzett `http://127.0.0.1:5173` címet (ha foglalt, más port jelenhet meg).
5. Leállítás: Ctrl+C a terminálban.

Az első indítás lassú lehet, akár egy-két perc is. Ha az oldal elsőre hibát mutat, várj egy kicsit, és frissítsd: utána már gyors.

A `npm run db:init` külön is futtatható. A parancs kizárólag helyi D1 adatbázison dolgozik, a `wrangler.local.json` alapján, nem távoli felhőadaton. Az alkalmazás helyi D1- és R2-emulációt használ. A `.wrangler/state/` könyvtárban tárolódnak a receptek és a képek: őrizd meg, ha meg szeretnéd tartani őket; biztonsági mentést leállított alkalmazás mellett készíts. A Git ezt a könyvtárat és az adatbázisfájlokat kizárja. Soha ne tölts saját adatbázist vagy mentést nyilvános repóba.

## Receptek importálása weboldalról

Az **Importálás** gombbal egy recept webcíme alapján beolvasható a név, a hozzávalók, az elkészítés és a kép. Ez azokon az oldalakon működik, amelyek szabványos receptadatokat (schema.org Recipe) tesznek közzé. 2026 decemberében a Nosalty, a Mindmegette, a Sobors és a Femina néhány receptjével próbáltuk ki.

Mentés előtt mindig nézd át az eredményt: a kategóriát általában neked kell kiválasztanod, és van olyan oldal, ahonnan az elkészítés egyetlen lépésként érkezik. Az oldalak bármikor változhatnak, ezért az import nem garantált; a recept kézzel mindig felvehető.

## Build és ellenőrzés

Linuxon: `npm run build`, `npm test`. A buildhez Bash és GNU timeout szükséges. Windowson a build az `npx vinext build`, a próbák pedig utána a `node --test tests/rendered-html.test.mjs tests/ui-components.test.mjs tests/recipe-text.test.mjs` paranccsal futtathatók. A `npm start` ugyanazt a helyi fejlesztői kiszolgálót indítja el a 4173-as porton. Önálló éles telepítést nem teszteltünk.

## Biztonság és adatvédelem

Ez helyi, egyszemélyes alkalmazás; a szerver alapértelmezésben kizárólag a 127.0.0.1 címen hallgat. Nincs önálló felhasználó-hitelesítési vagy többfelhasználós jogosultsági rendszere. Ne tedd ki nyilvános hálózatra vagy internetre hitelesítés, jogosultság-ellenőrzés, az URL-import hálózati korlátozása és feltöltésbiztonsági ellenőrzés nélkül. A receptimport külső weboldalakat kérhet le, ezért csak megbízható nyilvános receptoldalakat adj meg. A helyi adatbázis és az éles Sites-adatbázis különálló. A GitHub-forrás nyilvánossága nem teszi automatikusan nyilvánossá a futó alkalmazást.

A receptszövegek és fotók jogtisztaságáról felhasználóként neked kell gondoskodnod. 

## Licenc

MIT, lásd a [LICENSE](LICENSE) fájlt. A harmadik féltől származó összetevők saját licencfeltételei változatlanok.
