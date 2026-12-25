#include "../original.h"

// 0044df40
/* Update diagonals, walkability and textures of the marked cells */

uint32_t process_terrain_updates(void)

{
  int iVar1;
  char cVar2;
  char cVar3;
  ushort uVar4;
  ushort *puVar5;
  bool bVar6;
  byte bVar7;
  uint uVar8;
  uint uVar9;
  uint uVar10;
  uint uVar11;
  uint uVar12;
  uint uVar13;
  uint uVar14;
  uint uVar15;
  int iVar16;
  ushort **ppuVar17;
  int iVar18;
  uint uVar19;
  ushort *puVar20;
  int *piVar21;
  short *psVar22;
  int iVar23;
  byte *pbVar24;
  uint uVar25;
  int iVar26;
  ushort *puVar27;
  int iVar28;
  int iVar29;
  byte *pbVar30;
  uint *puVar31;
  undefined2 local_80;
  char local_7e;
  char cStack_7d;
  ushort uStack_7c;
  ushort *local_78;
  int local_74;
  int local_70;
  ushort *local_6c;
  int local_68;
  int local_64;
  int local_60;
  int local_5c;
  ushort *local_58;
  int local_54;
  int local_50;
  int local_4c;
  int local_48;
  int local_44;
  int local_40;
  int local_3c;
  int local_38;
  ushort *local_34;
  int local_30 [12];

  puVar31 = (uint *)(uint)uStack_7c;
  iVar18 = 0;
  if (0 < (int)level_land_counter_1) {
    local_34 = marked_cells;
    do {
      uVar4 = *local_34;
      local_7e = (char)uVar4;
      cStack_7d = (char)(uVar4 >> 8);
      uVar8 = (uVar4 & 0xfe) * 2 | uVar4 & 0xfe00;
      cVar2 = cStack_7d + -2;
      iVar1 = uVar8 * 4;
      puVar31 = &game_state.cells[0].flags + uVar8;
      uVar19 = *puVar31;
      *puVar31 = uVar19 | 0x10;
      uVar9 = (CONCAT11(cVar2,local_7e) & 0xfe) * 2 | CONCAT11(cVar2,local_7e) & 0xfe00;
      cVar3 = local_7e + '\x02';
      local_78 = (ushort *)(uVar9 * 4 + 0x8a03e4);
      uVar10 = (CONCAT11(cVar2,cVar3) & 0xfe) * 2 | CONCAT11(cVar2,cVar3) & 0xfe00;
      local_74 = uVar10 * 4 + 0x8a03e4;
      uVar11 = (CONCAT11(cStack_7d,cVar3) & 0xfe) * 2 | CONCAT11(cStack_7d,cVar3) & 0xfe00;
      cVar2 = cStack_7d + '\x02';
      local_70 = uVar11 * 4 + 0x8a03e4;
      uVar12 = (CONCAT11(cVar2,cVar3) & 0xfe) * 2 | CONCAT11(cVar2,cVar3) & 0xfe00;
      local_6c = (ushort *)(uVar12 * 4 + 0x8a03e4);
      uVar25 = (CONCAT11(cVar2,local_7e) & 0xfe) * 2 | CONCAT11(cVar2,local_7e) & 0xfe00;
      cVar3 = local_7e + -2;
      local_68 = uVar25 * 4 + 0x8a03e4;
      uVar13 = (CONCAT11(cVar2,cVar3) & 0xfe) * 2 | CONCAT11(cVar2,cVar3) & 0xfe00;
      local_64 = uVar13 * 4 + 0x8a03e4;
      uVar14 = (CONCAT11(cStack_7d,cVar3) & 0xfe) * 2 | CONCAT11(cStack_7d,cVar3) & 0xfe00;
      local_60 = uVar14 * 4 + 0x8a03e4;
      uVar15 = (CONCAT11(cStack_7d + -2,cVar3) & 0xfe) * 2 | CONCAT11(cStack_7d + -2,cVar3) & 0xfe00
      ;
      local_58 = (ushort *)(int)(&game_state.cells[0].height)[uVar8 * 2];
      local_5c = uVar15 * 4 + 0x8a03e4;
      local_54 = (int)(&game_state.cells[0].height)[uVar25 * 2];
      local_50 = (int)(&game_state.cells[0].height)[uVar11 * 2];
      local_4c = (int)(&game_state.cells[0].height)[uVar9 * 2];
      local_48 = (int)(&game_state.cells[0].height)[uVar14 * 2];
      local_44 = (int)(&game_state.cells[0].height)[uVar12 * 2];
      local_40 = (int)(&game_state.cells[0].height)[uVar10 * 2];
      local_3c = (int)(&game_state.cells[0].height)[uVar15 * 2];
      local_38 = (int)(&game_state.cells[0].height)[uVar13 * 2];
      iVar28 = local_44 + local_54 + local_50 + (int)local_58 >> 2;
      iVar26 = iVar28 - (int)local_58;
      iVar16 = iVar28 - local_54;
      iVar29 = iVar28 - local_44;
      iVar28 = iVar28 - local_50;
      if (iVar26 < 0) {
        iVar26 = -iVar26;
      }
      if (iVar16 < 0) {
        iVar16 = -iVar16;
      }
      if (iVar28 < 0) {
        iVar28 = -iVar28;
      }
      if (iVar29 < 0) {
        iVar29 = -iVar29;
      }
      iVar23 = 0;
      if (0 < iVar26) {
        iVar23 = iVar26;
      }
      if (iVar23 < iVar16) {
        iVar23 = iVar16;
      }
      if (iVar23 < iVar28) {
        iVar23 = iVar28;
      }
      if (iVar23 < iVar29) {
        iVar23 = iVar29;
      }
      bVar6 = false;
      if ((iVar26 == iVar23) || (iVar23 == iVar29)) {
        bVar6 = true;
      }
      if (bVar6) {
        uVar19 = uVar19 | 0x11;
      }
      else {
        uVar19 = uVar19 & 0xfffffffe | 0x10;
      }
      puVar27 = (ushort *)0x401;
      iVar16 = 0;
      iVar28 = 0;
      *puVar31 = uVar19;
      puVar20 = (ushort *)0x0;
      ppuVar17 = &local_58;
      do {
        puVar5 = *ppuVar17;
        if ((int)puVar20 < (int)puVar5) {
          puVar20 = puVar5;
        }
        if ((int)puVar5 < (int)puVar27) {
          iVar16 = iVar28;
          puVar27 = puVar5;
        }
        ppuVar17 = ppuVar17 + 1;
        iVar28 = iVar28 + 1;
      } while (ppuVar17 < &local_34);
      if (0xf < iVar16) {
        iVar16 = 0xf;
      }
      (&game_state.cells[0].object_shadow)[iVar1] =
           (&game_state.cells[0].object_shadow)[iVar1] & 0xf | (char)iVar16 << 4;
      if (puVar20 == (ushort *)0x0) {
        if ((*(byte *)((int)&game_state.cells[0].flags + iVar1 + 3) & 4) == 0) {
          (&game_state.cells[0].cliff)[iVar1] = 0;
        }
      }
      else {
        if ((*(byte *)((int)&game_state.cells[0].flags + iVar1 + 3) & 4) == 0) {
          iVar16 = (int)puVar20 - (int)puVar27 >> 3;
          if (0x7f < iVar16) {
            iVar16 = 0x7f;
          }
          if (iVar16 < 1) {
            iVar16 = 1;
          }
          (&game_state.cells[0].cliff)[iVar1] = (byte)iVar16;
        }
        if (((int)puVar27 < 1) || (0x1ff < (int)puVar20)) {
          *puVar31 = *puVar31 & 0xffffffdf;
        }
        else {
          *puVar31 = *puVar31 | 0x20;
        }
      }
      if ((((local_58 == (ushort *)0x0) && (local_54 == 0)) && (local_50 == 0)) && (local_44 == 0))
      {
        ppuVar17 = &local_78;
        uVar19 = *puVar31;
        *puVar31 = uVar19 | 0x1000000;
        do {
          if ((**ppuVar17 & 0x200) != 0) {
            *puVar31 = uVar19 & 0xfeffffff;
            break;
          }
          ppuVar17 = ppuVar17 + 1;
        } while (ppuVar17 < &local_58);
        if ((*puVar31 & 0x1000000) != 0) {
          local_30[0] = local_40;
          local_30[1] = local_4c;
          local_30[2] = local_3c;
          local_30[3] = local_48;
          cVar2 = cStack_7d + '\x04';
          local_80 = CONCAT11(cVar2,local_7e + -2);
          uVar19 = (uint)local_80;
          local_30[4] = local_38;
          uVar9 = (uint)local_80;
          local_80 = CONCAT11(cVar2,local_7e);
          uVar10 = (uint)local_80;
          uVar8 = (uint)local_80;
          local_30[5] = (int)(&game_state.cells[0].height)
                             [((uVar19 & 0xfe) * 2 | uVar9 & 0xfe00) * 2];
          local_80 = CONCAT11(cVar2,local_7e + '\x02');
          uVar9 = (uint)local_80;
          uVar19 = (uint)local_80;
          local_30[6] = (int)(&game_state.cells[0].height)
                             [((uVar8 & 0xfe) * 2 | uVar10 & 0xfe00) * 2];
          local_7e = local_7e + '\x04';
          local_80 = CONCAT11(cVar2,local_7e);
          uVar10 = (uint)local_80;
          uVar8 = (uint)local_80;
          local_30[7] = (int)(&game_state.cells[0].height)
                             [((uVar19 & 0xfe) * 2 | uVar9 & 0xfe00) * 2];
          local_80 = CONCAT11(cStack_7d + '\x02',local_7e);
          local_30[8] = (int)(&game_state.cells[0].height)
                             [((uVar8 & 0xfe) * 2 | uVar10 & 0xfe00) * 2];
          uVar19 = (uint)local_80;
          uVar9 = (uint)local_80;
          local_80 = CONCAT11(cStack_7d,local_7e);
          uVar10 = (uint)local_80;
          uVar8 = (uint)local_80;
          local_30[9] = (int)(&game_state.cells[0].height)
                             [((uVar19 & 0xfe) * 2 | uVar9 & 0xfe00) * 2];
          local_80 = CONCAT11(cStack_7d + -2,local_7e);
          local_30[10] = (int)(&game_state.cells[0].height)
                              [((uVar8 & 0xfe) * 2 | uVar10 & 0xfe00) * 2];
          local_30[0xb] =
               (int)(&game_state.cells[0].height)[((local_80 & 0xfe) * 2 | local_80 & 0xfe00) * 2];
          piVar21 = local_30;
          do {
            if ((int)(steep_walk_limit * 7 + (steep_walk_limit * 7 >> 0x1f & 7U)) >> 3 < *piVar21) {
              *puVar31 = *puVar31 & 0xfeffffff;
              break;
            }
            piVar21 = piVar21 + 1;
          } while (piVar21 < &stack0x00000000);
        }
      }
      else {
        *puVar31 = *puVar31 & 0xfeffffff;
      }
      local_34 = local_34 + 1;
      iVar18 = iVar18 + 1;
    } while (iVar18 < (int)level_land_counter_1);
  }
  iVar18 = 0;
  if (0 < (int)level_land_counter_1) {
    puVar20 = marked_cells;
    do {
      uVar4 = *puVar20;
      local_7e = (char)uVar4;
      cStack_7d = (char)(uVar4 >> 8);
      uVar19 = (uVar4 & 0xfe) * 2 | uVar4 & 0xfe00;
      cVar2 = cStack_7d + '\x02';
      iVar1 = uVar19 * 4;
      puVar31 = &game_state.cells[0].flags + uVar19;
      cVar3 = local_7e + '\x02';
      iVar16 = ((CONCAT11(cVar2,local_7e) & 0xfe) * 2 | CONCAT11(cVar2,local_7e) & 0xfe00) * 4;
      local_78 = (ushort *)(iVar16 + 0x8a03e4);
      iVar28 = ((CONCAT11(cVar2,cVar3) & 0xfe) * 2 | CONCAT11(cVar2,cVar3) & 0xfe00) * 4;
      local_74 = iVar28 + 0x8a03e4;
      pbVar30 = &game_state.cells[0].cliff + iVar1;
      iVar26 = ((CONCAT11(cStack_7d,cVar3) & 0xfe) * 2 | CONCAT11(cStack_7d,cVar3) & 0xfe00) * 4;
      local_70 = iVar26 + 0x8a03e4;
      if (((*pbVar30 < 0xab) && ((&game_state.cells[0].cliff)[iVar16] < 0xab)) &&
         (((&game_state.cells[0].cliff)[iVar28] < 0xab &&
          ((&game_state.cells[0].cliff)[iVar26] < 0xab)))) {
        *puVar31 = *puVar31 & 0xfffbffff;
      }
      else {
        *puVar31 = *puVar31 | 0x40000;
      }
      pbVar24 = &game_state.cells[0].category + iVar1;
      bVar7 = (*(byte *)((0x5aa319 - (uint)(*pbVar30 == 0)) +
                        ((uint)((&game_state.cells[0].cliff)[iVar16] != 0) +
                        ((3 - (uint)((&game_state.cells[0].cliff)[iVar28] == 0)) +
                        (uint)((&game_state.cells[0].cliff)[iVar26] == 0) * -2) * 2) * 2) ^ *pbVar24
              ) & 0xf ^ *pbVar24;
      *pbVar24 = bVar7;
      if (((*puVar31 & 0x1000000) != 0) && ((terrain_categories[bVar7 & 0xf].kind & 0x3c) == 0)) {
        *puVar31 = *puVar31 & 0xfeffffff;
      }
      puVar20 = puVar20 + 1;
      iVar18 = iVar18 + 1;
    } while (iVar18 < (int)level_land_counter_1);
  }
  iVar18 = 0;
  if (0 < (int)level_land_counter_1) {
    do {
      uVar4 = marked_cells[iVar18];
      local_7e = (char)uVar4;
      cStack_7d = (char)(uVar4 >> 8);
      if ((session_flags & 0x80) == 0) {
        uVar19 = (uVar4 & 0xfe) * 2 | uVar4 & 0xfe00;
        puVar31 = &game_state.cells[0].flags + uVar19;
        psVar22 = &game_state.cells[0].height + uVar19 * 2;
        if ((*psVar22 == 0) &&
           ((terrain_categories[(&game_state.cells[0].category)[uVar19 * 4] & 0xf].kind & 1) != 0))
        {
          cVar2 = cStack_7d + -2;
          cVar3 = local_7e + -2;
          local_78 = (ushort *)
                     (((CONCAT11(cVar2,local_7e) & 0xfe) * 2 | CONCAT11(cVar2,local_7e) & 0xfe00) *
                      4 + 0x8a03e4);
          local_74 = ((CONCAT11(cVar2,cVar3) & 0xfe) * 2 | CONCAT11(cVar2,cVar3) & 0xfe00) * 4 +
                     0x8a03e4;
          bVar6 = true;
          local_70 = ((CONCAT11(cStack_7d,cVar3) & 0xfe) * 2 | CONCAT11(cStack_7d,cVar3) & 0xfe00) *
                     4 + 0x8a03e4;
          ppuVar17 = &local_78;
          do {
            if ((terrain_categories[(byte)(*ppuVar17)[6] & 0xf].kind & 1) == 0) {
              bVar6 = false;
              break;
            }
            ppuVar17 = ppuVar17 + 1;
          } while (ppuVar17 < &local_6c);
          if (bVar6) {
            *psVar22 = 1;
          }
        }
      }
      uStack_7c = (ushort)puVar31;
      if (*(char *)((int)land_conditional_array + iVar18) != '\0') {
        set_landscape_c_4_2(CONCAT22(uStack_7c,uVar4));
      }
      iVar18 = iVar18 + 1;
    } while (iVar18 < (int)level_land_counter_1);
  }
  iVar18 = 0;
  if (0 < (int)level_land_counter_1) {
    do {
      uStack_7c = (ushort)puVar31;
      if (*(char *)((int)land_conditional_array + iVar18) != '\0') {
        rebuild_globe_tile(CONCAT22(uStack_7c,marked_cells[iVar18]));
      }
      iVar18 = iVar18 + 1;
    } while (iVar18 < (int)level_land_counter_1);
  }
  level_land_counter_1 = 0;
  session_flags = session_flags & 0xffffff7f;
  puVar31 = update_landscape_block_array;
  for (iVar18 = 0x1000; iVar18 != 0; iVar18 = iVar18 + -1) {
    *puVar31 = 0;
    puVar31 = puVar31 + 1;
  }
  return;
}
