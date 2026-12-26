# Draws desktop/icon.png, the app icon: python3 desktop/make-icon.py (needs Pillow), run from desktop/.
import sys
from PIL import Image, ImageDraw
G=36; S=1024; PAD=64; cell=(S-2*PAD)/G
BLACK=(17,17,17,255); INK=(0,0,0,255); BOARD=(0,203,90,255); GREEN=(0,255,0,255); BLUE=(16,8,165,255); WHITE=(255,255,255,255)
px={}
def put(x,y,c): px[(x+1,y+1)]=c
def rect(x0,y0,x1,y1,c):
    for y in range(y0,y1+1):
        for x in range(x0,x1+1): put(x,y,c)
def art(x,y,rows,c,bg=None):
    for j,r in enumerate(rows):
        for i,ch in enumerate(r):
            if ch=='#': put(x+i,y+j,c)
            elif bg: put(x+i,y+j,bg)
rect(-1,-1,34,34,BLACK)
rect(1,1,32,21,BOARD)
rect(1,22,32,32,GREEN)
rect(1,16,32,17,BLUE)
tower=['#.##..##.#','##########','.########.','..######..','..######..','..##..##..','..##..##..','..######..','..######..','.########.','##########','##########']
art(12,3,tower,INK)
mtn=['..#..','.#.#.','#...#']
for (x,y) in [(2,4),(5,9),(26,3),(23,8),(27,11)]:
    rect(x,y-1,x+4,y+3,GREEN); art(x,y,mtn,INK)
rect(8,19,9,21,WHITE)                       # the player block
plus=['.#.','###','.#.']
rect(26,13,30,15+0,GREEN) if False else None

F={'Q':['.###.','#...#','#...#','#...#','#.#.#','#..#.','.##.#'],'U':['#...#']*6+['.###.'],'E':['#####','#....','#....','####.','#....','#....','#####'],'S':['.####','#....','#....','.###.','....#','....#','####.'],'T':['#####']+['..#..']*6}
for i,ch in enumerate('QUEST'): art(3+i*6,24,F[ch],INK)
im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
for (x,y),c in px.items():
    d.rectangle([round(PAD+x*cell),round(PAD+y*cell),round(PAD+(x+1)*cell)-1,round(PAD+(y+1)*cell)-1],fill=c)
mask=Image.new('L',(S,S),0); ImageDraw.Draw(mask).rounded_rectangle([PAD,PAD,S-PAD-1,S-PAD-1],radius=190,fill=255)
im.putalpha(mask); im.save('icon.png')
sys.exit()
for s in (1024,256,64,32):
    t=im.resize((s,s),Image.LANCZOS); sheet.paste(t,(x,0),t); x+=s+40
sheet.save('preview.png')
