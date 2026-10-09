import sys

# Dragon 32/64 BASIC token tables (Dragon ROM ordering)
CMDS = ["FOR","GO","REM","'","ELSE","IF","DATA","PRINT","ON","INPUT","END","NEXT","DIM","READ","LET","RUN",
"RESTORE","RETURN","STOP","POKE","CONT","LIST","CLEAR","NEW","DEF","CLOAD","CSAVE","OPEN","CLOSE","LLIST","SET","RESET",
"CLS","MOTOR","SOUND","AUDIO","EXEC","SKIPF","DEL","EDIT","TRON","TROFF","LINE","PCLS","PSET","PRESET","SCREEN","PCLEAR",
"COLOR","CIRCLE","PAINT","GET","PUT","DRAW","PCOPY","PMODE","PLAY","DLOAD","RENUM","TAB(","TO","SUB","FN","THEN",
"NOT","STEP","OFF","+","-","*","/","^","AND","OR",">","=","<","USING"]
FUNCS = ["SGN","INT","ABS","POS","RND","SQR","LOG","EXP","SIN","COS","TAN","ATN","PEEK","LEN","STR$","VAL",
"ASC","CHR$","EOF","JOYSTK","FIX","HEX$","LEFT$","RIGHT$","MID$","POINT","INKEY$","MEM","VARPTR","INSTR","TIMER","PPOINT",
"STRING$","USR"]

raw = open(sys.argv[1], "rb").read()
# bitstream, LSB first per byte (Dragon cassette bit order)
bits = []
for b in raw:
    for i in range(8):
        bits.append((b >> i) & 1)

def byte_at(pos):
    v = 0
    for i in range(8):
        v |= bits[pos + i] << i
    return v

def find_block(pos):
    # scan bit by bit for a 0x3C sync whose block checksum validates
    p = pos
    while p + 32 <= len(bits):
        if byte_at(p) == 0x3C:
            btype = byte_at(p + 8); blen = byte_at(p + 16)
            if btype in (0, 1, 0xFF) and p + 32 + 8 * blen <= len(bits):
                data = bytes(byte_at(p + 24 + 8 * i) for i in range(blen))
                csum = byte_at(p + 24 + 8 * blen)
                if csum == (btype + blen + sum(data)) & 0xFF:
                    return p + 8, btype, blen, data
        p += 1
    return None

pos = 0
blocks = []
while True:
    r = find_block(pos)
    if r is None:
        break
    p, btype, blen, data = r
    blocks.append((btype, blen, data, True, p // 8))
    if btype == 0xFF:
        break
    pos = p + 16 + 8 * blen + 8

print(f"{len(blocks)} blocks", file=sys.stderr)
prog = b""
for btype, blen, data, ok, off in blocks:
    print(f"  type={btype:02X} len={blen:3d} csum_ok={ok} at byte {off}", file=sys.stderr)
    if btype == 0:
        name = data[:8].decode("latin1"); ft, asc, gap = data[8], data[9], data[10]
        print(f"  namefile: {name!r} filetype={ft} ascii={asc:02X} gap={gap}", file=sys.stderr)
    elif btype == 1:
        prog += data

# detokenise
out = []
i = 0
while i + 4 <= len(prog):
    nxt = (prog[i] << 8) | prog[i + 1]
    if nxt == 0:
        break
    lineno = (prog[i + 2] << 8) | prog[i + 3]
    i += 4
    s = ""
    in_str = False
    while i < len(prog) and prog[i] != 0:
        b = prog[i]
        if b == 0x22:
            in_str = not in_str
            s += '"'
        elif in_str or b < 0x80:
            s += chr(b)
        elif b == 0xFF:
            i += 1
            f = prog[i] - 0x80
            s += FUNCS[f] if 0 <= f < len(FUNCS) else f"<FN{prog[i]:02X}>"
        else:
            c = b - 0x80
            s += CMDS[c] if c < len(CMDS) else f"<TOK{b:02X}>"
        i += 1
    i += 1
    out.append(f"{lineno} {s}")
print("\n".join(out))
