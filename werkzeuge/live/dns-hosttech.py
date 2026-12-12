#!/usr/bin/env python3
"""
DNS von aderapartner.ch und aderaimmobilien.ch zu hosttech holen.

Heute liegen die DNS-Zonen bei Unity Systems (ns1-3.unity-systems.ch). Die Firma
ist in Liquidation. Fallen deren Nameserver aus, gehen Website UND E-Mail
(Microsoft 365) nicht mehr. Die Domains sind bei hosttech registriert, also
kommen die Zonen in den DNS-Editor von hosttech.

Ablauf (Details im README von website-neu, Abschnitt «Livegang»):
  1. python3 -I dns-hosttech.py                 Plan zeigen, mit dem heutigen DNS vergleichen
  2. python3 -I dns-hosttech.py --hosttech      zusätzlich die Zonen bei hosttech lesen
  3. python3 -I dns-hosttech.py --anlegen       fehlende Zonen bei hosttech anlegen, mit allen
                                                Einträgen (Website zeigt vorerst noch auf
                                                den alten Server)
  4. Im Kundencenter von hosttech: DNSSEC der Domain ausschalten, warten (mind. 2 Std.),
     dann die Nameserver auf hosttech umstellen.
  5. python3 -I dns-hosttech.py --web-ip 1.2.3.4 [--web-ipv6 …] [--spf-hoster]
                                                Website auf das neue Hosting zeigen lassen

API-Token von hosttech (Kundencenter, DNS-Editor, «API»):
  Auf dem eigenen PC:  export HOSTTECH_TOKEN='…'   (nur in der Konsole, nie ins Git oder per Mail)
  In der Claude-Umgebung liegt er als Netzwerk-Secret, der Proxy setzt ihn ein. Ohne
  HOSTTECH_TOKEN schickt das Skript nur einen Platzhalter.
Das Skript löscht nie Einträge.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request

API = 'https://api.ns1.hosttech.eu/api/user/v1'
DOH = 'https://dns.google/resolve'
UA = {'User-Agent': 'dns-check/1.0'}
TTL = 3600
ALTER_WEBSERVER = '91.192.101.6'          # Unity Systems, alte WordPress-Seite
SPF_MICROSOFT = 'include:spf.protection.outlook.com'
SPF_HOSTTECH = 'include:_spf.mail.hostserv.eu'   # Mailserver der hosttech-Webhostings (vor Gebrauch prüfen)
DOMAINS = ['aderapartner.ch', 'aderaimmobilien.ch']


def plan(domain, web_ip=None, web_ipv6=None, spf_hoster=False):
    """Alle Einträge einer Zone. Microsoft 365 genau wie heute bei Unity Systems."""
    mx = domain.replace('.', '-') + '.mail.protection.outlook.com'
    spf = 'v=spf1 ' + SPF_MICROSOFT + (' ' + SPF_HOSTTECH if spf_hoster else '') + ' -all'
    ip = web_ip or ALTER_WEBSERVER
    r = [
        {'type': 'A', 'name': '', 'ipv4': ip, 'ttl': TTL, 'comment': 'Website'},
        {'type': 'A', 'name': 'www', 'ipv4': ip, 'ttl': TTL, 'comment': 'Website'},
        {'type': 'MX', 'ownername': '', 'name': mx, 'pref': 0, 'ttl': TTL, 'comment': 'Microsoft 365'},
        {'type': 'TXT', 'name': '', 'text': spf, 'ttl': TTL, 'comment': 'SPF'},
        {'type': 'TXT', 'name': '_dmarc', 'text': 'v=DMARC1; p=reject; pct=100', 'ttl': TTL, 'comment': 'DMARC'},
        {'type': 'CNAME', 'name': 'autodiscover', 'cname': 'autodiscover.outlook.com', 'ttl': TTL, 'comment': 'Microsoft 365'},
        {'type': 'CNAME', 'name': 'sip', 'cname': 'sipdir.online.lync.com', 'ttl': TTL, 'comment': 'Microsoft 365'},
        {'type': 'CNAME', 'name': 'lyncdiscover', 'cname': 'webdir.online.lync.com', 'ttl': TTL, 'comment': 'Microsoft 365'},
        {'type': 'CNAME', 'name': 'enterpriseregistration', 'cname': 'enterpriseregistration.windows.net', 'ttl': TTL, 'comment': 'Microsoft 365'},
        {'type': 'CNAME', 'name': 'enterpriseenrollment', 'cname': 'enterpriseenrollment-s.manage.microsoft.com', 'ttl': TTL, 'comment': 'Microsoft 365'},
        {'type': 'SRV', 'service': '_sip._tls', 'priority': 100, 'weight': 1, 'port': 443, 'target': 'sipdir.online.lync.com', 'ttl': TTL, 'comment': 'Microsoft 365'},
        {'type': 'SRV', 'service': '_sipfederationtls._tcp', 'priority': 100, 'weight': 1, 'port': 5061, 'target': 'sipfed.online.lync.com', 'ttl': TTL, 'comment': 'Microsoft 365'},
    ]
    if web_ipv6:
        r[2:2] = [{'type': 'AAAA', 'name': '', 'ipv6': web_ipv6, 'ttl': TTL, 'comment': 'Website'},
                  {'type': 'AAAA', 'name': 'www', 'ipv6': web_ipv6, 'ttl': TTL, 'comment': 'Website'}]
    return r


def fqdn(domain, name):
    return domain if not name else name + '.' + domain


def wert(rec):
    """Vergleichbarer Wert eines Eintrags (wie im öffentlichen DNS)."""
    t = rec['type']
    if t == 'A':
        return rec['ipv4']
    if t == 'AAAA':
        return rec['ipv6']
    if t == 'CNAME':
        return rec['cname'].rstrip('.') + '.'
    if t == 'MX':
        return '%d %s.' % (rec['pref'], rec['name'].rstrip('.'))
    if t == 'TXT':
        return rec['text']
    if t == 'SRV':
        return '%d %d %d %s.' % (rec['priority'], rec['weight'], rec['port'], rec['target'].rstrip('.'))
    return ''


def name_of(rec, domain):
    if rec['type'] == 'MX':
        return fqdn(domain, rec.get('ownername', ''))
    if rec['type'] == 'SRV':
        return fqdn(domain, rec['service'])
    return fqdn(domain, rec.get('name', ''))


def oeffentlich(name, typ):
    q = urllib.request.Request(DOH + '?name=' + name + '&type=' + typ, headers=UA)
    with urllib.request.urlopen(q, timeout=20) as f:
        d = json.load(f)
    code = {'A': 1, 'AAAA': 28, 'CNAME': 5, 'MX': 15, 'TXT': 16, 'SRV': 33, 'NS': 2, 'DS': 43}[typ]
    return [a['data'].strip('"') for a in d.get('Answer') or [] if a.get('type') == code]


def api(method, pfad, body=None):
    daten = json.dumps(body).encode() if body is not None else None
    q = urllib.request.Request(API + pfad, data=daten, method=method, headers={
        **UA, 'Accept': 'application/json', 'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + (os.environ.get('HOSTTECH_TOKEN', '').strip() or 'platzhalter')})  # sonst setzt der Proxy ihn ein
    try:
        with urllib.request.urlopen(q, timeout=30) as f:
            return json.load(f)
    except urllib.error.HTTPError as e:
        text = e.read().decode('utf-8', 'replace')[:400]
        sys.exit('hosttech-API %s %s: HTTP %s %s' % (method, pfad, e.code, text))


def zonen_hosttech():
    return {z['name']: z for z in api('GET', '/zones').get('data', [])}


def main():
    p = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    p.add_argument('--hosttech', action='store_true', help='Zonen bei hosttech lesen und vergleichen')
    p.add_argument('--anlegen', action='store_true', help='fehlende Zonen bei hosttech anlegen')
    p.add_argument('--web-ip', help='IPv4 des neuen Hostings (A für @ und www)')
    p.add_argument('--web-ipv6', help='IPv6 des neuen Hostings (AAAA für @ und www)')
    p.add_argument('--spf-hoster', action='store_true', help='Mailserver von hosttech im SPF erlauben (Kontaktformular)')
    a = p.parse_args()

    print('Nameserver heute:')
    for d in DOMAINS:
        print('  %-20s %s   DNSSEC (DS): %s' % (d, ', '.join(oeffentlich(d, 'NS')), 'ja' if oeffentlich(d, 'DS') else 'nein'))

    fehlt = 0
    for d in DOMAINS:
        print('\n== %s: geplante Einträge, verglichen mit dem DNS von heute' % d)
        for rec in plan(d, a.web_ip, a.web_ipv6, a.spf_hoster):
            n, w = name_of(rec, d), wert(rec)
            heute = oeffentlich(n, rec['type'])
            gleich = w in heute or (rec['type'] == 'TXT' and w in [h.replace('" "', '') for h in heute])
            if not gleich:
                fehlt += 1
            print('  %-5s %-42s %-52s %s' % (rec['type'], n, w[:52], 'gleich wie heute' if gleich else 'NEU/anders (heute: %s)' % (', '.join(heute) or '–')))

    if not (a.hosttech or a.anlegen or a.web_ip):
        print('\nNur angezeigt. Mit --hosttech wird zusätzlich hosttech gelesen.')
        return

    zonen = zonen_hosttech()
    print('\nZonen bei hosttech: %s' % (', '.join(sorted(zonen)) or 'keine'))
    for d in DOMAINS:
        if d not in zonen:
            if a.anlegen:
                z = api('POST', '/zones', {'name': d, 'email': 'info@aderapartner.ch', 'ttl': 10800,
                                           'dnssec': False, 'records': plan(d, a.web_ip, a.web_ipv6, a.spf_hoster)})
                print('  %s: Zone angelegt (id %s)' % (d, z.get('data', {}).get('id')))
            else:
                print('  %s: noch keine Zone bei hosttech (mit --anlegen erstellen)' % d)
            continue
        zid = zonen[d]['id']
        vorhanden = api('GET', '/zones/%s/records' % zid).get('data', [])
        print('  %s: Zone %s mit %d Einträgen' % (d, zid, len(vorhanden)))
        if not a.web_ip and not a.spf_hoster:
            continue
        # Website auf das neue Hosting: A/AAAA für @ und www setzen, SPF ergänzen
        for rec in plan(d, a.web_ip, a.web_ipv6, a.spf_hoster):
            if rec['type'] not in ('A', 'AAAA') and not (rec['type'] == 'TXT' and rec['name'] == '' and a.spf_hoster):
                continue
            treffer = [x for x in vorhanden if x.get('type') == rec['type'] and x.get('name', '') == rec.get('name', '')
                       and (rec['type'] != 'TXT' or str(x.get('text', '')).startswith('v=spf1'))]
            if treffer:
                api('PUT', '/zones/%s/records/%s' % (zid, treffer[0]['id']), rec)
                print('    geändert: %s %s -> %s' % (rec['type'], name_of(rec, d), wert(rec)))
            else:
                api('POST', '/zones/%s/records' % zid, rec)
                print('    neu:      %s %s -> %s' % (rec['type'], name_of(rec, d), wert(rec)))


if __name__ == '__main__':
    main()
