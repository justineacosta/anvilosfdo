#!/usr/bin/env python3
"""Inspect hreflang declarations in a local HTML file."""
from html.parser import HTMLParser
from pathlib import Path
import argparse, json, sys
LANGS=set('aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu'.split())
REGIONS=set('ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh er es et fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug um us uy uz va vc ve vg vi vn vu wf ws ye yt za zm zw'.split())
def valid_code(code):
    """ISO 639-1 language, optional ISO 15924 script, optional ISO 3166-1 alpha-2 region; or x-default."""
    if code=='x-default':return True
    parts=code.split('-')
    if not parts or parts[0] not in LANGS:return False
    rest=parts[1:]
    if rest and len(rest[0])==4 and rest[0].isalpha():rest=rest[1:]
    if not rest:return True
    return len(rest)==1 and rest[0] in REGIONS
class Links(HTMLParser):
    def __init__(self):super().__init__();self.items=[];self.canonical=None
    def handle_starttag(self,tag,attrs):
        if tag.lower()!='link':return
        a={k.lower():v for k,v in attrs if k}
        rel=a.get('rel','').lower().split()
        if 'canonical' in rel and self.canonical is None:self.canonical=(a.get('href') or '').strip()
        if 'alternate' in rel and a.get('hreflang') is not None:self.items.append({'hreflang':a.get('hreflang','').strip().lower(),'href':a.get('href','').strip()})
def audit(file):
    p=Links();p.feed(Path(file).read_text(encoding='utf-8',errors='replace'));issues=[];seen=set()
    for i,x in enumerate(p.items,1):
        if not x['hreflang']:issues.append(f'Declaration {i} has empty hreflang.')
        elif not valid_code(x['hreflang']):issues.append(f'Invalid hreflang code: {x["hreflang"]}')
        if not x['href']:issues.append(f'Declaration {i} has empty href.')
        if x['hreflang'] in seen:issues.append(f'Duplicate hreflang value: {x["hreflang"]}')
        seen.add(x['hreflang'])
    if p.items and 'x-default' not in seen:issues.append('No x-default declaration found; confirm whether a fallback is needed for this site.')
    if p.items and p.canonical and not any(x['href']==p.canonical for x in p.items):issues.append('Missing self-reference: no hreflang declaration points to this page\'s canonical URL.')
    return {'file':str(file),'count':len(p.items),'canonical':p.canonical,'declarations':p.items,'issues':issues,'note':'Codes are checked against ISO 639-1, ISO 15924 and ISO 3166-1 alpha-2 formats; a valid code can still be the wrong one (es-la means Spanish for Laos). The self-reference check needs a canonical link on the page. Reciprocal return links and HTTP status require inspecting the referenced pages; this local check cannot verify them.'}
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('file');x=a.parse_args();r=audit(x.file);print(json.dumps(r,indent=2));sys.exit(0 if not r['issues'] else 1)
if __name__=='__main__':main()
