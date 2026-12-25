#!/usr/bin/env python3
"""The identifiers of the Apple Watch app and of what stands on the watch's
face, and the two profiles they are signed with.

    asc-ids.py --status
    asc-ids.py --make
    asc-ids.py --profiles <folder>

--status reads the identifiers, the profiles and the certificates of the
account, and changes nothing.

--make registers whichever of the two identifiers is not there and turns App
Groups on for it. Which group is not something the api can say, so
tools/ios/group.sh does that after this and before the profiles are made: a
profile holds what its identifier had on the day it was made.

--profiles makes an App Store profile for each, with the certificate the
phone's own widget is signed with, reads in it that the group is there, and
writes both in the folder given. One made before, without the group or for a
certificate no longer used, is replaced.

The key comes from the environment as asc-release.py takes it: ASC_KEY_ID,
ASC_ISSUER_ID and ASC_KEY_P8, or ASC_KEY_PATH.
"""
import argparse
import base64
import importlib.util
import os
import plistlib
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('release', os.path.join(HERE, 'asc-release.py'))
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)
api, log = release.api, release.log

APP = 'com.eworldq8.sunnati'
GROUP = 'group.com.eworldq8.sunnati'
WATCH = [(APP + '.watchkitapp', 'Sunnati Watch'),
         (APP + '.watchkitapp.widget', 'Sunnati Watch Widget')]


def everything(path):
    """All the pages of a list, and what came beside it."""
    data, beside = [], {}
    while path:
        page = api('GET', path)
        data += page.get('data', [])
        for one in page.get('included', []):
            beside[(one['type'], one['id'])] = one
        path = page.get('links', {}).get('next')
    return data, beside


def linked(one, name):
    got = one.get('relationships', {}).get(name, {}).get('data')
    return got if isinstance(got, list) else [got] if got else []


def identifiers():
    data, beside = everything('/v1/bundleIds?limit=200&include=bundleIdCapabilities')
    found = {}
    for one in data:
        name = one['attributes']['identifier']
        if name != APP and not name.startswith(APP + '.'):
            continue
        can = [beside[(c['type'], c['id'])]['attributes']['capabilityType']
               for c in linked(one, 'bundleIdCapabilities') if (c['type'], c['id']) in beside]
        found[name] = {'id': one['id'], 'can': sorted(can), 'platform': one['attributes'].get('platform')}
    return found


def profiles():
    data, beside = everything('/v1/profiles?limit=200&include=bundleId,certificates')
    found = []
    for one in data:
        whose = [beside[(b['type'], b['id'])]['attributes']['identifier']
                 for b in linked(one, 'bundleId') if (b['type'], b['id']) in beside]
        if whose and (whose[0] == APP or whose[0].startswith(APP + '.')):
            found.append({'id': one['id'], 'of': whose[0], 'certs': [c['id'] for c in linked(one, 'certificates')],
                          **one['attributes']})
    return found


def inside(content):
    """What a profile allows, read off the list signed inside it."""
    raw = base64.b64decode(content)
    return plistlib.loads(raw[raw.index(b'<?xml'):raw.index(b'</plist>') + 8])


def groups(content):
    return inside(content).get('Entitlements', {}).get('com.apple.security.application-groups', [])


def status():
    ids = identifiers()
    for name in sorted(ids):
        log('identifier %-42s %s  %s' % (name, ids[name]['platform'], ', '.join(ids[name]['can']) or 'nothing turned on'))
    for name, _ in WATCH:
        if name not in ids:
            log('identifier %-42s not there' % name)
    for p in sorted(profiles(), key=lambda p: p['of']):
        log('profile    %-42s %s  %s until %s  group: %s' % (
            p['of'], p['profileType'], p['profileState'], p['expirationDate'][:10],
            'yes' if GROUP in groups(p['profileContent']) else 'no'))
    for c in everything('/v1/certificates?limit=200')[0]:
        log('certificate %s until %s' % (c['attributes']['certificateType'], c['attributes']['expirationDate'][:10]))


def make():
    ids = identifiers()
    for name, title in WATCH:
        if name not in ids:
            got = api('POST', '/v1/bundleIds', {'data': {'type': 'bundleIds', 'attributes': {
                'identifier': name, 'name': title, 'platform': 'IOS'}}})
            ids[name] = {'id': got['data']['id'], 'can': []}
            log('registered %s' % name)
        if 'APP_GROUPS' not in ids[name]['can']:
            api('POST', '/v1/bundleIdCapabilities', {'data': {
                'type': 'bundleIdCapabilities', 'attributes': {'capabilityType': 'APP_GROUPS', 'settings': []},
                'relationships': {'bundleId': {'data': {'type': 'bundleIds', 'id': ids[name]['id']}}}}})
            log('App Groups turned on for %s' % name)


def write(folder):
    ids, have = identifiers(), profiles()
    store = [p for p in have if p['profileType'] == 'IOS_APP_STORE' and p['profileState'] == 'ACTIVE']
    phone = [p for p in store if p['of'] == APP + '.widget' and p['certs']]
    if not phone:
        sys.exit("the phone's widget has no profile in use to take the certificate from")
    cert = max(phone, key=lambda p: p['expirationDate'])['certs'][0]
    os.makedirs(folder, exist_ok=True)
    for (name, title), file in zip(WATCH, ('watch', 'watch-widget')):
        if name not in ids:
            sys.exit('%s is not registered yet: --make first' % name)
        mine = [p for p in have if p['of'] == name and p['name'] == title]
        good = [p for p in mine if p['profileState'] == 'ACTIVE' and cert in p['certs']
                and GROUP in groups(p['profileContent'])]
        if good:
            content = good[0]['profileContent']
        else:
            for p in mine:
                api('DELETE', '/v1/profiles/' + p['id'])
            content = api('POST', '/v1/profiles', {'data': {
                'type': 'profiles', 'attributes': {'name': title, 'profileType': 'IOS_APP_STORE'},
                'relationships': {
                    'bundleId': {'data': {'type': 'bundleIds', 'id': ids[name]['id']}},
                    'certificates': {'data': [{'type': 'certificates', 'id': cert}]}}}})['data']['attributes']['profileContent']
        if GROUP not in groups(content):
            sys.exit('the profile of %s came without the group %s' % (name, GROUP))
        with open(os.path.join(folder, file + '.mobileprovision'), 'wb') as f:
            f.write(base64.b64decode(content))
        log('profile of %s, with the group, until %s' % (name, inside(content)['ExpirationDate'].date()))


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--status', action='store_true')
    ap.add_argument('--make', action='store_true')
    ap.add_argument('--profiles', metavar='FOLDER')
    a = ap.parse_args()
    if a.make:
        make()
    if a.profiles:
        write(a.profiles)
    if a.status or not (a.make or a.profiles):
        status()
