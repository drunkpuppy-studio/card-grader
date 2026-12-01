# Builds the single-file app: inlines cv.js, grade.js and demo.js into app.html -> ../index.html,
# then syntax-checks every <script> with Node.  Run from this folder:  python3 build.py
import subprocess, pathlib
here = pathlib.Path(__file__).parent
s = (here / 'app.html').read_text()
for k, f in [('CV', 'cv.js'), ('GRADE', 'grade.js'), ('DEMO', 'demo.js')]:
    s = s.replace('/*@%s*/' % k, (here / f).read_text())
out = here.parent / 'index.html'
out.write_text(s)
print(out, len(s))
r = subprocess.run(['node', '-e', "const s=require('fs').readFileSync(process.argv[1],'utf8');for(const m of s.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)){new Function(m[1]);}console.log('syntax ok')", str(out)], capture_output=True, text=True)
print(r.stdout.strip() or r.stderr.strip()[-300:]); assert r.returncode == 0
