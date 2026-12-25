#!/usr/bin/env python3
"""The certificates of the account, when each was issued, who made it and which
profiles are signed with it. Reads, and changes nothing."""
import base64
import importlib.util
import os

from cryptography import x509

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('release', os.path.join(HERE, 'asc-release.py'))
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)
api, log = release.api, release.log


def everything(path):
    data, beside = [], {}
    while path:
        page = api('GET', path)
        data += page.get('data', [])
        for one in page.get('included', []) or []:
            beside[(one['type'], one['id'])] = one
        path = (page.get('links') or {}).get('next')
    return data, beside


def look():
    """Each certificate, with the profiles that hold it."""
    held = {}
    profiles, _ = everything('/v1/profiles?limit=200&include=bundleId,certificates')
    for p in profiles:
        for c in ((p.get('relationships') or {}).get('certificates') or {}).get('data') or []:
            held.setdefault(c['id'], []).append('%s %s' % (p['attributes']['profileType'], p['attributes']['profileState']))
    found = []
    for c in everything('/v1/certificates?limit=200')[0]:
        at = c['attributes']
        cert = x509.load_der_x509_certificate(base64.b64decode(at['certificateContent']))
        found.append({'id': c['id'], 'type': at['certificateType'], 'issued': cert.not_valid_before_utc.strftime('%Y-%m-%d %H:%M'),
                      'until': at['expirationDate'][:10], 'by_key': 'Created via API' in (at.get('name') or '') + (at.get('displayName') or ''),
                      'tail': (at.get('serialNumber') or '')[-6:], 'held': held.get(c['id'], [])})
    return found, profiles


if __name__ == '__main__':
    certs, profiles = look()
    for c in sorted(certs, key=lambda c: c['issued']):
        log('certificate ..%s %s issued %s until %s, made with the key: %s, held by %s'
            % (c['tail'], c['type'], c['issued'], c['until'], 'yes' if c['by_key'] else 'no', ', '.join(c['held']) or 'no profile'))
    # the profiles that are of no use, or that were made on the day of the trials
    import plistlib
    whose = {}
    for i in everything('/v1/bundleIds?limit=200')[0]:
        whose[i['id']] = i['attributes']['identifier']
    for p in profiles:
        raw = base64.b64decode(p['attributes']['profileContent'])
        made = plistlib.loads(raw[raw.index(b'<?xml'):raw.index(b'</plist>') + 8])['CreationDate'].strftime('%Y-%m-%d %H:%M')
        of = whose.get((((p.get('relationships') or {}).get('bundleId') or {}).get('data') or {}).get('id'), '')
        if p['attributes']['profileState'] != 'ACTIVE' or made >= '2026-12-25':
            log('profile of %s, %s, made %s, name of %d letters' % (of if 'sunnati' in of else 'another app', p['attributes']['profileState'], made, len(p['attributes']['name'])))
    kinds = {}
    for p in profiles:
        k = '%s %s' % (p['attributes']['profileType'], p['attributes']['profileState'])
        kinds[k] = kinds.get(k, 0) + 1
    log('profiles: %s' % ', '.join('%d %s' % (n, k) for k, n in sorted(kinds.items())))

    # The one certificate Ali said on 25 December 2026 to do away with: made that
    # day in a failed try, for development, and signing nothing. Anything else
    # than exactly that stops here.
    import sys
    if len(sys.argv) == 3 and sys.argv[1] == '--revoke':
        one = [c for c in certs if c['tail'] == sys.argv[2]]
        if len(one) != 1 or one[0]['type'] != 'DEVELOPMENT' or not one[0]['by_key'] or one[0]['held'] or not one[0]['issued'].startswith('2026-12-25'):
            raise SystemExit('that is not the certificate meant, and nothing was revoked')
        api('DELETE', '/v1/certificates/' + one[0]['id'])
        log('revoked ..%s' % one[0]['tail'])
        log('left: %s' % ', '.join(sorted('..%s %s' % (c['tail'], c['type']) for c in look()[0])))
