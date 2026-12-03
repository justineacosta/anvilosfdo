#!/usr/bin/env python3
"""Summarize a Google Search Console CSV export without API access."""
import argparse, csv, json, sys
from pathlib import Path
ALIASES={'query':['Top queries','Query','Queries'],'page':['Top pages','Page','Pages']}
def num(v):
    try:return float(str(v).replace(',','').replace('%','').strip())
    except (TypeError,ValueError):return None
def summarize(file,dimension):
    with Path(file).open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
    if not rows:return {'rows':0,'items':[],'warning':'CSV contains no data rows.'}
    keys=list(rows[0]);
    def find(candidates): return next((k for k in keys if k.lower() in [x.lower() for x in candidates]),None)
    dim=find(ALIASES[dimension]) or keys[0];click=find(['Clicks']);impr=find(['Impressions']);ctr=find(['CTR']);pos=find(['Position','Average position'])
    items=[]
    for row in rows:
        items.append({'dimension':row.get(dim),'clicks':num(row.get(click)) if click else None,'impressions':num(row.get(impr)) if impr else None,'ctr':num(row.get(ctr)) if ctr else None,'position':num(row.get(pos)) if pos else None})
    total_clicks=sum(x['clicks'] or 0 for x in items);total_impr=sum(x['impressions'] or 0 for x in items)
    return {'dimension':dimension,'sourceFile':str(file),'rows':len(items),'totals':{'clicks':total_clicks,'impressions':total_impr,'weightedCtr':total_clicks/total_impr if total_impr else None},'items':items[:50],'note':'This summarizes the supplied export only. Export filters, date range, property, timezone, aggregation, and sampling are not inferred.'}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('file');p.add_argument('--dimension',choices=['query','page'],default='query');a=p.parse_args();r=summarize(a.file,a.dimension);print(json.dumps(r,indent=2));
if __name__=='__main__':main()
