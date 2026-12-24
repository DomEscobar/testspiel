# Nahtlose Schleife: blendet das Ende in die 3 s vor dem Anfang ueber. loop.py quelle ziel start ende lautheit bitrate
import sys,subprocess,numpy as np
src,out,a,b,vol,br=sys.argv[1],sys.argv[2],*map(float,sys.argv[3:6]),sys.argv[6];R=44100
x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',src,'-ac','2','-ar',str(R),'-f','f32le','-'],capture_output=True,check=True).stdout,'f4').reshape(-1,2)
A,B,F=int(a*R),int(b*R),3*R;y=x[A:B].copy();t=np.linspace(0,np.pi/2,F)[:,None];y[-F:]=y[-F:]*np.cos(t)+x[A-F:A]*np.sin(t);y=np.clip(y*vol,-.98,.98).astype('f4')
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','2','-ar',str(R),'-i','-','-b:a',br,out],input=y.tobytes(),check=True)
