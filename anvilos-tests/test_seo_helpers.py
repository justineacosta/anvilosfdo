import importlib.util
import tempfile
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def load(name,rel):
    spec=importlib.util.spec_from_file_location(name,ROOT/rel);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod
url=load('url_safety','plugins/anvilos-seo/scripts/url_safety.py')
sitemap=load('sitemap_audit','plugins/anvilos-seo/scripts/sitemap_audit.py')
jsonld=load('jsonld_audit','plugins/anvilos-seo/scripts/jsonld_audit.py')
gsc=load('gsc_csv_summary','plugins/anvilos-seo/scripts/gsc_csv_summary.py')
meta=load('meta_audit','plugins/anvilos-seo/scripts/meta_audit.py')
robots=load('robots_audit','plugins/anvilos-seo/scripts/robots_audit.py')
hreflang=load('hreflang_audit','plugins/anvilos-seo/scripts/hreflang_audit.py')
links=load('link_extract','plugins/anvilos-seo/scripts/link_extract.py')
class SeoHelpersTest(unittest.TestCase):
    def test_url_scheme_blocked(self):
        self.assertFalse(url.check_url('file:///etc/passwd')['ok'])
    def test_localhost_blocked_without_dns(self):
        self.assertFalse(url.check_url('http://localhost')['ok'])
    def test_sitemap_valid_local_file(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'s.xml';p.write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.test/</loc></url></urlset>')
            self.assertTrue(sitemap.audit(p)['valid'])
    def test_sitemap_rejects_wrong_root(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'s.xml';p.write_text('<root/>')
            self.assertFalse(sitemap.audit(p)['valid'])
    def test_jsonld_reports_bad_json(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'page.html';p.write_text('<script type="application/ld+json">{bad}</script>')
            self.assertFalse(jsonld.audit(p)['syntaxValid'])
    def test_local_meta_audit(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'page.html';p.write_text('<html lang="en"><head><title>Example</title><meta name="description" content="Useful"><meta name="viewport" content="width=device-width"><link rel="canonical" href="https://example.test/"></head><body><h1>Hello</h1></body></html>')
            self.assertEqual(meta.audit(p)['title'],'Example')
    def test_robots_parser(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'robots.txt';p.write_text('User-agent: *\nDisallow: /private\nSitemap: https://example.test/sitemap.xml\n')
            r=robots.parse(p);self.assertEqual(len(r['groups']),1);self.assertEqual(len(r['sitemaps']),1)
    def test_hreflang_duplicate_detection(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'page.html';p.write_text('<link rel="alternate" hreflang="en" href="/en"><link rel="alternate" hreflang="en" href="/en-us">')
            self.assertTrue(any('Duplicate' in x for x in hreflang.audit(p)['issues']))
    def test_link_extract_classifies_and_flags_empty_anchor(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'page.html';p.write_text('<a href="/about">About</a><a href="https://other.test"></a>')
            r=links.audit(p,'https://example.test/');self.assertEqual(r['links'],2);self.assertEqual(r['emptyAnchorTextCount'],1)
    def test_gsc_summary_weighted_ctr(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'g.csv';p.write_text('Top queries,Clicks,Impressions,CTR,Position\nalpha,2,10,20%,2\nbeta,3,30,10%,4\n')
            result=gsc.summarize(p,'query')
            self.assertEqual(result['totals']['clicks'],5)
            self.assertAlmostEqual(result['totals']['weightedCtr'],0.125)
if __name__=='__main__':unittest.main()
