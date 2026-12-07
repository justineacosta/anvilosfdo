#!/usr/bin/env python3
"""Extract and syntax-check JSON-LD blocks from a local HTML file."""
import argparse, json, re, sys
from pathlib import Path
PATTERN=re.compile(r'<script\b[^>]*type\s*=\s*["\']application/ld\+json["\'][^>]*>(.*?)</script\s*>',re.I|re.S)
def audit(file):
    html=Path(file).read_text(encoding='utf-8',errors='replace'); blocks=PATTERN.findall(html);issues=[];valid=0
    for i,block in enumerate(blocks,1):
        try: json.loads(block.strip());valid+=1
        except json.JSONDecodeError as e: issues.append({'block':i,'line':e.lineno,'column':e.colno,'error':e.msg})
    return {'file':str(file),'blocks':len(blocks),'validBlocks':valid,'issues':issues,'syntaxValid':not issues}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('file');a=p.parse_args();r=audit(a.file);print(json.dumps(r,indent=2));sys.exit(0 if r['syntaxValid'] else 1)
if __name__=='__main__':main()
