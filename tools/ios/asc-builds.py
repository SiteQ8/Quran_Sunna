import importlib.util, os
spec = importlib.util.spec_from_file_location('release', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'asc-release.py'))
r = importlib.util.module_from_spec(spec); spec.loader.exec_module(r)
got = r.api('GET', '/v1/builds?filter[app]=%s&sort=-uploadedDate&limit=6&include=preReleaseVersion,buildBundles' % r.APP)
beside = {(i['type'], i['id']): i['attributes'] for i in got.get('included', [])}
for b in got['data']:
    a = b['attributes']; rel = b['relationships']
    v = beside.get(('preReleaseVersions', (rel['preReleaseVersion'].get('data') or {}).get('id')), {}).get('version')
    print('BUILD', v, a['version'], a['processingState'], a['uploadedDate'], 'min iOS', a.get('minOsVersion'))
    for x in (rel.get('buildBundles', {}).get('data') or []):
        y = beside.get(('buildBundles', x['id']), {})
        print('   BUNDLE', y.get('bundleId'), y.get('bundleType'), 'files', y.get('fileName'))
