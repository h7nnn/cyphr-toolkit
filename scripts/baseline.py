#!/usr/bin/env python3
"""Inspect the supplied ZIP in isolated Chromium or serve it on loopback.

Run: python3 scripts/baseline.py path/to/atelier.zip [--serve | --write]
The automated check uses Python Playwright and Chromium.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import sys
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zipfile import ZipFile

ZIP_HASH = "b5f9586480438aad2cfbbff04d9c7ec5515721bdfcd9b8bde6cb4110bb3481dd"
HTML_HASH = "2d1dd77c68c6a3d3a815aa97216aadbe9aaf1c94b673753665a65f9f63714b9e"
CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"
PROJECT = Path(__file__).resolve().parents[1]
DATE, P, L, H = "2026-10-02", "23450", "23000", "25000"
# Each row names original controls and a new workspace destination.
CASES = [
    ("home","renderQC",{"qcIn":P},"qcg","Overview / quick ladder"),
    ("golden","calcGN",{"gnIn":P},"gnOut","House ladder"),
    ("vibration","calcVib",{"vbIn":P,"vbM":"1"},"vbOut","Legacy rotation / continuous rotation"),
    ("reversal","calcRev",{"rvIn":DATE},"rvOut","Count sets"),
    ("sq9","calcSq9",{"sqIn":P},"sqOut","Legacy root steps"),
    ("angles","calcAng",{"agIn":P},"agOut","Legacy ratio table"),
    ("fanbox","calcFB",{"mdL":L,"mdH":H},"fbOut","Range divisions / two-axis box"),
    ("numerology","calcNum",{"nuIn":"TEST"},"nuOut","Retired-method notice"),
    ("pts","calcPTS",{"ptsL":L,"ptsH":H,"ptsD":DATE},"ptsOut","Range-degree dates"),
    ("hex","calcHex",{"hxIn":P},"hxOut","Hexagon grid"),
    ("wheel","calcWheel",{"whH":H,"whL":L,"whC":P},"whOut","Range wheel"),
    ("conf","calcCnf",{"cfTarget":P,"cfOpen":P,"cfTol":"0.5"},"cfOut","Candidate inspector"),
    ("sq12","calcSq12",{"s12In":P,"s12Dt":DATE},"s12Out","Square of 12 / month pairs"),
    ("perm","calcPerm",{"pmDt":DATE},"pmOut","Permanent chart"),
    ("bt","calcBT",{"btH":H,"btL":L,"btDt":DATE},"btOut","Evidence / projection ledger"),
    ("grid","calcGrid",{"grIn":P},"grOut","Mixed root-family grid"),
    ("range","calcRange",{"rgH":H,"rgL":L},"rgOut","Range extensions"),
    ("pst","calcPST",{"pstA":"100","pstD":DATE,"pstU":"2.5"},"pstOut","Price/time projection"),
    ("mass","calcMass",{"mIn":DATE},"mOut","Count density"),
    ("qt","calcQT",{"qtD":DATE,"qtL":"90"},"qtOut","Cycle quarters"),
    ("swing","calcSwing",{"swIn":"10 11 14 12 11 13 12"},"swT","Confirmed close pivots"),
    ("tpe","calcTPE",{"tpeA":"100","tpeD":DATE,"tpeU":"2.5"},"tpeT","Price/time equality"),
    ("half","calcHalf",{"hfH":H,"hfL":L,"hfHD":"2026-10-12","hfLD":DATE},"hfT","Price/date midpoint"),
    ("sq5","calcSq5",{"s5In":P},"s5T","Square of 5"),
    ("oct","calcOct",{"ocIn":P},"ocT","Octave ladder"),
    ("cyc","calcCyc",{"cyIn":DATE},"cyT","Numeric anniversaries"),
    ("dz","calcDZ",{"dzIn":DATE},"dzT","Neutral time windows"),
    ("sync","calcSync",{"syA":DATE,"syB":"2026-10-17"},"syT","Two-anchor overlap"),
    ("em","calcEmb",{"emIn":DATE},"emT","Geometric time fractions"),
    ("sqr","calcSqr",{"sqrIn":"100"},"sqrT","Root multiples and reciprocals"),
    ("lm","calcLM",{"lmPairs":"100,102\n110,113\n120,121","lmT":"100","lmK":"1.25"},"lmOut","Lost motion"),
    ("heat","calcHeat",{"htO":P,"htM":"1","htTol":"0.25"},"htOut","Terrain"),
    ("alert","calcAlert",{"alO":P,"alP":"23500"},"alOut","Local proximity"),
    ("backtest","calcBTest",{"nbO":P,"nbH":H,"nbL":L,"nbTol":"0.15"},"nbOut","Evidence / single-window audit"),
    ("sq144","calcSq144",{"s144In":"1000","s144U":"1","s144Dt":DATE},"s144Out","144 grid and time counts"),
    ("fibtime","calcFibT",{"ftDt":DATE,"ftU":"1"},"ftOut","Fibonacci time"),
    ("instructions","go",{},"pg-instructions","Sourcebook"),
]
TIME_PANELS = {"reversal","pts","sq12","perm","bt","pst","mass","qt","tpe","cyc","dz","sync","em","sq144","fibtime"}
REVISED = {"vibration","angles","hex","sq5","sq12","heat","conf","grid","reversal","cyc","dz","em"}
SOURCE = r"""
({id, handler, values, output}) => {
  const oldCount = JSON.parse(localStorage.getItem('cy_h') || '[]').length;
  const nav = document.querySelector('.nv [data-m="' + id + '"]');
  if (!nav) throw new Error('Missing navigation for '+id);
  nav.click();
  const panel = document.getElementById('pg-'+id);
  if (!panel.classList.contains('on')) throw new Error('Inactive panel: '+id);
  for (const [name, value] of Object.entries(values)) document.getElementById(name).value=value;
  if (id !== 'instructions') {
    const trigger=[...panel.querySelectorAll('[onclick]')].find(el=>el.getAttribute('onclick')===handler+'()');
    const field=[...panel.querySelectorAll('[oninput]')].find(el=>el.getAttribute('oninput').includes(handler));
    if (trigger) trigger.click();
    else if (field) field.dispatchEvent(new Event('input',{bubbles:true}));
    else if (id==='home') document.getElementById('qcIn').dispatchEvent(new Event('input',{bubbles:true}));
    else throw new Error('Missing action in '+id);
  }
  const box=document.getElementById(output), rows=[...box.querySelectorAll('.r')];
  let count=rows.length, first=rows[0]?.querySelector('.vl')?.textContent;
  if (id==='home') {const cells=box.querySelectorAll('.qv');count=cells.length;first=cells[0]?.textContent}
  if (id==='instructions') {count=box.querySelectorAll('.cd').length;first='manual sections'}
  if (id==='numerology') first='retired calculation exercised';
  if (id==='backtest') first=document.getElementById('nbRate').textContent+' touched';
  const hist=JSON.parse(localStorage.getItem('cy_h')||'[]');
  return {count,first:String(first||'').replace(/\s+/g,' ').trim(),alias:hist.length!==oldCount ? hist[0].mod : null};
}
"""
LANDMARKS = """() => ({
  ladder:gnLevels(23450,.4)[5].vl,
  clamp:vbCalc(.25,1).find(x=>x.lb.startsWith('180° down')).v,
  step:(()=>{go('sq9');document.querySelector('#sqIn').value='23450';calcSq9();return document.querySelector('#sqOut .vl').textContent})(),
  ratio:(()=>{go('angles');document.querySelector('#agIn').value='100';calcAng();return document.querySelector('#agOut .vl').textContent})(),
  civil:projD(new Date('2026-10-02T00:00:00Z'),144).toISOString().slice(0,10),
  weekday:(()=>{CY_TD=true;const result=projD(new Date('2025-04-17T00:00:00Z'),1).toISOString().slice(0,10);CY_TD=false;return result})(),
  pivots:[...document.querySelectorAll('#swT .lb')].map(x=>x.textContent.replace(' · ANCHOR','')),
  projection:JSON.parse(localStorage.getItem('cy_h')).find(r=>r.mod==='backtest').res,
  audit:JSON.parse(localStorage.getItem('cy_h')).find(r=>r.mod==='node-backtest').res
})"""

def source(archive):
    with ZipFile(archive) as zipped:
        raw=zipped.read("index.html")
    if hashlib.sha256(archive.read_bytes()).hexdigest()!=ZIP_HASH or hashlib.sha256(raw).hexdigest()!=HTML_HASH:
        raise SystemExit("Archive checksums do not match the pinned v18.2 inputs.")
    original=raw.decode("utf8")
    redacted,n=re.subn(r"^let TDKEY=localStorage\.getItem\('cy_tdk'\).*?$","let TDKEY='';",original,flags=re.M)
    if n!=1:
        raise SystemExit("Unexpected provider initialization. Aborting before the archive is served.")
    ids=re.search(r"const MODS=(\[[^;]+\]);",original).group(1)
    if re.findall(r"'([^']+)'",ids)!=[case[0] for case in CASES]:
        raise SystemExit("Panel inventory differs from pinned v18.2.")
    return redacted

def serve(document):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path.split("?",1)[0] not in ["/","/index.html"]:
                self.send_error(404)
                return
            body=document.encode()
            self.send_response(200)
            self.send_header("Content-Type","text/html; charset=utf-8")
            self.send_header("Content-Length",str(len(body)))
            self.send_header("Cache-Control","no-store")
            self.send_header("Content-Security-Policy",CSP)
            self.end_headers()
            self.wfile.write(body)
        def log_message(self,*unused):
            pass
    with ThreadingHTTPServer(("127.0.0.1",0),Handler) as http:
        print(f"Isolated archive on http://127.0.0.1:{http.server_port}/",flush=True)
        http.serve_forever()

def collect(document):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        exe=os.getenv("CHROMIUM_PATH") or shutil.which("chromium") or shutil.which("google-chrome")
        browser=p.chromium.launch(executable_path=exe,headless=True)
        context=browser.new_context(timezone_id="UTC",locale="en-US",service_workers="block")
        url="https://atelier-baseline.invalid/"
        context.route("**/*",lambda route: route.fulfill(status=200,content_type="text/html; charset=utf-8",headers={"Content-Security-Policy":CSP},body=document) if route.request.url==url else route.abort())
        page=context.new_page()
        page.clock.set_fixed_time(datetime(2026,11,28,12,tzinfo=timezone.utc))
        page.goto(url,wait_until="domcontentloaded")
        results=[]
        for id,handler,values,output,_ in CASES:
            result=page.evaluate(SOURCE,dict(id=id,handler=handler,values=values,output=output))
            if not result["count"] or not result["first"]:
                raise ValueError(f"No observed result for {id}: {result}")
            results.append(result)
        landmarks=page.evaluate(LANDMARKS)
        # Verify the same cross-origin tool an owner can run in the old tab.
        # The old page keeps export/download enabled by its ordinary user event.
        expected=page.evaluate("JSON.parse(localStorage.getItem('cy_h')).length")
        with page.expect_download() as event:
            page.evaluate((PROJECT/"public"/"atelier-bridge.js").read_text(encoding="utf8"))
        download=event.value
        obj=json.loads(download.path().read_text(encoding="utf8"))
        if (download.suggested_filename!="cyphr-atelier-local-backup.json" or
            obj.get("schema")!="cyphr.atelier-backup" or len(obj["history"])!=expected or
            set(obj)!={"schema","version","history","watchlist","preferences","issues"}):
            raise ValueError("The browser-exported legacy backup does not match the original fixture.")
        context.close()
        browser.close()
    return results,landmarks

def ledger(observed, m):
    lines=["# Atelier v18.2 migration ledger","",
        "Generated by replaying the supplied archive in disposable Chromium with its clock fixed at noon UTC on 28 November 2026, locale en-US. The fixture loaded in memory, blocked external requests, and replaced the provider initialization line. Each retained calculation ran its original JavaScript through the original DOM controls.","",
        f"ZIP SHA-256 {ZIP_HASH}. HTML SHA-256 {HTML_HASH}.","",
        "| Legacy ID | Source function | Input controls | Observed output | History alias / storage | Destination | Disposition |",
        "|---|---|---|---|---|---|---|"]
    for (id,fn,values,_,dest),row in zip(CASES,observed):
        inputs=", ".join(str(k)+"="+str(v).replace("\n"," / ") for k,v in values.items()) or "open manual"
        outcome=f"{row['count']} rows · first value {row['first']}"
        if id=="numerology":inputs,outcome="isolated retirement fixture",f"{row['count']} archived rows observed"
        if id=="instructions":outcome=f"{row['count']} manual sections opened"
        dep=(row["alias"]+" / cy_h") if row["alias"] else {"home":"cy_h, cy_wl","instructions":"none","alert":"local reading"}.get(id,"none")
        if id in TIME_PANELS:dep+=", cy_tdays"
        disposition="retired" if id=="numerology" else "versioned / revised" if id in REVISED else "migrated"
        lines.append(f"| {id} | {fn} | {inputs} | {outcome} | {dep} | {dest} | {disposition} |")
    lines+=["","## Additional measured landmarks","",
        f"- The one-hour ladder at 23,450 returned U2 at {m['ladder']:.2f}.",
        f"- Legacy rotation at 0.25 and −180° returned {m['clamp']}. The modern convention records Outside root domain.",
        f"- At 23,450 the first root step was {m['step']}. At 100 the archive ratio labeled 1×8 up was {m['ratio']}.",
        f"- Civil counting gave {m['civil']} for 2 October 2026 plus 144 days. The weekday-only toggle gave {m['weekday']} for 17 April 2025 plus one day. The synthetic closure fixture in GRATICULE advances instead to 21 April.",
        f"- Strict close pivots appeared as {', '.join(m['pivots'])} in newest-first, one-based display order. Modern replay distinguishes zero-based occurrence and confirmation.",
        f"- Projection wrote “{m['projection']}” under history alias backtest. Single-window audit wrote “{m['audit']}” under node-backtest.","",
        "See [migration behavior](migration.md) for storage, compatibility, and intentional corrections.",""]
    return "\n".join(lines)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive",type=Path)
    parser.add_argument("--serve",action="store_true")
    parser.add_argument("--write",action="store_true")
    args=parser.parse_args()
    document=source(args.archive)
    if args.serve:
        serve(document)
        return
    report=ledger(*collect(document))
    target=PROJECT/"docs"/"migration-ledger.md"
    if args.write:
        target.write_text(report,encoding="utf8")
        print("Recorded 37 observed migration rows.")
    elif not target.exists() or report!=target.read_text(encoding="utf8"):
        sys.exit("Observed output differs from the pinned ledger. Review using --write in a copy.")
    else:
        print("Verified 37 original panel results and nine numerical landmarks.")

if __name__=="__main__":
    main()
