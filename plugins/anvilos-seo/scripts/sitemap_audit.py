#!/usr/bin/env python3
"""Validate a local XML sitemap file; performs no network access."""
import argparse, json, sys
from collections import Counter
from pathlib import Path
import xml.etree.ElementTree as ET
NS={'sm':'http://www.sitemaps.org/schemas/sitemap/0.9'}
def audit(file):
    p=Path(file); result={'file':str(p),'valid':False,'type':None,'count':0,'issues':[]}
    try:
        if p.stat().st_size > 50_000_000: result['issues'].append('File exceeds the 50 MB safety limit.'); return result
        root=ET.parse(p).getroot()
    except (OSError,ET.ParseError) as e: result['issues'].append(f'XML parse error: {e}');return result
    tag=root.tag.split('}')[-1]; result['type']=tag
    if tag=='urlset': entries=root.findall('sm:url',NS); result['count']=len(entries)
    elif tag=='sitemapindex': entries=root.findall('sm:sitemap',NS); result['count']=len(entries)
    else: result['issues'].append(f'Unexpected root element: {tag}');return result
    if not entries: result['issues'].append('No sitemap entries found.')
    locs=[]
    for i,e in enumerate(entries,1):
        loc=e.find('sm:loc',NS)
        if loc is None or not (loc.text or '').strip(): result['issues'].append(f'Entry {i} has no loc value.')
        else: locs.append(loc.text.strip())
    duplicates=sorted(u for u,count in Counter(locs).items() if count>1)
    if duplicates: result['issues'].append(f'Duplicate loc values: {len(duplicates)}')
    if len(entries)>50000: result['issues'].append('Entry count exceeds the 50,000 URL protocol limit.')
    result['valid']=not result['issues'];result['uniqueLocCount']=len(set(locs));return result
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('file');a=p.parse_args();r=audit(a.file);print(json.dumps(r,indent=2));sys.exit(0 if r['valid'] else 1)
if __name__=='__main__':main()
