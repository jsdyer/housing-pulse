"""Expand one compact, offline release per field. Embed a static worked example."""
from html import escape
import gzip
import json
from xml.etree import ElementTree as ET

from uk_hpi import FIELDS


def publish_uk(stage):
    data = stage / 'data'
    info = json.loads((data/'uk-status.json').read_bytes())
    if set(info['fields']) != set(FIELDS):
        raise ValueError('Missing UK HPI fields')
    for field in FIELDS:
        bundle = data/'uk'/(field+'.json.gz')
        raw = gzip.decompress(bundle.read_bytes())
        series = json.loads(raw)
        if series['edition'] != info['edition'] or series['field'] != field or len(series['areas']) != info['fields'][field]:
            raise ValueError('Mixed UK HPI editions')
        if field == 'AveragePrice':
            a,b = [series['areas'][code]['values'][-1] for code in ('E12000007','E08000003')]
        bundle.with_suffix('').write_bytes(raw)
        bundle.unlink()
    register = json.loads((data/'uk-catalogue.json').read_bytes())
    history = []
    months = sorted(set(register['ccod'])|set(register['ocod']),reverse=True)
    for month in months:
        cells = []
        for key in ('ccod','ocod'):
            value = register[key].get(month)
            cells.append('<td>'+('No release' if value is None else f'{value:,}')+'</td>')
        history.append(f'<tr><th scope="row">{escape(month)}</th>{"".join(cells)}</tr>')
    path = stage/'uk/index.html'
    page = path.read_text()
    substitutions = {'AREAS':str(info['areas']),'EDITION':info['edition'],'CHECK':info['checked_at'][:10],
                     'SOURCE':info['source'],'REPORT':info['report'],'CREDIT':info['credit'],
                     'LONDON':f'£{a:,}','MANCHESTER':f'£{b:,}',
                     'CATCHECK':register['checked_at'][:10], 'YEAR':months[0][:4]}
    for token,value in substitutions.items():
        page = page.replace('{{'+token+'}}',escape(value))
    page = page.replace('{{HISTORY}}',''.join(history))
    if '{{' in page:
        raise ValueError('Unresolved UK template')
    path.write_text(page)
    international = stage / 'international/index.html'
    content = international.read_text()
    for token in ('CREDIT', 'REPORT'):
        content = content.replace('{{'+token+'}}', escape(substitutions[token]))
    international.write_text(content)
    sitemap = stage/'sitemap.xml'
    tree = ET.parse(sitemap)
    ns = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
    for route in ('uk', 'international', 'sales'):
        item = ET.SubElement(tree.getroot(), ns+'url')
        ET.SubElement(item, ns+'loc').text = f'https://coolcode.ca/housing-pulse/{route}/'
    tree.write(sitemap,encoding='utf-8',xml_declaration=True)
