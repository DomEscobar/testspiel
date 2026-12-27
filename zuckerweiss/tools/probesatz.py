# Probesatz ("... bis es Ihnen besser geht.") am Anfang entfernen: letztes "geht" suchen, in der Pause danach schneiden
import glob,re,numpy as np,subprocess,os; from scipy.io import wavfile; from faster_whisper import WhisperModel
m=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=3); os.makedirs('voc_roh',exist_ok=True)
for p in sorted(glob.glob('voc/g*.wav')):
    b=os.path.basename(p); r='voc_roh/'+b
    if not os.path.exists(r): os.rename(p,r)
    sr,x=wavfile.read(r); a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',r,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,'f4'); g,_=m.transcribe(a,language='de',beam_size=1,word_timestamps=True); W=[w for s in g for w in s.words]; k=[i for i,w in enumerate(W) if re.sub(r'\W','',w.word.lower())=='geht' and w.end<8.5]
    if not k: print(b,'KEIN SCHNITT'); wavfile.write(p,sr,x); continue
    e=W[k[0]].end; nx=W[k[0]+1].start if k[0]+1<len(W) else e+.5; f=np.abs(x.astype(float)); f=f/f.max(); w=int(sr*.03); en=np.convolve(f,np.ones(w)/w,'same'); lo,hi=int((e-.12)*sr),int((max(nx,e+.1)+.12)*sr); c=lo+int(np.argmin(en[lo:hi])); wavfile.write(p,sr,x[c:]); print(b,round(e,2),round(nx,2),round(c/sr,2),round((len(x)-c)/sr,1),flush=True)
