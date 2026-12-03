#!/usr/bin/env python3
"""Extract local HTML links and basic anchor-quality indicators; no network access."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
import argparse, json
class Parser(HTMLParser):
    def __init__(self):super().__init__();self.links=[];self.current=None
    def handle_starttag(self,tag,attrs):
        if tag.lower()=='a':
            a={k.lower():v for k,v in attrs if k};self.current={'href':a.get('href',''),'text':[],'rel':a.get('rel','')}
    def handle_data(self,data):
        if self.current is not None:self.current['text'].append(data.strip())
    def handle_endtag(self,tag):
        if tag.lower()=='a' and self.current is not None:
            self.current['text']=' '.join(x for x in self.current['text'] if x).strip();self.links.append(self.current);self.current=None
def audit(file,base):
    p=Parser();p.feed(Path(file).read_text(encoding='utf-8',errors='replace'));items=[];seen={}
    for x in p.links:
        href=x['href'].strip();absolute=urljoin(base,href) if href else ''
        if absolute:seen[absolute]=seen.get(absolute,0)+1
        parts=urlsplit(absolute)
        items.append({'href':href,'resolvedAgainstBase':absolute,'kind':'fragment' if href.startswith('#') else 'external' if parts.netloc and parts.netloc!=urlsplit(base).netloc else 'internal','anchorText':x['text'],'emptyAnchorText':not bool(x['text']),'rel':x['rel']})
    return {'file':str(file),'base':base,'links':len(items),'emptyAnchorTextCount':sum(x['emptyAnchorText'] for x in items),'duplicateTargets':sorted(k for k,v in seen.items() if v>1),'items':items,'note':'Relative links are resolved against the supplied base URL only; targets are not fetched or verified.'}
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('file');a.add_argument('--base',required=True);x=a.parse_args();print(json.dumps(audit(x.file,x.base),indent=2))
if __name__=='__main__':main()
