import base64
b=lambda f:base64.b64encode(open(f,'rb').read()).decode()
L=b('src/logo.png');B=b('src/banda.png')
h=f'''<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gestione note spese</title><link rel="icon" href="data:image/png;base64,{B}"><style>{open('src/stile.css').read()}</style></head>
<body><div class="app"><aside><div class="logo"><img src="data:image/png;base64,{L}" alt="Spindox"></div><div class="prod">Gestione note spese</div><div class="ruolo" id="ruolo"></div><nav id="nav" aria-label="Menu"></nav><div class="demo"><p id="mese"></p><p>Persone, clienti e importi sono fittizi.</p><img src="data:image/png;base64,{B}" alt="" width="85" height="20"></div></aside><main></main></div><dialog></dialog><div id="toast" role="status"></div>
<script>{open('src/dati-e-controlli.js').read()}</script><script>{open('src/pagina.js').read()}</script></body></html>'''
open('dist/index.html','w').write(h)
