#!/bin/bash
# Baut vendor/csharp neu. Braucht das .NET 10 SDK (dotnet im PATH). Danach CSHARP in sw.js hochzählen.
set -e
cd "$(dirname "$0")"
REF=$(ls -d "$(dirname "$(readlink -f "$(command -v dotnet)")")"/packs/Microsoft.NETCore.App.Ref/*/ref/net10.0 | tail -1)
mkdir -p obj; rm -f obj/refs.zip
python3 - "$REF" <<'P'
import re, sys, os, zipfile
n = set(re.search(r'<Erlaubt>(.*?)</Erlaubt>', open('LernCs.csproj').read()).group(1).split(';')) - {'System.Private.CoreLib'}
with zipfile.ZipFile('obj/refs.zip', 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for a in sorted(n):
        z.write(os.path.join(sys.argv[1], a + '.dll'), a + '.dll')
P
rm -rf obj/raus
dotnet publish LernCs.csproj -c Release -o obj/raus
rm -rf ../../vendor/csharp; mkdir -p ../../vendor/csharp
cp -r obj/raus/wwwroot/_framework/. ../../vendor/csharp/
find ../../vendor/csharp \( -name '*.map' -o -name '*.br' -o -name '*.gz' -o -name '*.symbols' \) -delete
rm -f ../../vendor/csharp/icudt_*CJK*.dat   # nur Deutsch/Englisch gebraucht
curl -sSL -o ../../vendor/csharp/LICENSE.txt https://raw.githubusercontent.com/dotnet/runtime/main/LICENSE.TXT
du -sh ../../vendor/csharp
