import base64
import pathlib
import re

D = pathlib.Path('/home/sandbox/snakes')
html = (D / 'index.html').read_text()
css = (D / 'style.css').read_text()
html = re.sub(r'<link rel="stylesheet" href="style\.css\?v=[\d.]+">',
              lambda m: '<style>\n' + css + '\n</style>', html)
for f in ('game.js', 'net.js', 'ui.js'):
    s = (D / f).read_text()
    if f == 'net.js':
        # in the single-file test build each script gets its own scope, so the
        # bundle can be document.write()n more than once in the same window
        s = '(function () {\n' + s + '\nwindow.Net = Net;\n})();'
    html = re.sub(r'<script src="%s\?v=[\d.]+"></script>' % re.escape(f),
                  lambda m, s=s: '<script>\n' + s + '\n</script>', html)
assert 'style.css?' not in html and 'ui.js?' not in html and 'game.js?' not in html

b64 = base64.b64encode(html.encode('utf-8')).decode('ascii')
js = (
    'const B64="' + b64 + '";\n'
    'const bin=atob(B64); const bytes=new Uint8Array(bin.length);\n'
    'for (let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);\n'
    'const html=new TextDecoder("utf-8").decode(bytes);\n'
    'document.open(); document.write(html); document.close();\n'
    'return "wrote " + html.length;\n'
)
pathlib.Path('/tmp/perf/snakes-build.js').write_text(js)
print('built html chars:', len(html), 'script chars:', len(js))
