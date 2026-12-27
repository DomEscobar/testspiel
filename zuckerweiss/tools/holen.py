"""Laedt die CC0-Vorlagen von Poly Haven. Aufruf: python holen.py <zielordner>"""
import sys, os, json, urllib.request, concurrent.futures as cf
Z = sys.argv[1]; H = {'User-Agent': 'Mozilla/5.0'}
MOD = 'GothicBed_01 GothicCommode_01 ClassicConsole_01 GreenChair_01 ArmChair_01 WoodenTable_01 WoodenChair_01 round_wooden_table_01 ornate_mirror_01 vintage_grandfather_clock_01 spinning_wheel_01 fancy_picture_frame_01 fancy_picture_frame_02 painted_wooden_cabinet_02 painted_wooden_nightstand painted_wooden_chair_02 painted_wooden_bench painted_wooden_shelves wooden_stool_01 wooden_stool_02 wooden_bucket_01 wooden_bucket_02 wine_barrel_01 wicker_basket_01 wooden_crate_01 wooden_lantern_01 wooden_candlestick brass_candleholders brass_pan_01 brass_pot_01 brass_pot_02 ceramic_pot ceramic_vase_01 ceramic_vase_02 antique_ceramic_vase_01 tea_set_01 wooden_bowl_01 wooden_cutting_board wooden_spoon yellow_onion fish_knife vintage_wooden_drawer_01 wooden_bookshelf_worn round_spectacles treasure_chest throw_pillows_01 wooden_axe planter_pot_clay side_table_tall_01 magnifying_glass_01 book_encyclopedia_set_01 dutch_ship_medium'.split()
TEX = 'dark_wooden_planks weathered_brown_planks wood_floor_worn old_wood_floor white_plaster_02 plastered_wall yellow_plaster blue_painted_planks wood_table_worn worn_tile_floor terracotta_floor_tiles red_brick rough_linen fine_grained_wood quatrefoil_jacquard_fabric cobblestone_floor_08 fabric_leather_01 wood_table_001 interior_tiles beige_wall_001'.split()
def js(u): return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=60).read())
def dl(u, p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=120).read())
def mod(n):
    f = js(f'https://api.polyhaven.com/files/{n}')['gltf']['1k']['gltf']; b = f'{Z}/m/{n}/'
    dl(f['url'], b + n + '.gltf')
    for p, i in f.get('include', {}).items():
        if '..' not in p: dl(i['url'], b + p)
def tex(n):
    f = js(f'https://api.polyhaven.com/files/{n}')
    for k, s in (('Diffuse', 'd'), ('nor_gl', 'n'), ('Rough', 'r')):
        dl(f[k]['1k']['jpg']['url'], f'{Z}/t/{n}_{s}.jpg')
with cf.ThreadPoolExecutor(10) as x:
    for n, j in [(n, x.submit(mod, n)) for n in MOD] + [(n, x.submit(tex, n)) for n in TEX]:
        try: j.result()
        except Exception as e: print('FEHLT', n, e)
