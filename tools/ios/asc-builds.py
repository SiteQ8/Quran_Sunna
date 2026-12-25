import importlib.util, os
spec = importlib.util.spec_from_file_location('release', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'asc-release.py'))
r = importlib.util.module_from_spec(spec); spec.loader.exec_module(r)
g = r.api('GET', '/v1/betaGroups?filter[app]=%s&limit=20' % r.APP)
print('GROUPS', len(g['data']))
for x in g['data']:
    a = x['attributes']
    n = r.api('GET', '/v1/betaGroups/%s/betaTesters?limit=50' % x['id'])['data']
    print('GROUP', 'internal' if a.get('isInternalGroup') else 'external', 'all builds' if a.get('hasAccessToAllBuilds') else 'chosen builds', 'testers', len(n), [t['attributes'].get('inviteType') for t in n], [t['attributes'].get('state') for t in n])
b = r.api('GET', '/v1/builds?filter[app]=%s&sort=-uploadedDate&limit=1&include=buildBetaDetail' % r.APP)
for i in b.get('included', []): print('BETA', i['attributes'])
