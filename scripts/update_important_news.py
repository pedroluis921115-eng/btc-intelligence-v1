"""Refresh a small verified-headline feed for BTC Intelligence.
Google News RSS metadata; source whitelist, timestamps, relevant topics.
No paywall scraping, no local resident, no trading or alerts outside the open app.
"""
from __future__ import annotations
from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen
import json
import re
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/'data'/'important-news.json'
QUERIES=(
    'Jensen Huang Nvidia Senate testimony export chips when:1d',
    'US services PMI 55.8 ISM November 2026 when:1d',
    'US services sector activity rises in November Reuters when:1d',
    'US Federal Reserve jobs inflation employment market when:1d',
    'Bitcoin BTC crypto ETF SEC market when:1d',
)
PUBLISHERS={
 'Reuters','Associated Press','AP News','NPR','CNBC','CBS News','Bloomberg',
 'Financial Times','The Wall Street Journal','TIME','Time Magazine','MarketWatch',
 'Axios','Fortune','The Associated Press','Yahoo Finance','Investing.com',
 'The Guardian','BBC','ABC News','The New York Times','Fox Business',
 'Kitco','Nasdaq','The Block','CoinDesk','Cointelegraph','Barron’s','Barrons',
 'Business Insider','Investopedia','Washington Post','USA Today','PR Newswire','WSJ'
}
def classify(title):
    t=title.lower()
    if re.search(r'\b(jensen huang|nvidia|nvda)\b',t) and re.search(r'\b(senate|hearing|testimon|china|chip|export|congress|government|scrutin|smuggl)\b',t):
        return 'NVIDIA',110,'NVIDIA · comparecencia, chips y regulación; posible volatilidad tecnológica'
    if (re.search(r'\b(ism|pmi)\b',t) and re.search(r'\b(services?|servicio|non.manufactur)\b',t)) or (re.search(r'\b(us|u\.s\.|american)\b',t) and re.search(r'\bservices sector activity\b',t)):
        return 'MACRO',105,'ISM servicios de EE. UU. · expectativas sobre actividad y tipos de interés'
    if re.search(r'\b(fed|fomc|powell|rate decision|interest rates)\b',t) and re.search(r'\b(rate|policy|cut|hike|meeting|inflation|decision|fomc|fed|powell)\b',t):
        return 'MACRO',90,'Política monetaria · posible volatilidad en BTC y oro'
    if re.search(r'\b(nfp|nonfarm payroll|jobs report|jobless claims|unemployment)\b',t) and re.search(r'\b(us|u\.s\.|america|american|jobs|labor|claim)\b',t):
        return 'MACRO',82,'Empleo de EE. UU. · contexto macro para BTC y oro'
    if re.search(r'\b(cpi|pce|consumer price index|inflation report)\b',t):
        return 'MACRO',93,'Inflación · contexto macro, no dirección predeterminada'
    if re.search(r'\b(bitcoin|btc)\b',t) and re.search(r'\b(etf|sec|regulat|fed|treasury|crash|rally|institution|record|law|liquida)\b',t):
        return 'BTC',86,'Bitcoin · hecho noticioso, no confirmación de entrada'
    return None
def fetch(query):
    url='https://news.google.com/rss/search?'+urlencode({
        'q':query,'hl':'en-US','gl':'US','ceid':'US:en'})
    data=urlopen(Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=15).read(650000)
    if not data or len(data)>650000:raise ValueError('RSS response out of bounds')
    root=ET.fromstring(data)
    if root.tag!='rss':raise ValueError('Not RSS')
    return root.findall('./channel/item')[:85]
def clean(item,now):
    rawtitle=(item.findtext('title') or '').strip()
    source=item.find('source')
    pub=source.text.strip() if source is not None and source.text else ''
    if pub not in PUBLISHERS:return None
    title=rawtitle
    suffix=' - '+pub
    if title.endswith(suffix):title=title[:-len(suffix)]
    title=re.sub(r'\s+',' ',title).strip()
    if not (18<=len(title)<=190):return None
    # Prioritize reported events over calendar previews and market opinion columns.
    if re.search(r'\b(preview|ahead of|could|what to expect|forecast|set to|would|will|ready to|expected|expectations|outlook)\b',title,re.I):return None
    category=classify(title)
    if not category:return None
    published=item.findtext('pubDate') or ''
    try:dt=parsedate_to_datetime(published).astimezone(timezone.utc)
    except (ValueError,TypeError):return None
    age=now-dt
    if age<timedelta(minutes=-5) or age>timedelta(hours=26):return None
    link=(item.findtext('link') or '').strip()
    parsed=urlparse(link)
    if parsed.scheme!='https' or parsed.hostname not in ('news.google.com','www.google.com'):return None
    group,weight,reason=category
    return {'id':group+':'+re.sub(r'[^a-z0-9]+','-',title.lower())[:110],
            'category':group,'priority':weight,'title':title,'publisher':pub,
            'publishedAt':dt.isoformat().replace('+00:00','Z'),'link':link,'why':reason}
def build(now=None,fetcher=fetch):
    now=now or datetime.now(timezone.utc)
    rows=[];errors=[]
    for q in QUERIES:
        try:
            items=fetcher(q)
            rows.extend(x for raw in items if (x:=clean(raw,now)))
        except Exception as e:errors.append(type(e).__name__+': '+str(e)[:80])
    # Never publish a misleading 'zero relevant news' after source failure.
    if len(errors)>1 or not rows:raise RuntimeError('Insufficient news coverage: '+str(errors))
    rows.sort(key=lambda x:(-x['priority'],-datetime.fromisoformat(x['publishedAt'].replace('Z','+00:00')).timestamp()))
    dedup={};groups=set()
    for item in rows:
        if item['id'] in dedup:continue
        dedup[item['id']]=item
    picked=[];count={}
    for x in dedup.values():
        if any(y['why']==x['why'] for y in picked):continue
        if count.get(x['category'],0)>= (2 if x['category']=='MACRO' else 1):continue
        picked.append(x);count[x['category']]=count.get(x['category'],0)+1
        if len(picked)>=4:break
    if not picked:raise RuntimeError('No vetted news')
    payload={'updatedAt':now.replace(microsecond=0).isoformat().replace('+00:00','Z'),
             'source':'Google News RSS: links to named publishers; titles only',
             'scope':'Curated current news, not exhaustive. Headlines are not signals.',
             'coverage':'partial' if errors else 'normal',
             'items':picked}
    return payload
def write(payload):
    DEST.parent.mkdir(parents=True,exist_ok=True)
    tmp=DEST.with_suffix('.json.tmp')
    tmp.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    tmp.replace(DEST)
if __name__=='__main__':
    result=build()
    write(result)
    print('NEWS_INTAKE_PASS',result['updatedAt'],result['coverage'],len(result['items']))
    for item in result['items']:
        print(item['category'],item['publisher'],item['publishedAt'],item['title'][:100])
