import pathlib

src = pathlib.Path('/home/sandbox/ludo-lolo/net.js').read_text()
src = src.replace('ludo-lolo-', 'salam-w-toban-')
src = src.replace(
    '/* net.js — اتصال لاعب بلاعب عن طريق PeerJS (مجاني، من غير تسجيل) */',
    '/* net.js — اتصال لاعب بلاعب عن طريق PeerJS (نفس فكرة اللودو) */'
)
pathlib.Path('/home/sandbox/snakes/net.js').write_text(src)
print('net.js written, peer prefix count:', src.count('salam-w-toban-'))
