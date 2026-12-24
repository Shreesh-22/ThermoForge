"""Places each narration clip in its scene. Clips keep their own rhythm: extra pause is added only at a few chosen
points, where the picture needs a moment. Writes audio, captions and the word times that the camera script follows."""
import array,json,math,subprocess,re,os
os.chdir(os.path.join(os.path.dirname(__file__),'..'))
W=json.load(open('video/narration-words.json')); SEG='submission/video/audio_segments'; B='video/build'; V='submission/video'; os.makedirs(B,exist_ok=True)
LEN =[16.8,19.8,24.4,25.0,24.4,21.8,19.8,8.0]
LEAD=[0.8,0.25,0.25,0.25,0.25,0.35,0.25,0.5]; TAIL=[1.0,0.5,1.0,0.6,1.0,0.6,0.7,2.6]
# every break must fall between sentences
BREAKS=[["So"],["Because picking","ThermoForge lets"],["You can change","Swap the","Change how","And if"],["Our starting","So where's","And because"],["Then the","And here's","It runs"],["So what","A cooler"],["And we","It's still"],[]]
def run(*a): subprocess.run(a,check=True)
def stamp(t): ms=round(t*1000); return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}"
def ass(t): cs=round(t*100); return f"{cs//360000}:{cs//6000%60:02}:{cs//100%60:02}.{cs%100:02}"
srt=[]; scenes=[]; mix=[]; t0=0
def silences(f):
    """Real quiet stretches of a clip, from its own loudness. The provider's word times can be 0.3 s late."""
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','8000','-f','s16le','-'],capture_output=True,check=True).stdout
    a=array.array('h',r); f=80; e=[math.sqrt(sum(x*x for x in a[i:i+f])/f) for i in range(0,len(a)-f,f)]; lim=max(e)*0.02; q=[]; st=None
    for i,x in enumerate(e+[1e9]):
        if x<lim: st=i if st is None else st
        else:
            if st is not None and i-st>=15: q.append((st*.01,i*.01))
            st=None
    return q,next(i for i,x in enumerate(e) if x>=lim)*.01,(len(e)-next(i for i,x in enumerate(e[::-1]) if x>=lim))*.01
def align(ws,f):
    """Warps word times so that every sentence starts and ends at a measured silence. Returns words and those silences."""
    q,on,off=silences(f); A=[(ws[0][1],on)]; cuts={}
    for i in range(len(ws)-1):
        if re.search(r'[.?!]$',ws[i][0]):
            m=(ws[i][2]+ws[i+1][1])/2; c=min(q,key=lambda z:abs((z[0]+z[1])/2+0.15-m))
            if abs((c[0]+c[1])/2+0.15-m)<0.5 and c[0]>A[-1][1]: A+=[(ws[i][2],c[0]),(max(ws[i+1][1],ws[i][2]+0.01),c[1])]; cuts[i+1]=c
            else: raise SystemExit(f'{f}: no silence near "{ws[i][0]} {ws[i+1][0]}"')
    A.append((ws[-1][2],off))
    def w(t):
        for (a,x),(b,y) in zip(A,A[1:]):
            if t<=b: return x+(y-x)*max(0,(t-a))/max(1e-6,b-a)
        return A[-1][1]
    out=[]
    for i,(x,a,b) in enumerate(ws): out.append([x,round(cuts[i][1] if i in cuts else w(a),3),round(cuts[i+1][0] if i+1 in cuts else w(b),3)])
    return out,cuts
