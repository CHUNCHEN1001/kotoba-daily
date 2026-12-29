"""python pitch.py accents.txt (Kanjium)"""
import json,sys,unicodedata as u,collections,re
def norm(s):
 return ''.join(chr(ord(c)-96) if 'ァ'<=c<='ヶ' else c for c in u.normalize('NFKC',s))
lookup=collections.defaultdict(list)
for line in open(sys.argv[1],encoding='utf8'):
 w,r,v=line.rstrip().split('\t')[:3]
 lookup[norm(w),norm(r)].extend(int(n) for n in v.split(',') if n.isdigit())
pitch={}
for key,w,r,*_ in json.load(open('public/words.json')):
 if not key.startswith('j'):continue
 beats=len(re.sub('[ゃゅょぁぃぅぇぉゎ]','',norm(r)))
 a=list(dict.fromkeys(n for n in lookup[norm(w),norm(r)] if n<=beats))
 if a:pitch[key]=a
print(len(pitch), collections.Counter(map(len,pitch.values())))
# Keep the reviewed supplements and the audio index intact on dictionary refresh.
json.dump(pitch,open('pitch-candidates.json','w'),separators=(',',':'))
