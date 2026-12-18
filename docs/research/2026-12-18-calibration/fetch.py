import concurrent.futures, pathlib, re, subprocess, sys, zipfile, json

families = {
    'DigiStreet':'signify-digistreet/LP_CF_BGP760_EU',
    'LumiStreet':'philips-lumistreet-gen2/LP_CF_BGP291_EU',
    'UniStreet':'signify-unistreet-gen2/LP_CF_BGP281_EU',
    'ClearWay':'philips-clearway-gen2/LP_CF_BGP307_EU',
    'RoadFlair':'philips-roadflair-gen2/LP_CF_BRP49X_EU',
}
base='https://www.signify.com/global/prof/outdoor-luminaires/road-and-street/'
asset='https://api.microservices.signify.com/api/configurator/v2/getPhotometricAssets/ies?id={}&locale=en_AA'
out=pathlib.Path(sys.argv[1])
out.mkdir(parents=True,exist_ok=True)
def fetch(url, path):
    if not path.exists():
        temp=path.with_suffix('.part')
        subprocess.run(['curl','-fsSL','--proto','=https','--max-time','50','--max-filesize','5000000',url,'-o',str(temp)],check=True)
        temp.replace(path)
def products(name):
    page=out/(name+'.html')
    fetch(base+families[name]+'/family',page)
def download(pair):
    name,p=pair
    if not re.fullmatch(r'\d{12}',p): raise ValueError('invalid product code')
    try:
        path=out/(p+'.zip')
        fetch(asset.format(p), path)
        with zipfile.ZipFile(path) as z:
            files=[f for f in z.infolist() if f.filename.lower().endswith('.ies')]
            if len(files)!=1 or files[0].file_size>2000000: raise ValueError('ambiguous archive')
            data=z.read(files[0])
        (out/(p+'.ies')).write_bytes(data)
        print(name,p,len(data),flush=True)
    except Exception as e:
        print('Unavailable',name,p,str(e),flush=True)
if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        if '--pages' in sys.argv:
            list(pool.map(products, families))
        else:
            pairs=json.loads(pathlib.Path(__file__).with_name('sample.json').read_text())
            list(pool.map(download,dict((p,(f,p)) for f,p in pairs).values()))
