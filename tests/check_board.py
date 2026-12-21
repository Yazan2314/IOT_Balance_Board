"""Interactive, read-only bench check for a connected board. Use test loads only."""
import argparse
import json
import statistics
import time
from urllib.request import build_opener, ProxyHandler

ORIGIN = {'usb':'http://127.0.0.1:8765', 'wifi':'http://192.168.4.1'}


def collect(read, loaded):
    points=[]
    previous=None
    start=time.monotonic()
    while len(points)<10:
        if time.monotonic()-start>5:
            raise ValueError('Too few new readings')
        frame=read()
        if not frame['ok'] or frame['age']>550 or frame['on']!=loaded:
            raise ValueError('Check connection, zero and test load')
        if previous is not None:
            if frame['sample']==previous['sample']:
                time.sleep(.05)
                continue
            if (not 0<frame['at']-previous['at']<=550 or
                    (loaded and frame['breaks']!=previous['breaks'])):
                raise ValueError('Interrupted readings')
        previous=frame
        points.append(frame['point'])
        time.sleep(.08)
    if loaded:
        return tuple(statistics.median(v) for v in zip(*points))


def check(read, ask=input):
    ask('Start with the empty deck. Press Enter when ready. ')
    collect(read,False)
    ask('Place a stable test load at the centre. Press Enter once settled. ')
    centre=collect(read,True)
    for name,axis,sign in [('left',0,-1),('right',0,1),('front',1,1),('back',1,-1)]:
        ask(f'Move the same load toward the {name} of the deck. Press Enter once settled. ')
        point=collect(read,True)
        # A small dead band for this direction check, not a calibration tolerance.
        if sign*(point[axis]-centre[axis])<5:
            raise ValueError('Direction check failed for '+name)
        print('PASS',name)
    ask('Remove the load. Press Enter after the deck settles. ')
    collect(read,False)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('transport',choices=ORIGIN)
    origin=ORIGIN[parser.parse_args().transport]
    opener=build_opener(ProxyHandler({}))

    def get(path):
        with opener.open(origin+path,timeout=2) as response:
            return response.read()

    try:
        if b'<html lang="en" data-demo="no">' not in get('/'):
            raise ValueError('Expected the live practice app. Disable demo and bench modes.')
        check(lambda:json.loads(get('/practice-data')))
        print('PASS empty, centre, four directions and unload. Continue with the supervised workflow checklist.')
    except (ValueError, OSError, KeyError, TypeError) as error:
        raise SystemExit('CHECK INCOMPLETE — '+str(error))
