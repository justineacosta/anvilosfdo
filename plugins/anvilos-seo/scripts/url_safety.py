#!/usr/bin/env python3
"""URL preflight only; this module does not fetch URLs."""
import argparse, ipaddress, json, socket, sys
from urllib.parse import urlsplit

def check_url(raw: str, allow_local: bool = False):
    try:
        u = urlsplit(raw)
        if u.scheme not in ('http','https'): return {'ok':False,'reason':'Only http and https schemes are allowed.'}
        if not u.hostname: return {'ok':False,'reason':'URL has no hostname.'}
        if u.username or u.password: return {'ok':False,'reason':'Embedded credentials are not allowed.'}
        try: port=u.port
        except ValueError: return {'ok':False,'reason':'Invalid port.'}
        if port is not None and not (1 <= port <= 65535): return {'ok':False,'reason':'Port out of range.'}
        host=u.hostname.rstrip('.').lower()
        if host in {'localhost','localhost.localdomain'} and not allow_local: return {'ok':False,'reason':'Local hostname blocked.'}
        try: ipaddress.ip_address(host); addresses=[host]
        except ValueError:
            try: addresses=sorted({item[4][0] for item in socket.getaddrinfo(host,port or (443 if u.scheme=='https' else 80),type=socket.SOCK_STREAM)})
            except OSError as exc: return {'ok':False,'reason':f'DNS resolution failed: {exc}'}
        if not addresses: return {'ok':False,'reason':'Hostname did not resolve.'}
        parsed=[ipaddress.ip_address(a) for a in addresses]
        bad=[str(a) for a in parsed if not a.is_global]
        if bad and not allow_local: return {'ok':False,'reason':'Hostname resolves to a non-public address.','addresses':addresses,'blocked':bad}
        return {'ok':True,'scheme':u.scheme,'hostname':host,'port':port,'addresses':addresses,'warning':'Preflight only. A future fetcher must pin the validated IP, revalidate every redirect, and defend against DNS rebinding.'}
    except Exception as exc: return {'ok':False,'reason':f'Invalid URL: {exc}'}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('url');p.add_argument('--allow-local',action='store_true');a=p.parse_args()
    result=check_url(a.url,a.allow_local);print(json.dumps(result,indent=2));sys.exit(0 if result['ok'] else 1)
if __name__=='__main__': main()
