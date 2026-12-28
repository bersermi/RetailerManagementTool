#!/usr/bin/env python3
"""El tablero desde la terminal: qué sigue, qué espera a quién y mover una tarjeta.

  scripts/tablero.py                          resumen: en curso, qué sigue, qué espera a Bernardo, fechas
  scripts/tablero.py ver 14                   la tarjeta completa
  scripts/tablero.py mover 14 "En curso"      Idea · Lista · En curso · Falta enviar · Hecha (Hecha la cierra)
  scripts/tablero.py poner 14 "Espera a" Bernardo      cualquier campo; «nada» lo vacía
  scripts/tablero.py nueva Falla "El total se corta" < cuerpo.md      crea la tarjeta en Idea

El tablero es privado: necesita `gh` con el permiso `project`. Sale con 1 si una fecha ya pasó.
"""
import datetime as dt, json, os, subprocess, sys, time

ORG = os.environ.get('TABLERO_ORG', 'wera-mx')
REPO = os.environ.get('TABLERO_REPO', 'pendientes')
NUM = int(os.environ.get('TABLERO_NUM', '1'))
ORDEN = {'Ahora': 0, 'Sigue': 1, 'Después': 2, 'En pausa': 3}


def gql(q, **v):
    r = subprocess.run(['gh', 'api', 'graphql', '--input', '-'], input=json.dumps({'query': q, 'variables': v}),
                       capture_output=True, text=True)
    d = json.loads(r.stdout) if r.stdout.strip() else {}
    if r.returncode or d.get('errors'):
        sys.exit('El tablero no contestó: ' + (r.stderr.strip() or json.dumps(d.get('errors')))[:400]
                 + '\nSi falta el permiso: gh auth refresh -h github.com -s project')
    return d['data']


def proyecto():
    p = gql('''query($o:String!,$n:Int!){organization(login:$o){projectV2(number:$n){id fields(first:50){nodes{
      ... on ProjectV2FieldCommon{id name dataType} ... on ProjectV2SingleSelectField{options{id name}}}}}}}''', o=ORG, n=NUM)
    p = p['organization']['projectV2']
    return p['id'], {f['name']: f for f in p['fields']['nodes'] if f}


def tarjetas():
    out, cur = [], None
    while True:
        d = gql('''query($o:String!,$n:Int!,$c:String){organization(login:$o){projectV2(number:$n){items(first:100,after:$c){
          pageInfo{hasNextPage endCursor} nodes{id
            fieldValues(first:20){nodes{
              ... on ProjectV2ItemFieldSingleSelectValue{name field{... on ProjectV2FieldCommon{name}}}
              ... on ProjectV2ItemFieldDateValue{date field{... on ProjectV2FieldCommon{name}}}}}
            content{... on Issue{number title state url issueType{name} blockedBy(first:20){nodes{number state}}}}}}}}}''',
                o=ORG, n=NUM, c=cur)['organization']['projectV2']['items']
        for i in d['nodes']:
            c = i['content']
            if not c or 'number' not in c:
                continue
            f = {v['field']['name']: v.get('name') or v.get('date') for v in i['fieldValues']['nodes'] if v.get('field')}
            out.append({**f, 'item': i['id'], 'n': c['number'], 't': c['title'], 'abierta': c['state'] == 'OPEN',
                        'tipo': (c.get('issueType') or {}).get('name', '—'), 'url': c['url'],
                        'antes': [b['number'] for b in c['blockedBy']['nodes'] if b['state'] == 'OPEN']})
        if not d['pageInfo']['hasNextPage']:
            return out
        cur = d['pageInfo']['endCursor']


def linea(k):
    x = [k['tipo'], k.get('App'), k.get('Tamaño'), k.get('Fecha')]
    s = f"  #{k['n']:<4}{k['t']}  ({' · '.join(v for v in x if v)})"
    if k['antes']:
        s += '  después de ' + ', '.join(f'#{n}' for n in k['antes'])
    return s


