#!/usr/bin/env python3
"""The identifiers of the Apple Watch app and of what stands on the watch's
face, and the two profiles they are signed with.

    asc-ids.py --status
    asc-ids.py --make <folder>

--status reads the identifiers, the profiles and the certificates of the
account, and changes nothing.

--make registers whichever of the two identifiers is not there, makes an App
Store profile for each with the certificate the phone's own widget is signed
with, and writes both in the folder given. A profile already there for that
certificate is taken as it is, and one for an older certificate is left alone:
the new one is named by the day it ends.

The two share what the phone hands them through the keychain, which every
profile allows, so nothing is left to tick by hand at developer.apple.com.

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
WATCH = [(APP + '.watchkitapp', 'Sunnati Watch', 'watch'),
         (APP + '.watchkitapp.widget', 'Sunnati Watch Widget', 'watch-widget')]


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


def ours(name):
    return name == APP or name.startswith(APP + '.')


def identifiers():
    data, _ = everything('/v1/bundleIds?limit=200')
    return {one['attributes']['identifier']: one['id'] for one in data if ours(one['attributes']['identifier'])}


def profiles():
    data, beside = everything('/v1/profiles?limit=200&include=bundleId,certificates')
    found = []
    for one in data:
        whose = [beside[(b['type'], b['id'])]['attributes']['identifier']
                 for b in linked(one, 'bundleId') if (b['type'], b['id']) in beside]
        if whose and ours(whose[0]) and one['attributes']['profileType'] == 'IOS_APP_STORE':
            found.append({'of': whose[0], 'certs': [c['id'] for c in linked(one, 'certificates')], **one['attributes']})
    return found


def allows(content):
    """What a profile allows, read off the list signed inside it."""
    raw = base64.b64decode(content)
    return plistlib.loads(raw[raw.index(b'<?xml'):raw.index(b'</plist>') + 8])['Entitlements']


def status():
    ids = identifiers()
    for name in sorted(set(ids) | {w[0] for w in WATCH}):
        log('identifier %-42s %s' % (name, 'registered' if name in ids else 'not there'))
    for p in sorted(profiles(), key=lambda p: p['of']):
        log('profile    %-42s %s until %s' % (p['of'], p['profileState'], p['expirationDate'][:10]))
    for c in everything('/v1/certificates?limit=200')[0]:
        log('certificate %s until %s' % (c['attributes']['certificateType'], c['attributes']['expirationDate'][:10]))


def make(folder):
    ids, have = identifiers(), profiles()
    phone = [p for p in have if p['of'] == APP + '.widget' and p['profileState'] == 'ACTIVE' and p['certs']]
    if not phone:
        sys.exit("the phone's widget has no profile in use to take the certificate from")
    newest = max(phone, key=lambda p: p['expirationDate'])
    cert, ends = newest['certs'][0], newest['expirationDate'][:10]
    os.makedirs(folder, exist_ok=True)
    for name, title, file in WATCH:
        if name not in ids:
            ids[name] = api('POST', '/v1/bundleIds', {'data': {'type': 'bundleIds', 'attributes': {
                'identifier': name, 'name': title, 'platform': 'IOS'}}})['data']['id']
            log('registered %s' % name)
        good = [p for p in have if p['of'] == name and p['profileState'] == 'ACTIVE' and cert in p['certs']]
        if good:
            content = good[0]['profileContent']
        else:
            taken = {p['name'] for p in have}
            content = api('POST', '/v1/profiles', {'data': {
                'type': 'profiles',
                'attributes': {'name': title if title not in taken else title + ' ' + ends, 'profileType': 'IOS_APP_STORE'},
                'relationships': {
                    'bundleId': {'data': {'type': 'bundleIds', 'id': ids[name]}},
                    'certificates': {'data': [{'type': 'certificates', 'id': cert}]}}}})['data']['attributes']['profileContent']
        may = allows(content)
        team = may['com.apple.developer.team-identifier']
        if may['application-identifier'] != team + '.' + name or team + '.*' not in may.get('keychain-access-groups', []):
            sys.exit('the profile of %s is not what the watch is signed with' % name)
        with open(os.path.join(folder, file + '.mobileprovision'), 'wb') as f:
            f.write(base64.b64decode(content))
        log('%s has its profile, until %s' % (name, ends))


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--status', action='store_true')
    ap.add_argument('--make', metavar='FOLDER')
    a = ap.parse_args()
    if a.make:
        make(a.make)
    if a.status or not a.make:
        status()
