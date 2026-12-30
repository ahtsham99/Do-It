# TEST BUILD ONLY: pictures of the app's pages in different looks.
import sys, time
from sim import *
ALL = {
    'today': ['paper', 'black', 'blush', 'navy', 'sand', 'electric'],
    'habits': ['paper', 'black', 'blush', 'sand'],
    'goals': ['paper', 'navy', 'sand', 'electric'],
    'countdowns': ['paper', 'black', 'blush', 'navy'],
    'streaks': ['paper', 'navy', 'orange'],
    'reminders': ['paper', 'peach'],
    'progress': ['paper', 'black'],
    'milestones': ['paper', 'navy'],
    'focus': ['paper', 'blush', 'navy'],
    'summit': ['paper'],
    'color': ['paper'], 'fonts': ['paper'], 'widgets': ['paper'],
}
bar(); slow(False); launch(wait=6)
only = sys.argv[1:]
for page, looks in ALL.items():
    if only and page not in only: continue
    to = '/' if page == 'today' else '/' + page
    cmd({'op': 'nav', 'to': to}, wait=1.0)
    for look in looks:
        cmd({'op': 'settings', 'patch': THEMES[look]}, wait=1.1)
        shot(f'{page}-{look}')
    if page not in ('today', 'habits', 'goals', 'focus', 'reminders'): cmd({'op': 'nav', 'to': 'back'}, wait=0.7)
if not only or 'timer' in only:
    cmd({'op': 'nav', 'to': '/focus'}, {'op': 'timer', 'input': {'label': 'Finish the pitch deck'}}, wait=1)
    cmd({'op': 'now', 'at': '2027-01-11T09:47:48'}, {'op': 'expand'}, wait=1.5)
    for look in ['black', 'orange', 'electric', 'mono', 'navy']:
        cmd({'op': 'settings', 'patch': THEMES[look]}, wait=1.6); shot(f'timer-{look}')
    cmd({'op': 'stopTimer'}, {'op': 'now', 'at': '2027-01-11T09:41:00'}, wait=0.8)
if not only or 'done' in only:
    cmd({'op': 'nav', 'to': '/'}, {'op': 'seed', 'o': {'done': ['t1', 't2', 't3', 't4', 't5', 't6']}}, {'op': 'dayDone'}, wait=1.5)
    for look in ['black', 'orange', 'navy', 'blush']:
        cmd({'op': 'settings', 'patch': THEMES[look]}, wait=1.2); shot(f'daydone-{look}')
    cmd({'op': 'dayDone', 'open': False}, wait=0.8)
    for look in ['paper', 'orange', 'sand']:
        cmd({'op': 'settings', 'patch': THEMES[look]}, wait=1.0); shot(f'alldone-{look}')
print('stills done')
