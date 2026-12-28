# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Pack JPL SBDB and CelesTrak CSV snapshots. Original URLs in SOURCE_NOTICE.md."""
import csv, datetime, json, math, sys
from pathlib import Path
root=Path(sys.argv[1])
items=[]
ids=set()
for ident,name,jd,a,e,i,node,w,m,n,d in json.loads((root/'exact.json').read_text())['data']+json.loads((root/'neo.json').read_text())['data']:
    if ident in ids:continue
    ids.add(ident)
    if float(a)<5.5 and float(e)<1 and d:
        items.append(['rock',ident,name or str(ident),round((float(jd)-2440587.5)*86400000),float(a)*149597870.7,*map(float,[e,i,node,w,m,n]),float(d)/2])
seen=set()
for file in ['active','debris','iridium']:
    for index,row in enumerate(csv.DictReader(open(root/(file+'.csv')))):
        cat=int(row['NORAD_CAT_ID'])
        if cat in seen:continue
        if file=='active' and index%8 and cat not in [25544,48274,20580]:continue
        if file!='active' and 'DEB' not in row['OBJECT_NAME']: continue
        n=float(row['MEAN_MOTION'])
        a=(398600.4355/(n*math.tau/86400)**2)**(1/3)
        if a>50000 or a*(1-float(row['ECCENTRICITY']))<6500:continue
        seen.add(cat)
        ms=round(datetime.datetime.fromisoformat(row['EPOCH']+'+00:00').timestamp()*1000)
        active=file=='active'
        items.append(['sat' if active else 'debris',cat,row['OBJECT_NAME'],ms,a,*[float(row[k]) for k in ['ECCENTRICITY','INCLINATION','RA_OF_ASC_NODE','ARG_OF_PERICENTER','MEAN_ANOMALY']],n*360,.005 if active else .00075,float(row['BSTAR'])])
for kind in ['rock','sat','debris']:
    print(kind,len([t for t in items if t[0]==kind]))
Path('public/objects.json').write_text(json.dumps(items,separators=(',',':')))
