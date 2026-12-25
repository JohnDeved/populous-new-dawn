#include "../original.h"

// 0044ff80
/* Set or clear the 77 protected cells of a reincarnation site and lift the fog there */

uint32_t mark_reincarnation_site(short *param_1,sbyte param_2,char param_3)

{
  char cVar1;
  uint *puVar2;
  ushort uVar3;
  uint uVar4;
  ushort uVar5;
  ushort uVar6;
  ushort uVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  ushort uVar11;
  char cVar12;
  byte bVar13;
  char cVar14;
  ushort *puVar15;
  undefined4 *puVar16;
  byte bStack_37f;
  undefined2 local_37e;
  struct __attribute__((packed)) { short local_37c; short local_37a; undefined4 local_378; int local_374; uint local_370; uint local_36c; undefined4 local_368; ushort local_364; char gap_360[2]; int local_360; ushort local_35c; char gap_358[2]; int local_358; ushort local_354; char gap_350[2]; int local_350; ushort local_34c; char gap_348[2]; int local_348; ushort local_344; char gap_340[2]; int local_340; ushort local_33c; char gap_338[2]; int local_338; ushort local_334; char gap_330[2]; int local_330; ushort local_32c; char gap_328[2]; int local_328; ushort local_324; char gap_320[2]; undefined4 local_320; ushort local_31c[398]; } frame_37c;

  frame_37c.local_37c = *param_1;
  frame_37c.local_37a = param_1[1];
  list_cells_around(&frame_37c.local_37c,&frame_37c.local_320,&frame_37c.local_374);
  frame_37c.local_378 = 0;
  if (0 < frame_37c.local_374) {
    puVar15 = frame_37c.local_31c;
    do {
      uVar3 = *puVar15 & 0xfe;
      frame_37c.local_37c = uVar3 << 8;
      bVar13 = (byte)(*puVar15 >> 8);
      bStack_37f = bVar13 & 0xfe;
      frame_37c.local_37a = (ushort)bStack_37f << 8;
      cVar12 = (char)uVar3;
      cVar14 = bStack_37f + 2;
      local_37e = CONCAT11(cVar14,cVar12 + -2);
      uVar3 = local_37e;
      frame_37c.local_364 = local_37e;
      local_37e = CONCAT11(cVar14,cVar12);
      uVar5 = local_37e;
      frame_37c.local_35c = local_37e;
      cVar1 = cVar12 + '\x02';
      local_37e = CONCAT11(cVar14,cVar1);
      uVar6 = local_37e;
      frame_37c.local_354 = local_37e;
      local_37e = CONCAT11(bVar13,cVar1) & 0xfeff;
      uVar7 = local_37e;
      frame_37c.local_34c = local_37e;
      cVar14 = bStack_37f - 2;
      local_37e = CONCAT11(cVar14,cVar1);
      uVar8 = local_37e;
      frame_37c.local_344 = local_37e;
      local_37e = CONCAT11(cVar14,cVar12);
      uVar9 = local_37e;
      frame_37c.local_33c = local_37e;
      local_37e = CONCAT11(cVar14,cVar12 + -2);
      uVar10 = local_37e;
      frame_37c.local_334 = local_37e;
      local_37e = CONCAT11(bVar13,cVar12 + -2) & 0xfeff;
      uVar11 = local_37e;
      frame_37c.local_32c = local_37e;
      local_37e = CONCAT11(bVar13,cVar12) & 0xfeff;
      frame_37c.local_324 = local_37e;
      frame_37c.local_368 = ((uVar3 & 0xfe) * 2 | uVar3 & 0xfe00) * 4 + 0x8a03e4;
      frame_37c.local_360 = ((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4 + 0x8a03e4;
      frame_37c.local_358 = ((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 4 + 0x8a03e4;
      frame_37c.local_350 = ((uVar7 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
      frame_37c.local_348 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
      frame_37c.local_340 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
      frame_37c.local_338 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
      frame_37c.local_330 = ((uVar11 & 0xfe) * 2 | uVar11 & 0xfe00) * 4 + 0x8a03e4;
      puVar16 = &frame_37c.local_368;
      frame_37c.local_328 = ((local_37e & 0xfe) * 2 | local_37e & 0xfe00) * 4 + 0x8a03e4;
      do {
        puVar2 = (uint *)*puVar16;
        if ((puVar2[2] & 0x3ff) == 0) {
          *(byte *)((int)puVar2 + 0xb) = *(byte *)((int)puVar2 + 0xb) & 0xf0 | param_2 + 1U;
          if (param_3 == '\x01') {
            *puVar2 = *puVar2 | 0x10000;
          }
          else {
            *puVar2 = *puVar2 & 0xfffeffff;
          }
        }
        puVar16 = puVar16 + 2;
      } while (puVar16 < &frame_37c.local_320);
      puVar15 = puVar15 + 4;
      frame_37c.local_378 = frame_37c.local_378 + 1;
    } while (frame_37c.local_378 < frame_37c.local_374);
  }
  if ((((((byte)level_flags & 4) != 0) && (param_3 == '\x01')) && (param_2 == player_tribe)) &&
     (bVar13 = start_cell_search('\x02',0,0,7), bVar13 != 0)) {
    frame_37c.local_368 = CONCAT31(((B3 *)((uint8_t *)&(frame_37c.local_368) + 1))->v,(char)((ushort)*param_1 >> 8)) & 0xfffffffe;
    frame_37c.local_368 = CONCAT22(PART(frame_37c.local_368,2,2),CONCAT11((char)((ushort)param_1[1] >> 8),(char)frame_37c.local_368))
                & 0xfffffeff;
    cVar14 = next_search_cell(bVar13,&frame_37c.local_36c,&frame_37c.local_370);
    while (cVar14 != '\0') {
      PART(frame_37c.local_368,1,1) = (char)(frame_37c.local_368 >> 8);
      uVar4 = (uint)frame_37c.local_378 >> 0x10;
      PART(frame_37c.local_378,2,2) = (undefined2)uVar4;
      PART(frame_37c.local_378,0,2) =
           CONCAT11((char)frame_37c.local_370 * '\x02' + PART(frame_37c.local_368,1,1),
                    (char)frame_37c.local_36c * '\x02' + (char)frame_37c.local_368);
      reveal_cells(3,frame_37c.local_378);
      cVar14 = next_search_cell(bVar13,&frame_37c.local_36c,&frame_37c.local_370);
    }
    end_cell_search(bVar13);
  }
  return;
}