def resumen():
    T = [k for k in tarjetas() if k['abierta']]
    if not T:
        sys.exit('El tablero no tiene tarjetas abiertas, o no las puedo leer.')
    pr = lambda k: (ORDEN.get(k.get('Prioridad'), 9), k.get('Fecha') or '9999', k['n'])
    viva = [k for k in T if k.get('Prioridad') != 'En pausa']
    lista = [k for k in viva if k.get('Status') == 'Lista' and k['tipo'] != 'Iniciativa']
    libre = sorted((k for k in lista if not k.get('Espera a') and not k['antes']), key=pr)
    hoy = dt.date.today().isoformat()
    pronto = (dt.date.today() + dt.timedelta(days=21)).isoformat()

    def bloque(t, l, tope=8):
        print(f'\n{t} ({len(l)})')
        for k in l[:tope]:
            print(linea(k))
        if len(l) > tope:
            print(f'  … y {len(l) - tope} más')
        if not l:
            print('  nada')

    bloque('En curso', [k for k in T if k.get('Status') == 'En curso' and k['tipo'] != 'Iniciativa'])
    bloque('Falta enviar', [k for k in T if k.get('Status') == 'Falta enviar'])
    bloque('Qué sigue: lista y sin esperar a nadie', libre, 5)
    bloque('Espera a Bernardo', sorted((k for k in viva if k.get('Espera a') == 'Bernardo' and k.get('Status') != 'Idea'), key=pr))
    bloque('Fechas de las próximas tres semanas', sorted((k for k in T if k.get('Fecha') and k['Fecha'] <= pronto), key=lambda k: k['Fecha']))
    # Un trabajo desbloqueado que sigue diciendo que espera a otra tarjeta no lo toma nadie.
    suelta = [k for k in lista if k.get('Espera a') == 'Otra tarjeta' and not k['antes']]
    if suelta:
        bloque('Dicen que esperan a otra tarjeta y ninguna las detiene', suelta)
    sin = [k for k in T if not k.get('Status')]
    if sin:
        bloque('Sin columna', sin)
    tarde = [k for k in T if k.get('Fecha') and k['Fecha'] < hoy]
    if tarde:
        bloque('⚠️ FECHAS QUE YA PASARON', tarde, 50)
        sys.exit(1)


def poner(n, campo, valor):
    k = next((x for x in tarjetas() if x['n'] == n), None) or sys.exit(f'No encuentro la tarjeta {n}')
    pid, F = proyecto()
    f = F.get(campo) or sys.exit(f'No hay campo «{campo}». Hay: ' + ', '.join(F))
    base = {'projectId': pid, 'itemId': k['item'], 'fieldId': f['id']}
    if valor == 'nada':
        gql('mutation($i:ClearProjectV2ItemFieldValueInput!){clearProjectV2ItemFieldValue(input:$i){clientMutationId}}', i=base)
    else:
        if f['dataType'] == 'DATE':
            v = {'date': dt.date.fromisoformat(valor).isoformat()}
        elif f.get('options'):
            v = {'singleSelectOptionId': next((o['id'] for o in f['options'] if o['name'] == valor), None)
                 or sys.exit(f'«{campo}» acepta: ' + ', '.join(o['name'] for o in f['options']))}
        else:
            sys.exit(f'«{campo}» se cambia en la tarjeta, no aquí.')
        gql('mutation($i:UpdateProjectV2ItemFieldValueInput!){updateProjectV2ItemFieldValue(input:$i){clientMutationId}}', i={**base, 'value': v})
    return k


def gh(*a, **kw):
    r = subprocess.run(['gh', *a, '-R', f'{ORG}/{REPO}'], text=True, **kw)
    if r.returncode:
        sys.exit(r.returncode)
    return r


def main(a):
    if not a:
        return resumen()
    if a[0] == 'ver' and len(a) == 2:
        for extra in ([], ['--comments']):
            gh('issue', 'view', a[1], *extra)
    elif a[0] == 'mover' and len(a) == 3:
        k = poner(int(a[1]), 'Status', a[2])
        if a[2] == 'Hecha' and k['abierta']:
            gh('issue', 'close', a[1], '--reason', 'completed')
        elif a[2] != 'Hecha' and not k['abierta']:
            # Al reabrir, el tablero la pasa solo a En curso: se espera y se vuelve a pedir la columna.
            gh('issue', 'reopen', a[1])
            time.sleep(5)
            poner(int(a[1]), 'Status', a[2])
        print(f"#{k['n']} {k['t']} → {a[2]}")
    elif a[0] == 'poner' and len(a) == 4:
        k = poner(int(a[1]), a[2], a[3])
        print(f"#{k['n']} {k['t']}: {a[2]} = {a[3]}")
    elif a[0] == 'nueva' and len(a) == 3:
        cuerpo = '' if sys.stdin.isatty() else sys.stdin.read()
        url = gh('issue', 'create', '--type', a[1], '--title', a[2], '--body', cuerpo, capture_output=True).stdout.strip()
        n = url.rsplit('/', 1)[1]
        pid, F = proyecto()
        nodo = json.loads(subprocess.run(['gh', 'api', f'repos/{ORG}/{REPO}/issues/{n}'], capture_output=True, text=True).stdout)['node_id']
        gql('mutation($i:AddProjectV2ItemByIdInput!){addProjectV2ItemById(input:$i){item{id}}}', i={'projectId': pid, 'contentId': nodo})
        poner(int(n), 'Status', 'Idea')
        print(url)
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
