"""Macht aus den generierten Rohbildern nahtlose Spieltexturen inkl. Normal- und Roughness-Maps."""
import sys,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter as G
src,out=sys.argv[1],sys.argv[2]
def load(n,s=1024): return np.asarray(Image.open(f'{src}/{n}.png').convert('RGB').resize((s,s),3),float)/255
def seamless(a,b=.12):
    # Offset-Blend: Raender mit der um die Haelfte versetzten Kopie ueberblenden
    h,w,_=a.shape
    for ax in(0,1):
        r=np.roll(a,a.shape[ax]//2,ax);n=a.shape[ax];t=np.abs(np.linspace(-1,1,n));m=np.clip((t-(1-b*2))/(b*2),0,1);m=m*m*(3-2*m)
        m=m[:,None,None] if ax==0 else m[None,:,None];a=a*(1-m)+r*m
    return a
def flat(a,s=140,k=.75):
    l=a.mean(2);lo=np.stack([G(a[...,i],s,mode='wrap') for i in range(3)],2);return np.clip(a-(lo-lo.mean((0,1)))*k,0,1)
def normal(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s
    n=np.stack([-dx,dy,np.ones_like(h)],2);n/=np.linalg.norm(n,axis=2,keepdims=True);return n*.5+.5
def height(a,lo=24): l=a.mean(2);return G(l,.8,mode='wrap')-G(l,lo,mode='wrap')
def save(n,a,s,q=82): Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).resize((s,s),3).save(f'{out}/{n}.webp',quality=q,method=6)
def rough(a,base,k): l=a.mean(2);r=base+(l-l.mean())*k;return np.stack([np.ones_like(l),r,np.zeros_like(l)],2)
for n,ns,rb,rk,cs in[('wallpaper',5,.78,.3,1024),('carpet',9,.97,.1,1024),('concrete',9,.82,.5,1024),('metal',7,.55,-.7,512)]:
    a=load('t_'+n);a=seamless(flat(a));save(n,a,cs);save(n+'_n',normal(height(a),ns),512,88);save(n+'_r',rough(a,rb,rk),256,75)
# Fliesen: exakt gerades Raster, jede Fliese aus dem Scan geschnitten
a=load('t_pool');rng=np.random.default_rng(4);N=8;c=128;o=np.zeros((1024,1024,3));h=np.zeros((1024,1024));gr=np.array([.42,.43,.38])
xs=[int(round(i*1024/8.0)) for i in range(8)]
yy,xx=np.mgrid[0:c,0:c];e=np.minimum(np.minimum(xx,c-1-xx),np.minimum(yy,c-1-yy)).astype(float);m=np.clip((e-3)/2.5,0,1);hb=np.clip((e-3)/9,0,1)**.6
for j in range(8):
  for i in range(8):
    sy,sx=rng.integers(0,7),rng.integers(0,8);t=a[int(95+sy*105)+18:int(95+sy*105)+88,int(sx*128)+30:int(sx*128)+100];t=t[:70,:70]
    col=np.asarray(Image.fromarray((t*255).astype('uint8')).resize((c,c),3),float)/255
    col=col*.35+np.median(col,(0,1))*.65
    ao=.72+.28*np.clip(e/22,0,1);col=col*ao[...,None]
    g=gr*(1+rng.normal(0,.06,(c,c,1)));o[j*c:(j+1)*c,i*c:(i+1)*c]=g*(1-m[...,None])+col*m[...,None]
    tx,ty=rng.normal(0,.10,2);h[j*c:(j+1)*c,i*c:(i+1)*c]=hb*1.2+((xx-64)*tx+(yy-64)*ty)/64*.25*m
d=G(rng.normal(0,1,(1024,1024)),30,mode='wrap');d=(d-d.min())/np.ptp(d);o*=(1-.28*np.clip(d-.5,0,1)*2)[...,None]
save('tile',o,1024);save('tile_n',normal(h,3.2),512,90)
r=np.ones((1024,1024));mm=np.tile(m,(8,8));save('tile_r',np.stack([r,.9*(1-mm)+(.14+.2*d)*mm,r*0],2),256)
# Decke: 2x2 Akustikplatten im T-Profil-Raster
a=flat(load('t_ceil'),90,.6);o=np.zeros((1024,1024,3));h=np.zeros((1024,1024));c=512
yy,xx=np.mgrid[0:c,0:c];e=np.minimum(np.minimum(xx,c-1-xx),np.minimum(yy,c-1-yy)).astype(float)
for k,(i,j) in enumerate([(0,0),(1,0),(0,1),(1,1)]):
    q=a[60:572,20:532] if k%2 else a[60:572,20:532][::-1,::-1]
    if k==2:q=a[500:1012,480:992]
    hh=height(q,14);ft=np.clip((e-12)/3,0,1);ed=.62+.38*np.clip((e-12)/26,0,1)
    t=q*ed[...,None]*ft[...,None]+np.array([.72,.70,.62])*(1-ft)[...,None]*(.75+.25*np.clip(e/4,0,1))[...,None]
    o[j*c:(j+1)*c,i*c:(i+1)*c]=t;h[j*c:(j+1)*c,i*c:(i+1)*c]=np.where(e<12,.25,0)+hh*ft*1.4
save('ceiling',o,1024);save('ceiling_n',normal(G(h,1),6),512,88)
# Decals: Blut -> Alpha, Plakate, Noise
b=load('t_blood');al=np.clip((0.86-b[...,1])/.45,0,1);col=np.where(al[...,None]>.02,b,np.array([.25,.02,.02]))*np.array([.75,.6,.6])
Image.fromarray((np.dstack([col,al])*255).clip(0,255).astype('uint8')).resize((1024,1024),3).save(f'{out}/blood.webp',quality=84)
p=Image.open(f'{src}/t_posters.png').convert('RGB').resize((1024,1024),3);p.save(f'{out}/posters.webp',quality=84)
n=np.stack([(lambda z:(z-z.min())/np.ptp(z))(sum(G(rng.normal(0,1,(256,256)),s,mode='wrap')*s for s in(2,5,12))) for _ in range(3)],2);save('noise',n,256,92)
k=Image.open(f'{src}/key.png').convert('RGB');k.resize((1080,1920),3).save(f'{out}/key.webp',quality=80,method=6)
