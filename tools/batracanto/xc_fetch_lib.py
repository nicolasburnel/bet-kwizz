import json, os, sys, time, urllib.request
KEY = os.environ.get('XC_KEY', '').strip()
def get(url, raw=False):
    for k in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Batracanto/0.1 (github.com/nicolasburnel)'})
            with urllib.request.urlopen(req, timeout=90) as r:
                time.sleep(0.3); return r.read() if raw else json.load(r)
        except Exception as e:
            print('retry', k, e, file=sys.stderr); time.sleep(4 * (k + 1))
    return None
