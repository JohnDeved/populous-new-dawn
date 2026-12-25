#include "../original.h"

// 00403f00
/* Flatten the ground under a building to its lowest or average height. */

void level_building_ground(T_building *object)

{
  char cVar1;
  char cVar2;
  T_shape_entry *psVar3;
  ushort uVar4;
  undefined4 uVar5;
  uint uVar6;
  undefined2 uVar7;
  undefined3 uVar8;
  char cVar9;
  char cVar10;
  short sVar11;
  T_shape_entry *psVar12;
  int iVar13;
  uint uVar14;
  uint uVar15;
  uint uVar16;
  uint uVar17;
  byte *pbVar18;
  T_shape_entry **ppsVar19;
  T_shape_entry *psVar20;
  byte *pbVar21;
  uint uVar22;
  undefined4 local_2e;
  undefined2 local_2a;
  struct __attribute__((packed)) { undefined4 local_28; int local_24; int local_20; int local_1c; T_shape_entry * local_18; uint local_14; uint local_10; uint local_c; uint local_8; int local_4; } frame_28;

  iVar13 = (int)(short)((int)((int)(short)object->angle +
                             ((int)(short)object->angle >> 0x1f & 0x1ffU)) >> 9);
  frame_28.local_18 = shapes + objs0_mem[(short)object->sprite].shapes[iVar13];
  frame_28.local_28 = (T_shape_entry *)(CONCAT31(((B3 *)((uint8_t *)&(frame_28.local_28) + 1))->v,(char)(object->anchor_x >> 8)) & 0xfffffffe);
  frame_28.local_28 = (T_shape_entry *)
             (CONCAT22(PART(frame_28.local_28,2,2),CONCAT11((char)(object->anchor_y >> 8),(undefined1)frame_28.local_28))
             & 0xfffffeff);
  psVar20 = (T_shape_entry *)0x400;
  PART(local_2e,0,1) = (char)frame_28.local_28;
  PART(local_2e,1,1) = (char)((uint)frame_28.local_28 >> 8);
  PART(local_2e,0,2) = CONCAT11(PART(local_2e,1,1) - frame_28.local_18->origin_y,(char)local_2e - frame_28.local_18->origin_x)
  ;
  pbVar18 = frame_28.local_18->mask;
  psVar12 = (T_shape_entry *)0x0;
  frame_28.local_14 = (uint)frame_28.local_18->width;
  frame_28.local_4 = 0;
  frame_28.local_10 = (uint)frame_28.local_18->depth;
  pbVar21 = pbVar18;
  uVar4 = (ushort)local_2e;
  uVar5 = local_2e;
  for (uVar14 = frame_28.local_10; uVar6 = frame_28.local_14, local_2e = uVar5, uVar14 != 0; uVar14 = uVar14 - 1) {
    while (PART(local_2a,1,1) = (byte)(uVar4 >> 8), uVar6 != 0) {
      PART(local_2a,0,1) = (byte)uVar4;
      if ((*pbVar21 & 1) != 0) {
        uVar7 = (ushort)local_2e;
        local_2e = CONCAT22(uVar4,(ushort)local_2e);
        if ((((byte)local_2a & 0xfe) == 0xfe) || ((PART(local_2a,1,1) & 0xfe) == 0xfe)) {
          local_2e = CONCAT13(PART(local_2a,1,1) + 2,(undefined3)local_2e);
          frame_28.local_28 = (T_shape_entry *)
                     (int)(&game_state.cells[0].height)[((uVar4 & 0xfe) * 2 | uVar4 & 0xfe00) * 2];
          uVar15 = (uint)PART(local_2e,2,2);
          uVar16 = (uint)PART(local_2e,2,2);
          ((B3 *)((uint8_t *)&(local_2e) + 0))->v = CONCAT12((byte)local_2a + 2,uVar7);
          uVar8 = (undefined3)local_2e;
          local_2e = CONCAT13(PART(local_2a,1,1) + 2,(undefined3)local_2e);
          frame_28.local_24 = (int)(&game_state.cells[0].height)[((uVar15 & 0xfe) * 2 | uVar16 & 0xfe00) * 2]
          ;
          uVar15 = (uint)PART(local_2e,2,2);
          uVar16 = (uint)PART(local_2e,2,2);
          local_2e = CONCAT13(PART(local_2a,1,1),uVar8);
          frame_28.local_20 = (int)(&game_state.cells[0].height)[((uVar15 & 0xfe) * 2 | uVar16 & 0xfe00) * 2]
          ;
          frame_28.local_1c = (int)(&game_state.cells[0].height)
                          [((PART(local_2e,2,2) & 0xfe) * 2 | PART(local_2e,2,2) & 0xfe00) * 2];
        }
        else {
          uVar15 = (uVar4 & 0xfe) * 2 | uVar4 & 0xfe00;
          frame_28.local_28 = (T_shape_entry *)(int)(&game_state.cells[0].height)[uVar15 * 2];
          frame_28.local_24 = (int)(&game_state.cells[0x80].height)[uVar15 * 2];
          frame_28.local_20 = (int)(&game_state.cells[0x81].height)[uVar15 * 2];
          frame_28.local_1c = (int)(&game_state.cells[1].height)[uVar15 * 2];
        }
        frame_28.local_4 = frame_28.local_4 + 4;
        ppsVar19 = (T_shape_entry **)&frame_28.local_28;
        do {
          psVar3 = *ppsVar19;
          if ((int)psVar3 < (int)psVar20) {
            psVar20 = psVar3;
          }
          psVar12 = (T_shape_entry *)(psVar3->sockets + (int)(psVar12->sockets + -0x10));
          ppsVar19 = ppsVar19 + 1;
        } while (ppsVar19 < &frame_28.local_18);
      }
      local_2a = CONCAT11(PART(local_2a,1,1),(byte)local_2a + 2);
      pbVar21 = pbVar21 + 1;
      frame_28.local_8 = uVar6 - 1;
      uVar4 = local_2a;
      uVar6 = frame_28.local_8;
    }
    local_2a = CONCAT11(PART(local_2a,1,1) + 2,(char)local_2e);
    uVar4 = local_2a;
    uVar5 = local_2e;
  }
  if (frame_28.local_4 != 0) {
    psVar12 = (T_shape_entry *)((int)psVar12 / frame_28.local_4);
  }
  if ((unit_type_array_building[object->model].flags & 0x20000) == 0) {
    psVar12 = psVar20;
  }
  if ((int)psVar12 < 1) {
    psVar12 = (T_shape_entry *)0x1;
  }
  frame_28.local_c = 1;
  if ((unit_type_array_building[object->model].flags & 0x40000) != 0) {
    frame_28.local_c = 5;
  }
  PART(local_2e,0,2) = (ushort)uVar5;
  local_2a = (ushort)local_2e;
  PART(local_2e,0,1) = (char)uVar5;
  uVar14 = frame_28.local_10;
  while (uVar6 = frame_28.local_14, uVar4 = local_2a, uVar14 != 0) {
    for (; PART(local_2a,1,1) = (byte)(uVar4 >> 8), cVar10 = PART(local_2a,1,1), uVar6 != 0;
        uVar6 = uVar6 - 1) {
      PART(local_2a,0,1) = (byte)uVar4;
      cVar9 = (byte)local_2a;
      if ((frame_28.local_c & *pbVar18) != 0) {
        uVar15 = (uVar4 & 0xfe) * 2 | uVar4 & 0xfe00;
        cVar1 = PART(local_2a,1,1) + '\x02';
        local_2a = CONCAT11(cVar1,(byte)local_2a);
        frame_28.local_28 = (T_shape_entry *)(uVar15 * 4 + 0x8a03e4);
        uVar22 = (local_2a & 0xfe) * 2 | local_2a & 0xfe00;
        cVar2 = (byte)local_2a + '\x02';
        local_2a = CONCAT11(cVar1,cVar2);
        frame_28.local_24 = uVar22 * 4 + 0x8a03e4;
        uVar16 = (local_2a & 0xfe) * 2 | local_2a & 0xfe00;
        local_2a = CONCAT11(cVar10,cVar2);
        frame_28.local_20 = uVar16 * 4 + 0x8a03e4;
        uVar17 = (local_2a & 0xfe) * 2 | local_2a & 0xfe00;
        ppsVar19 = (T_shape_entry **)&frame_28.local_28;
        frame_28.local_1c = uVar17 * 4 + 0x8a03e4;
        do {
          psVar20 = *ppsVar19;
          ppsVar19 = ppsVar19 + 1;
          sVar11 = (short)psVar12;
          psVar20->inside_x = (char)sVar11;
          psVar20->inside_y = (char)((ushort)sVar11 >> 8);
        } while (ppsVar19 < &frame_28.local_18);
        if (((((*pbVar18 & 0xf8) != 0) && (0xc < object->model)) && (object->model < 0xf)) &&
           ((*pbVar18 & 8) != 0)) {
          switch(iVar13) {
          case 0:
            (&game_state.cells[0].height)[uVar15 * 2] = sVar11;
            (&game_state.cells[0].height)[uVar22 * 2] = sVar11 + -1;
            (&game_state.cells[0].height)[uVar16 * 2] = sVar11 + -1;
            (&game_state.cells[0].height)[uVar17 * 2] = sVar11;
            break;
          case 1:
            (&game_state.cells[0].height)[uVar15 * 2] = sVar11;
            (&game_state.cells[0].height)[uVar22 * 2] = sVar11;
            (&game_state.cells[0].height)[uVar16 * 2] = sVar11 + -1;
            (&game_state.cells[0].height)[uVar17 * 2] = sVar11 + -1;
            break;
          case 2:
            (&game_state.cells[0].height)[uVar15 * 2] = sVar11 + -1;
            (&game_state.cells[0].height)[uVar22 * 2] = sVar11;
            (&game_state.cells[0].height)[uVar16 * 2] = sVar11;
            (&game_state.cells[0].height)[uVar17 * 2] = sVar11 + -1;
            break;
          case 3:
            (&game_state.cells[0].height)[uVar15 * 2] = sVar11 + -1;
            (&game_state.cells[0].height)[uVar22 * 2] = sVar11 + -1;
            (&game_state.cells[0].height)[uVar16 * 2] = sVar11;
            (&game_state.cells[0].height)[uVar17 * 2] = sVar11;
          }
        }
      }
      local_2a = CONCAT11(cVar10,cVar9 + '\x02');
      pbVar18 = pbVar18 + 1;
      uVar4 = local_2a;
    }
    local_2a = CONCAT11(PART(local_2a,1,1) + '\x02',(char)local_2e);
    uVar14 = uVar14 - 1;
    frame_28.local_8 = uVar14;
  }
  PART(local_2e,1,1) = (char)((uint)uVar5 >> 8);
  PART(local_2e,2,2) = (ushort)((uint)uVar5 >> 0x10);
  PART(local_2e,0,2) = CONCAT11(PART(local_2e,1,1) + frame_28.local_18->origin_y,(char)local_2e + frame_28.local_18->origin_x)
  ;
  uVar14 = (int)frame_28.local_14 >> 1;
  if ((uint)((int)frame_28.local_14 >> 1) <= (uint)((int)frame_28.local_10 >> 1)) {
    uVar14 = (int)frame_28.local_10 >> 1;
  }
  queue_terrain_update(local_2e,uVar14,1);
  return;
}
