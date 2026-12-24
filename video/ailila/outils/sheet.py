import sys,glob,re
from PIL import Image
P=sys.argv[4] if len(sys.argv)>4 else 'or-liquide'
d=sorted(glob.glob(P+'/.hyperframes/artifacts/snapshots/*/'),key=lambda p:__import__('os').path.getmtime(p))[-1]
fs=sorted(glob.glob(d+'frame-*.png'),key=lambda f:float(re.search(r'at-([\d.]+)s',f).group(1))); n=int(sys.argv[2]) if len(sys.argv)>2 else 5; w=int(sys.argv[3]) if len(sys.argv)>3 else 400; h=w*16//9
c=Image.new('RGB',(w*n,h*((len(fs)+n-1)//n)),'gray')
for i,f in enumerate(fs): c.paste(Image.open(f).convert('RGB').resize((w,h),Image.LANCZOS),((i%n)*w,(i//n)*h))
c.save(sys.argv[1],quality=88); print(len(fs),c.size)
