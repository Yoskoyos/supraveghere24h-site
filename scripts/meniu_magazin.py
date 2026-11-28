"""Bara de sus: „Magazin” între „Servicii” și „Cum funcționează”; scoate „Echipamente” din meniul Servicii. Re-rulabil."""
import glob, re
n = 0
for f in sorted(glob.glob('*.html')):
    s = open(f, encoding='utf-8').read(); s0 = s
    cur = 'class="s24-dd-i on" role="menuitem"><b>Echipamente</b>' in s or 'class="s24-link w--current">Magazin<' in s
    s = re.sub(r'\s*<a href="echipamente.html" class="s24-dd-i(?: on)?" role="menuitem"><b>Echipamente</b><span>[^<]*</span></a>', '', s)
    s = re.sub(r'<a href="echipamente.html" class="s24-link(?: w--current)?"(?: aria-current="page")?>Magazin</a>\n\s*', '', s)
    link = '<a href="echipamente.html" class="s24-link w--current" aria-current="page">Magazin</a>' if cur else '<a href="echipamente.html" class="s24-link">Magazin</a>'
    s = s.replace('<a href="/#pasi" class="s24-link">Cum funcționează</a>', link + '\n          <a href="/#pasi" class="s24-link">Cum funcționează</a>', 1)
    if s != s0: open(f, 'w', encoding='utf-8').write(s); n += 1
print(n)
