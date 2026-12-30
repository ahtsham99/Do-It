# TEST BUILD ONLY: small helpers to direct the app on the simulator.
import json, os, subprocess, time
W = os.path.expanduser('~/w'); OUT = W + '/out'
SIM = open(W + '/sim').read().strip(); APP = 'app.doit.planner'
_n = int(time.time() * 1000)

def sh(*a, check=False, quiet=True):
    return subprocess.run([str(x) for x in a], check=check, stdout=subprocess.PIPE if quiet else None, stderr=subprocess.STDOUT if quiet else None, text=True)

def simctl(*a, **k): return sh('xcrun', 'simctl', *a, **k)

def bar(at='2027-01-11T09:41:00.000Z', level=100):
    simctl('status_bar', SIM, 'override', '--time', at, '--dataNetwork', 'wifi', '--wifiMode', 'active', '--wifiBars', 3, '--cellularMode', 'active', '--cellularBars', 4, '--batteryState', 'discharging', '--batteryLevel', level, '--operatorName', '')

def data(): return simctl('get_app_container', SIM, APP, 'data').stdout.strip()

_docs = None
def launch(*args, wait=4.0):
    global _docs
    simctl('terminate', SIM, APP)
    docs = data() + '/Documents'
    os.makedirs(docs, exist_ok=True)
    try: os.remove(docs + '/cmd.json')
    except FileNotFoundError: pass
    print(simctl('launch', SIM, APP, *args).stdout.strip())
    _docs = docs
    time.sleep(wait)

def cmd(*ops, wait=0.0):
    global _n
    _n += 1
    tmp = _docs + '/cmd.tmp'
    with open(tmp, 'w') as f: json.dump({'seq': _n, 'ops': list(ops)}, f)
    os.replace(tmp, _docs + '/cmd.json')
    if wait: time.sleep(wait)

def shot(name):
    p = f'{OUT}/{name}.png'
    simctl('io', SIM, 'screenshot', '--type=png', '--mask=ignored', p)
    return p

def tap(x, y): return sh('axe', 'tap', '-x', x, '-y', y, '--udid', SIM)
def hold(x, y, s): return sh('axe', 'touch', '-x', x, '-y', y, '--down', '--up', '--delay', s, '--udid', SIM)
def swipe(x0, y0, x1, y1, s=0.3): return sh('axe', 'swipe', '--start-x', x0, '--start-y', y0, '--end-x', x1, '--end-y', y1, '--duration', s, '--udid', SIM)
def ui(): return sh('axe', 'describe-ui', '--udid', SIM).stdout

def slow(on):
    simctl('spawn', SIM, 'notifyutil', '-s', 'com.apple.UIKit.SimulatorSlowMotionAnimationState', 1 if on else 0, '-p', 'com.apple.UIKit.SimulatorSlowMotionAnimationState')

class Rec:
    def __init__(self, name): self.p = f'{OUT}/{name}.mov'
    def __enter__(self):
        self.t = subprocess.Popen(['xcrun', 'simctl', 'io', SIM, 'recordVideo', '--codec=hevc', '--mask=ignored', '--force', self.p], stderr=subprocess.PIPE, stdout=subprocess.DEVNULL, text=True)
        for line in self.t.stderr:
            if 'Recording started' in line: break
        self.at = time.time(); return self
    def now(self): return time.time() - self.at
    def __exit__(self, *a):
        self.t.send_signal(2); self.t.wait(30)

THEMES = {
    'paper': dict(theme='light', dayBackground='paper', nightColor='forest', displayFont='inter', textFont='inter', logoFont='inter'),
    'black': dict(theme='dark', nightBackground='black', nightColor='forest', displayFont='inter', textFont='inter', logoFont='inter'),
    'blush': dict(theme='light', dayBackground='blush', nightColor='custom', customColor='#D92E63', displayFont='fraunces', textFont='nunito', logoFont='fraunces'),
    'navy': dict(theme='dark', nightBackground='navy', nightColor='custom', customColor='#4C8DFF', displayFont='newsreader', textFont='inter', logoFont='newsreader'),
    'sand': dict(theme='light', dayBackground='sand', nightColor='custom', customColor='#C2410C', displayFont='dm-serif', textFont='dm-sans', logoFont='dm-serif'),
    'peach': dict(theme='light', dayBackground='peach', nightColor='ember', displayFont='playfair', textFont='inter', logoFont='playfair'),
    'orange': dict(theme='dark', nightBackground='black', nightColor='custom', customColor='#EF8A3B', displayFont='inter', textFont='inter', logoFont='inter'),
    'electric': dict(theme='light', dayBackground='paper', nightColor='electric', displayFont='source-serif', textFont='inter', logoFont='source-serif'),
    'mono': dict(theme='dark', nightBackground='matte', nightColor='mono', displayFont='instrument', textFont='inter', logoFont='instrument'),
    'latte': dict(theme='light', dayBackground='latte', nightColor='mono', displayFont='newsreader', textFont='serif', logoFont='newsreader'),
}
