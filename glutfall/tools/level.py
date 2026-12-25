# Schneidet Vorlauf weg, normalisiert Spitzen und schreibt MP3. level.py wavordner zielordner
import sys,os,subprocess,numpy as np,glob
I,O=sys.argv[1:3];TRIM={'holz','hicks','swing1','swing2','swing3','swing4','hit1','hit2','hit3','hit4','step1','step2','step3','hurt','drink','grunt1','grunt2','bdeath','crit'}
SOFT={'ding':-6,'scratch':-3,'tick':-9,'ok':-6,'step1':-5,'step2':-5,'step3':-5,'drink':-3,'heal':-3,'roll':-3}
P=[]
for f in sorted(glob.glob(I+'/*.wav')):
    n=os.path.basename(f)[:-4];a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','44100','-f','f32le','-'],capture_output=True,check=True).stdout,'f4').copy()
    if n in TRIM:
        k=220;e=np.array([np.sqrt((a[i:i+k]**2).mean()) for i in range(0,len(a)-k,k)]);th=.4 if n[:3]=='hit' else .22;s=max(0,int(np.argmax(e>e.max()*th))*k-k);a=a[s:];r=min(88,len(a));a[:r]*=np.linspace(0,1,r)
    a*=10**(SOFT.get(n,-1.6)/20)/np.abs(a).max()
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','f32le','-ac','1','-ar','44100','-i','-','-b:a','80k',f'{O}/{n}.mp3'],stdin=subprocess.PIPE);p.stdin.write(a.astype('f4').tobytes());p.stdin.close();P.append(p)
for p in P:assert p.wait()==0