for n in range(1,9):
    ws,sil=align(W[str(n)]['words'],f'{SEG}/scene{n}.mp3'); L=LEN[n-1]; txt=[re.sub('…','',w[0]) for w in ws]
    def find(p):
        k=p.split()
        for i in range(len(txt)):
            if txt[i:i+len(k)]==k: return i
        raise SystemExit(f'scene {n}: no "{p}"')
    cuts=[find(p) for p in BREAKS[n-1]]; speech=ws[-1][2]-ws[0][1]; free=L-LEAD[n-1]-TAIL[n-1]-speech
    assert free>=-0.02,(n,'too long by',-free)
    extra=min(1.3,free/len(cuts)) if cuts else 0
    out=[]; shift=LEAD[n-1]-ws[0][1]; bounds=[0]+cuts+[len(ws)]
    for a,b in zip(bounds,bounds[1:]):
        if a: shift+=extra
        s=max(0,ws[0][1]-0.08) if a==0 else sum(sil[a])/2; e=ws[-1][2]+0.35 if b==len(ws) else sum(sil[b])/2
        f=f'{B}/a{n}_{a}.wav'; run('ffmpeg','-y','-v','error','-ss',f'{s:.3f}','-to',f'{e:.3f}','-i',f'{SEG}/scene{n}.mp3','-af','afade=t=in:d=0.012,areverse,afade=t=in:d=0.02,areverse','-ar','48000','-ac','1',f); mix.append((f,t0+s+shift))
        out+=[[w[0],round(w[1]+shift,3),round(w[2]+shift,3)] for w in ws[a:b]]
    units=[[]]
    for w in out:
        units[-1].append(w)
        if re.search(r'[.?!]$',w[0]): units.append([])
    units=[u for u in units if u]; J=lambda u:' '.join(c[0] for c in u); merged=[]
    for u in units:
        if merged and len(J(merged[-1]))<24 and len(J(merged[-1]))+len(J(u))<58: merged[-1]+=u
        else: merged.append(list(u))
    def split(u):
        """Halves a long line, preferring a comma near the middle, so that no caption is a leftover word."""
        if len(J(u))<=60: return [u]
        best=min(range(1,len(u)),key=lambda k:abs(len(J(u[:k]))-len(J(u))/2)-(18 if re.search(r'[,:…]$',u[k-1][0]) else 0))
        return split(u[:best])+split(u[best:])
    ev=[[c[0][1],c[-1][2],J(c)] for u in merged for c in split(u)]
    for i,e in enumerate(ev): e[1]=min(e[1]+0.3,ev[i+1][0]-0.03) if i+1<len(ev) else min(e[1]+0.5,L)
    with open(f'{B}/s{n}.ass','w') as f:
        f.write('[Script Info]\nPlayResX: 1920\nPlayResY: 1080\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,Bold,Alignment,MarginL,MarginR,MarginV,BorderStyle,Outline,Shadow\nStyle: C,Inter Medium,42,&H00FCF6F2,0,2,60,60,27,1,0,0\n[Events]\nFormat: Layer,Start,End,Style,Text\n')
        for a,b,x in ev: f.write(f'Dialogue: 0,{ass(a)},{ass(b)},C,{x}\n')
    srt+=[(t0+a,t0+b,x) for a,b,x in ev]; scenes.append(dict(scene=n,start=round(t0,3),length=L,words=out,text=W[str(n)]['text'])); print(n,L,'free',round(free,2),'extra pause',round(extra,2),'ends',out[-1][2]); t0+=L
json.dump(dict(total=round(t0,3),url=os.environ.get('PROJECT_URL',''),scenes=scenes),open('video/timeline.json','w'),indent=0,ensure_ascii=False)
open(f'{V}/ThermoForge_Captions.srt','w').write('\n'.join(f'{i+1}\n{stamp(a)} --> {stamp(b)}\n{x}\n' for i,(a,b,x) in enumerate(srt)))
open(f'{V}/ThermoForge_Narration.txt','w').write('\n\n'.join(f"Scene {s['scene']} ({int(s['start']//60)}:{int(s['start']%60):02})\n{s['text']}" for s in scenes)+'\n')
inp=[x for f,_ in mix for x in ('-i',f)]; fl=';'.join(f'[{i}]adelay={round(s*1000)}:all=1[d{i}]' for i,(_,s) in enumerate(mix))
run('ffmpeg','-y','-v','error',*inp,'-filter_complex',fl+';'+''.join(f'[d{i}]' for i in range(len(mix)))+f'amix=inputs={len(mix)}:normalize=0,apad=whole_dur={t0},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000','-t',str(t0),'-ac','2',f'{B}/narration.wav')
print('total',round(t0,2),'longest caption',max(len(x) for *_,x in srt))
