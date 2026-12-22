"""Run from the repository root. No USB device, Firebase credentials or patient data."""
import json
from pathlib import Path
import subprocess
import sys
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import build_opener, ProxyHandler

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'live_demo'))
import practice_server as server  # server.py is the server of the main app
from practice.page import build_page, standalone


def serial_line(shares):
    # Numeric labels, corner names, delta, raw value and whitespace match both .ino files.
    return '   '.join(f'{i} {name}: {n} (raw {1000000+n})'
                      for i, (name, n) in enumerate(zip(server.NAMES, shares), 1)) + '   \r\n'


class Bridge(unittest.TestCase):
    def setUp(self):
        for cell in server.cells:
            cell.update(raw=None, zero=None, status="waiting")
        server.parse_line(serial_line([0]*4))

    def test_orientation_and_sign(self):
        for i, expected in enumerate([[-320,115],[320,115],[-320,-115],[320,-115]]):
            load = [0]*4
            load[i] = 50000 if i%2 else -50000
            server.parse_line(serial_line(load))
            self.assertEqual(server.practice_frame()['point'],expected)

    def test_attach_after_firmware_tare(self):
        for cell in server.cells:
            cell['zero'] = None
        server.parse_line(serial_line([-50000,50000,50000,-50000]))
        self.assertEqual(server.practice_frame()['point'],[0,0])

    def test_invalid_or_incomplete_packet_is_not_a_new_position(self):
        good = serial_line([100000]*4)
        for bad in ['NO SIGNAL','FULL SCALE','FULL SCALE - check cell wires','corrupt']:
            server.parse_line(good)
            before=server.practice_frame()
            server.parse_line(good.replace('100000 (raw 1100000)',bad,1))
            self.assertFalse(server.practice_frame()['ok'])
            self.assertIsNone(server.practice_frame()['point'])
            server.parse_line(good)
            self.assertGreater(server.practice_frame()['breaks'],before['breaks'])
        server.parse_line(good.split('4 BR')[0])
        self.assertFalse(server.practice_frame()['ok'])
        server.parse_line(good.replace('3 BL','3 FL'))
        self.assertFalse(server.practice_frame()['ok'])

    def test_signal_age_and_short_step_off(self):
        with patch.object(server.time,'monotonic',return_value=123) as now:
            good=serial_line([150000]*4)
            server.parse_line(good)
            token=server.practice_frame()['breaks']
            server.parse_line(serial_line([0]*4))
            self.assertFalse(server.practice_frame()['on'])
            server.parse_line(good)
            self.assertGreater(server.practice_frame()['breaks'],token)
            now.return_value=124
            self.assertEqual(server.practice_frame()['age'],1000)

    def test_practice_server_isolated_from_bench(self):
        httpd=server.make_server(0)
        threading.Thread(target=httpd.serve_forever,daemon=True).start()
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        opener=build_opener(ProxyHandler({}))
        def get(path):
            with opener.open('http://127.0.0.1:%s%s'%(httpd.server_port,path),timeout=3) as resp:
                return resp.read()
        for path in ('/','/patient','/therapist'):
            self.assertEqual(get(path),build_page().encode())
        self.assertEqual(set(json.loads(get('/practice-data'))),{'at','sample','age','ok','on','breaks','point'})
        for path in ('/size','/data','/api/cloud-history','/test/start','/check','/tare'):
            with self.assertRaises(HTTPError) as raised:
                get(path)
            self.assertEqual(raised.exception.code,404)
        self.assertIsNone(server.firebase_db)

    def test_embedded_page_matches_pc_and_demo_is_separate(self):
        packed=(ROOT/'ESP32/physio_board/practice.h').read_text(encoding='utf8')
        self.assertIn('R"=====('+build_page()+')=====";',packed)
        self.assertIn('<html lang="en" data-demo="no">',build_page())
        self.assertIn('<html lang="en" data-standalone data-demo="yes">',standalone())
        self.assertNotIn('data-standalone data-demo',build_page(True))
        self.assertNotIn('https://',build_page())

    def test_bench_checker_accepts_good_and_rejects_reversed_wiring(self):
        import check_board
        def packets(reverse):
            coords=[None,(0,0), (30 if reverse else -30,0), (30,0), (0,25), (0,-25), None]
            for i,point in enumerate(coords):
                for j in range(10):
                    yield dict(sample=i*10+j,at=(i*10+j)*100,point=point,age=5,
                               ok=True,on=point is not None,breaks=0)
        with patch.object(check_board.time,'sleep'), patch('builtins.print'):
            check_board.check(iter(packets(False)).__next__,lambda _:None)
            with self.assertRaisesRegex(ValueError,'left'):
                check_board.check(iter(packets(True)).__next__,lambda _:None)

    def test_synthetic_serial_to_javascript(self):
        # Static centre, left/right and forward/back, generated before parsing.
        frames=[]
        with patch.object(server.time,'monotonic',return_value=1000) as now:
            for i in range(181):
                now.return_value=1000+0.1*i
                x,y=(0,0) if i<=20 else [(-33,0),(0,0),(33,0),(0,0),(0,29),(0,0),(0,-29),(0,0)][((i-21)//10)%8]
                shares=[round(200000*(1+sx*x/320)*(1+sy*y/115)) for sx,sy in [(-1,1),(1,1),(-1,-1),(1,-1)]]
                server.parse_line(serial_line(shares))
                frames.append(server.practice_frame())
        js="""
        const {roundFor,advance,summary}=require('./live_demo/practice/model.js');
        const frames=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
        const r=roundFor({type:'trail',seconds:15,level:0});
        for(const d of frames) advance(r,d);
        console.log(JSON.stringify(summary(r)));
        """
        out=subprocess.run(['node','-e',js],cwd=ROOT,input=json.dumps(frames),text=True,
                           capture_output=True,check=True)
        result=json.loads(out.stdout)
        self.assertTrue(result['done'])
        self.assertEqual(result['hits'],15)
        self.assertEqual(result['elapsed'],15000)
        self.assertEqual(result['pauses'],0)


if __name__=='__main__':
    unittest.main()
