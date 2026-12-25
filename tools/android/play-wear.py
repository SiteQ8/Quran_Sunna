"""Reads what Play offers the watch, in an edit that is thrown away."""
import importlib.util, json, os
spec = importlib.util.spec_from_file_location('pu', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'play-upload.py'))
pu = importlib.util.module_from_spec(spec); spec.loader.exec_module(pu)
tok = pu.token(json.loads(os.environ['PLAY_SERVICE_ACCOUNT']))
base = f'{pu.API}/{pu.PACKAGE}'
edit = pu.call('POST', f'{base}/edits', tok, {})['id']
def tracks():
    return [t['track'] for t in pu.call('GET', f'{base}/edits/{edit}/tracks', tok).get('tracks', [])]
try:
    print('WEAR tracks now:', tracks())
    for name in ('wear:production', 'wear:qa', 'wear:beta', 'wear:internal'):
        try: print('WEAR', name, json.dumps(pu.call('GET', f'{base}/edits/{edit}/tracks/{name}', tok))[:300])
        except RuntimeError as e: print('WEAR', name, str(e)[:300])
    for body in ({'track': 'wear:watches', 'type': 'CLOSED_TESTING', 'formFactor': 'WEAR'}, {'track': 'watches', 'type': 'CLOSED_TESTING', 'formFactor': 'WEAR'}):
        try: print('WEAR create', body['track'], json.dumps(pu.call('POST', f'{base}/edits/{edit}/tracks', tok, body))[:300])
        except RuntimeError as e: print('WEAR create', body['track'], str(e)[:400])
    print('WEAR tracks after:', tracks())
finally:
    pu.call('DELETE', f'{base}/edits/{edit}', tok)
    print('WEAR edit thrown away')
