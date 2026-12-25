# Erzeugt Klaenge ohne Aufnahme: Herzschlag, Sturz, Kristallsummen, Bedienklicks. synth.py zielordner
import sys,numpy as np,wave
R=44100;O=sys.argv[1];g=np.random.default_rng(7)
def t(d):return np.arange(int(R*d))/R
def lp(x,f):
    a=1-np.exp(-2*np.pi*f/R);y=np.empty_like(x);s=0.
    for i,v in enumerate(x):s+=a*(v-s);y[i]=s
    return y
def w(n,x):
    x=x/np.abs(x).max()*.9
    with wave.open(f'{O}/{n}.wav','wb') as f:f.setnchannels(1);f.setsampwidth(2);f.setframerate(R);f.writeframes((x*32767).astype('<i2').tobytes())
def thump(T,f0,f1,k,d):p=2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-T*k))/R;return np.sin(p)*np.exp(-T*d)*np.minimum(1,T*400)
T=t(.62);b=thump(T,95,48,30,16);c=np.roll(b,int(.21*R))*.7;c[:int(.21*R)]=0;w('beat',np.tanh((b+c)*1.8))
T=t(.5);n=lp(g.standard_normal(len(T)),900);w('thud',thump(T,130,52,22,11)+n/np.abs(n).max()*.55*np.exp(-T*26)+.25*np.roll(lp(g.standard_normal(len(T)),2600),900)*np.exp(-T*14))
T=t(12.4);u=T/12.4;x=sum(a*np.sin(2*np.pi*np.cumsum(f*(1+.5*u**3))/R+p)*(1+.35*np.sin(2*np.pi*r*T)) for f,a,r,p in[(82,.9,.7,0),(123.5,.6,1.1,1),(164.6,.5,1.7,2),(247,.28,2.3,.4),(494.7,.12,3.1,.9),(740,.07,4.3,2)])
w('hum',np.tanh(x*(.25+.75*u**2)*.8)*np.minimum(1,T*1.2)*np.minimum(1,(12.4-T)*6))
T=t(.07);w('tick',(np.sin(2*np.pi*1650*T)*.5+np.sin(2*np.pi*780*T))*np.exp(-T*90)*np.minimum(1,T*1500))
# Plattenkratzer (falscher Sieg) und Erfolgsglocke
T=t(.95);f=260+900*np.abs(np.sin(2*np.pi*(2.1*T+1.9*T**2)))*np.exp(-T*1.2);s=np.sin(2*np.pi*np.cumsum(f)/R);n=g.standard_normal(len(T));n=n-lp(n,700);n=lp(n,3800);w('scratch',np.tanh((s*.5+n/np.abs(n).max()*1.5)*np.abs(np.sin(2*np.pi*(2.1*T+1.9*T**2)))*np.exp(-T*2.6)*1.6)*np.minimum(1,T*300))
T=t(1.1);w('ding',sum(a*np.sin(2*np.pi*f*np.maximum(0,T-d))*np.exp(-np.maximum(0,T-d)*q)*(T>=d) for f,a,q,d in[(988,.8,7,0),(1976,.25,10,0),(1319,1,4.5,.11),(2637,.3,8,.11)]))
