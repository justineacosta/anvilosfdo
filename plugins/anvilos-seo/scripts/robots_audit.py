#!/usr/bin/env python3
"""Parse a local robots.txt file into user-agent groups and directives."""
import argparse, json, sys
from pathlib import Path

def parse(file):
    text=Path(file).read_text(encoding='utf-8-sig',errors='replace');groups=[];sitemaps=[];current=None;issues=[]
    for n,raw in enumerate(text.splitlines(),1):
        line=raw.split('#',1)[0].strip()
        if not line:continue
        if ':' not in line:issues.append(f'Line {n}: directive is missing a colon.');continue
        key,value=(x.strip() for x in line.split(':',1));key=key.lower()
        if key=='sitemap':sitemaps.append(value);continue
        if key=='user-agent':
            if current is None or current.get('has_rules'):
                current={'userAgents':[],'rules':[],'has_rules':False};groups.append(current)
            current['userAgents'].append(value)
        elif key in {'allow','disallow','crawl-delay'}:
            if current is None:issues.append(f'Line {n}: {key} appears before a user-agent group.');continue
            current['rules'].append({'directive':key,'value':value,'line':n});current['has_rules']=True
        else:issues.append(f'Line {n}: unrecognized directive {key!r} (retained only as a warning).')
    return {'file':str(file),'groups':groups,'sitemaps':sitemaps,'issues':issues,'note':'This parser reports directives; it does not implement the full matching algorithm used by search engine crawlers or infer indexing directives.'}
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('file');x=a.parse_args();r=parse(x.file);print(json.dumps(r,indent=2));sys.exit(0 if not r['issues'] else 1)
if __name__=='__main__':main()
