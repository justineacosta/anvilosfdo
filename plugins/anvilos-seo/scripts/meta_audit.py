#!/usr/bin/env python3
"""Inspect title/meta/canonical/headings from a local HTML document."""
from html.parser import HTMLParser
from pathlib import Path
import argparse, json, sys
class PageParser(HTMLParser):
    def __init__(self): super().__init__(); self.title=False; self.title_text=[]; self.metas=[]; self.canonical=[]; self.h1=0; self.lang=None; self.viewport=False
    def handle_starttag(self,tag,attrs):
        a={k.lower():v for k,v in attrs if k}
        if tag.lower()=='html': self.lang=a.get('lang')
        if tag.lower()=='title': self.title=True
        if tag.lower()=='h1': self.h1+=1
        if tag.lower()=='meta': self.metas.append(a)
        if tag.lower()=='meta' and (a.get('name','').lower()=='viewport'): self.viewport=True
        if tag.lower()=='link' and 'canonical' in a.get('rel','').lower().split(): self.canonical.append(a.get('href'))
    def handle_endtag(self,tag):
        if tag.lower()=='title': self.title=False
    def handle_data(self,data):
        if self.title:self.title_text.append(data.strip())
def audit(file):
    p=PageParser();p.feed(Path(file).read_text(encoding='utf-8',errors='replace'))
    meta={x.get('name','').lower():x.get('content','') for x in p.metas if x.get('name')}
    og={x.get('property','').lower():x.get('content','') for x in p.metas if x.get('property','').lower().startswith('og:')}
    title=' '.join(x for x in p.title_text if x).strip();desc=meta.get('description','').strip();issues=[]
    if not title:issues.append('Missing title element or empty title.')
    if not desc:issues.append('Missing meta description.')
    if p.h1==0:issues.append('No H1 heading detected.')
    if p.h1>1:issues.append(f'Multiple H1 headings detected: {p.h1}. Review hierarchy; multiple H1 is not automatically an error.')
    if not p.lang:issues.append('HTML lang attribute missing.')
    if not p.viewport:issues.append('Viewport meta missing.')
    if len(p.canonical)>1:issues.append('Multiple canonical link elements detected.')
    if p.canonical and not p.canonical[0]:issues.append('Canonical href is empty.')
    robots={k:meta[k] for k in ('robots','googlebot','googlebot-news','bingbot') if k in meta}
    for k,v in robots.items():
        if 'noindex' in v.lower().replace(' ',''):issues.append(f'Meta {k} contains noindex: this page asks search engines not to index it.')
    return {'file':str(file),'title':title,'titleCharacters':len(title),'description':desc,'descriptionCharacters':len(desc),'h1Count':p.h1,'htmlLang':p.lang,'canonical':p.canonical,'metaRobots':robots,'openGraphTitle':og.get('og:title'),'issues':issues,'note':'This is a source-level local HTML check, not a ranking assessment or rendered-page audit. An X-Robots-Tag HTTP header can also set noindex; check supplied response headers for it.'}
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('file');x=a.parse_args();r=audit(x.file);print(json.dumps(r,indent=2));sys.exit(0 if not r['issues'] else 1)
if __name__=='__main__':main()
