#!/usr/bin/env python3
"""Inspect hreflang declarations in a local HTML file."""
from html.parser import HTMLParser
from pathlib import Path
import argparse, json, sys
class Links(HTMLParser):
    def __init__(self):super().__init__();self.items=[]
    def handle_starttag(self,tag,attrs):
        if tag.lower()!='link':return
        a={k.lower():v for k,v in attrs if k}
        if 'alternate' in a.get('rel','').lower().split() and a.get('hreflang') is not None:self.items.append({'hreflang':a.get('hreflang','').strip().lower(),'href':a.get('href','').strip()})
def audit(file):
    p=Links();p.feed(Path(file).read_text(encoding='utf-8',errors='replace'));issues=[];seen=set()
    for i,x in enumerate(p.items,1):
        if not x['hreflang']:issues.append(f'Declaration {i} has empty hreflang.')
        if not x['href']:issues.append(f'Declaration {i} has empty href.')
        if x['hreflang'] in seen:issues.append(f'Duplicate hreflang value: {x["hreflang"]}')
        seen.add(x['hreflang'])
    if p.items and 'x-default' not in seen:issues.append('No x-default declaration found; confirm whether a fallback is needed for this site.')
    return {'file':str(file),'count':len(p.items),'declarations':p.items,'issues':issues,'note':'Reciprocal return links, HTTP status, canonical consistency, and language correctness require inspecting the referenced pages; this local check cannot verify them.'}
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('file');x=a.parse_args();r=audit(x.file);print(json.dumps(r,indent=2));sys.exit(0 if not r['issues'] else 1)
if __name__=='__main__':main()
