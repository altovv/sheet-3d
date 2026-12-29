import json, pathlib, re, subprocess, sys, tempfile, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'skills/sheet-3d/scripts'))
import build


class Build(unittest.TestCase):
    def test_data_cannot_break_out_of_its_tag(self):
        evil = 'date,"</script><script>alert(1)</script><!--SCRIPT-->"\n2026-01-01,1\n2026-01-02,2\n2026-01-03,3'
        html = build.build({'csv': evil, 'name': '<img src=x onerror=alert(1)>', 'goals': {}})
        self.assertNotIn('<script>alert(1)', html)
        self.assertNotIn('<img src=x', html)
        blob = re.search(r'id="sheet3d-data">(.*?)</script>', html, re.S).group(1)
        self.assertEqual(json.loads(blob)['csv'], evil)

    def test_no_network(self):
        html = build.build(None)
        self.assertIn("connect-src 'none'", html)
        self.assertIn("default-src 'none'", html)
        for name in ('parse.js', 'viewer.js', 'app.js'):
            self.assertIsNone(re.search(r'\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|\beval\(|new Function|innerHTML|insertAdjacentHTML|document\.write', build.read(name)), name)
        self.assertIsNone(re.search(r'<(?:script|link|img|iframe)[^>]+(?:src|href)=', html.split('id="app"')[0]))

    def test_vendor_files_match_their_checksums(self):
        import hashlib
        rows = re.findall(r'^\| (\S+\.js) \|.*\| ([0-9a-f]{64}) \|$', (build.ASSETS / 'vendor/README.md').read_text(), re.M)
        self.assertEqual(len(rows), 2)
        for name, digest in rows:
            self.assertEqual(hashlib.sha256((build.ASSETS / 'vendor' / name).read_bytes()).hexdigest(), digest, name)

    def test_index_is_current(self):
        self.assertEqual((ROOT / 'index.html').read_text(encoding='utf-8'), build.build(None), 'run: python3 skills/sheet-3d/scripts/build.py -o index.html --force')

    def test_goals_and_overwrite(self):
        self.assertEqual(build.goal('Ad spend=2,000:down'), ('Ad spend', {'goal': 2000.0, 'good': 'down'}))
        with tempfile.TemporaryDirectory() as d:
            out = pathlib.Path(d) / 'a.html'
            cmd = [sys.executable, str(ROOT / 'skills/sheet-3d/scripts/build.py'), str(ROOT / 'examples/daily-shop.csv'), '-o', str(out)]
            self.assertEqual(subprocess.run(cmd, capture_output=True).returncode, 0)
            self.assertNotEqual(subprocess.run(cmd, capture_output=True).returncode, 0)


if __name__ == '__main__':
    unittest.main()
