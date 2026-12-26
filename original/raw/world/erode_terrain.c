#include "../original.h"

// 004983a0
/* Drainage and erosion pass over cells near water */

void erode_terrain(undefined4 param_1,short param_2)

{
  int *piVar1;
  int iVar2;
  longlong lVar3;
  int iVar4;
  int iVar5;
  int iVar6;
  uint uVar7;
  uint uVar8;
  short sVar9;
  int *piVar10;
  uint uVar11;
  uint uVar12;
  int iVar13;
  int *piVar14;
  undefined2 uVar16;
  undefined4 uVar15;
  int iVar17;
  undefined2 local_c0;
  char local_be;
  char cStack_bd;
  short local_bc;
  int local_ac;
  int local_98;
  int local_94;
  int local_90;
  int local_40;
  int local_3c;
  int local_38;
  int local_2c;
  int *local_20 [8];

  uVar8 = big_temp_buffer;
  iVar5 = (int)param_2;
  iVar4 = iVar5 * 2;
  local_ac = -99999;
  local_be = (char)param_1;
  local_be = local_be + (char)param_2 * -2;
  cStack_bd = (char)((uint)param_1 >> 8);
  cStack_bd = cStack_bd + (char)param_2 * -2;
  if (0 < iVar4) {
    sVar9 = 0;
    local_bc = (short)iVar4;
    piVar14 = (int *)big_temp_buffer;
    local_2c = iVar4;
    PART(local_c0,1,1) = cStack_bd;
    do {
      local_c0 = CONCAT11(PART(local_c0,1,1),local_be);
      for (iVar17 = 0; iVar17 < iVar4; iVar17 = iVar17 + 1) {
        iVar6 = (&game_state.cells[0].height)[((local_c0 & 0xfe) * 2 | local_c0 & 0xfe00) * 2] *
                0x10000;
        *piVar14 = iVar6;
        iVar13 = iVar6;
        if ((iVar6 <= local_ac) && (iVar13 = local_ac, iVar6 < 1)) {
          *piVar14 = -0x320000;
        }
        local_ac = iVar13;
        piVar14[1] = -1;
        *(short *)(piVar14 + 2) = sVar9 + (short)iVar17;
        local_c0 = CONCAT11(PART(local_c0,1,1),(char)local_c0 + '\x02');
        *(undefined2 *)((int)piVar14 + 10) = 0xffff;
        piVar14[3] = 0;
        piVar14 = piVar14 + 4;
      }
      PART(local_c0,1,1) = PART(local_c0,1,1) + '\x02';
      sVar9 = sVar9 + local_bc;
      local_2c = local_2c + -1;
    } while (local_2c != 0);
  }
  if (0 < local_ac) {
    iVar17 = iVar4 + -1;
    piVar14 = (int *)(iVar5 * 0x20 + 0x10 + uVar8);
    if (1 < iVar17) {
      piVar10 = piVar14;
      local_3c = iVar4 + -2;
      do {
        local_38 = iVar4 + -2;
        if (1 < iVar17) {
          do {
            local_20[0] = piVar10 + iVar5 * -8;
            local_20[5] = local_20[0] + 4;
            local_20[2] = local_20[5] + iVar5 * 8;
            local_20[7] = local_20[5] + iVar5 * 8 + iVar5 * 8;
            local_20[3] = local_20[7] + -4;
            local_20[6] = local_20[7] + -8;
            local_20[1] = local_20[6] + iVar5 * -8;
            uVar12 = 0xfffe7961;
            iVar13 = 0;
            local_98 = 0;
            local_20[4] = local_20[1] + iVar5 * -8;
            piVar1 = local_20[1] + iVar5 * -8 + iVar5 * 8 + 4;
            do {
              uVar7 = *piVar1 - *local_20[iVar13];
              if (3 < iVar13) {
                uVar7 = (uint)((longlong)(int)uVar7 * 0xb505) >> 0x10 |
                        (int)((ulonglong)((longlong)(int)uVar7 * 0xb505) >> 0x20) << 0x10;
              }
              if ((int)uVar12 < (int)uVar7) {
                uVar12 = uVar7;
                local_98 = iVar13;
              }
              iVar13 = iVar13 + 1;
            } while (iVar13 < 8);
            piVar10 = piVar1 + 4;
            local_38 = local_38 + -1;
            *(short *)((int)piVar1 + 10) = (short)local_20[local_98][2];
            piVar1[1] = uVar12;
          } while (local_38 != 0);
        }
        piVar10 = piVar10 + 8;
        local_3c = local_3c + -1;
      } while (local_3c != 0);
    }
    iVar5 = 0;
    while (iVar13 = local_ac, -1 < iVar13) {
      local_ac = iVar13 + -0x20000;
      if (1 < iVar17) {
        piVar10 = piVar14;
        local_40 = iVar4 + -2;
        do {
          iVar6 = iVar4 + -2;
          if (1 < iVar17) {
            do {
              if (((*piVar10 <= iVar13) && (local_ac < *piVar10)) && (-1 < piVar10[1])) {
                piVar1 = (int *)(*(short *)((int)piVar10 + 10) * 0x10 + 0xc + uVar8);
                *piVar1 = *piVar1 + piVar10[3] + 1;
                iVar2 = *(int *)(*(short *)((int)piVar10 + 10) * 0x10 + 0xc + uVar8);
                if (iVar5 < iVar2) {
                  iVar5 = iVar2;
                }
              }
              if (iVar5 < piVar10[3]) {
                iVar5 = piVar10[3];
              }
              piVar10 = piVar10 + 4;
              iVar6 = iVar6 + -1;
            } while (iVar6 != 0);
          }
          piVar10 = piVar10 + 8;
          local_40 = local_40 + -1;
        } while (local_40 != 0);
      }
    }
    if (0 < iVar5) {
      iVar5 = (int)(0x100000000 / (longlong)(iVar5 << 0x10));
    }
    if (1 < iVar17) {
      local_94 = iVar4 + -2;
      do {
        local_90 = iVar4 + -2;
        if (1 < iVar17) {
          do {
            if ((0 < *piVar14) && (-1 < piVar14[1])) {
              uVar12 = 0;
              if (1 < piVar14[3]) {
                lVar3 = (longlong)(piVar14[3] << 0x10) * (longlong)iVar5;
                lVar3 = (longlong)
                        (int)(((uint)lVar3 >> 0x10 | (int)((ulonglong)lVar3 >> 0x20) << 0x10) +
                             0x8000) * (longlong)piVar14[1];
                lVar3 = (longlong)
                        (int)((uint)lVar3 >> 0x10 | (int)((ulonglong)lVar3 >> 0x20) << 0x10) * 50000
                ;
                uVar7 = game_state.random * 0x24a1 + 0x24df;
                uVar12 = uVar7 >> 0xd;
                game_state.random = uVar12 | uVar7 * 0x80000;
                lVar3 = (longlong)
                        (int)((uint)lVar3 >> 0x10 | (int)((ulonglong)lVar3 >> 0x20) << 0x10) *
                        (longlong)(int)((uVar12 & 0x7fff) + 0xc000);
                uVar12 = (uint)lVar3 >> 0x10 | (int)((ulonglong)lVar3 >> 0x20) << 0x10;
              }
              uVar11 = game_state.random * 0x24a1 + 0x24df;
              uVar7 = uVar11 >> 0xd;
              game_state.random = uVar7 | uVar11 * 0x80000;
              lVar3 = (longlong)
                      (int)((uint)((longlong)piVar14[1] * 4000) >> 0x10 |
                           (int)((ulonglong)((longlong)piVar14[1] * 4000) >> 0x20) << 0x10) *
                      (longlong)(int)((uVar7 & 0x7fff) + 0xc000);
              uVar7 = (uint)lVar3 >> 0x10 | (int)((ulonglong)lVar3 >> 0x20) << 0x10;
              *piVar14 = *piVar14 - (uVar12 + uVar7);
              lVar3 = (longlong)(int)uVar7 * 0xc000;
              piVar10 = (int *)(*(short *)((int)piVar14 + 10) * 0x10 + uVar8);
              *piVar10 = *piVar10 + ((uint)lVar3 >> 0x10 | (int)((ulonglong)lVar3 >> 0x20) << 0x10);
            }
            piVar14 = piVar14 + 4;
            local_90 = local_90 + -1;
          } while (local_90 != 0);
        }
        piVar14 = piVar14 + 8;
        local_94 = local_94 + -1;
      } while (local_94 != 0);
    }
    uVar16 = (undefined2)((uint)piVar14 >> 0x10);
    iVar5 = iVar4;
    piVar14 = (int *)big_temp_buffer;
    PART(local_c0,1,1) = cStack_bd;
    if (0 < iVar4) {
      do {
        local_c0 = CONCAT11(PART(local_c0,1,1),local_be);
        iVar17 = iVar4;
        if (0 < iVar4) {
          do {
            if (*piVar14 < 0) {
              *piVar14 = 0;
            }
            iVar13 = *piVar14;
            uVar8 = (uint)local_c0;
            uVar12 = (uint)local_c0;
            piVar14 = piVar14 + 4;
            local_c0 = CONCAT11(PART(local_c0,1,1),(char)local_c0 + '\x02');
            (&game_state.cells[0].height)[((uVar8 & 0xfe) * 2 | uVar12 & 0xfe00) * 2] =
                 (short)((uint)iVar13 >> 0x10);
            iVar17 = iVar17 + -1;
          } while (iVar17 != 0);
        }
        iVar5 = iVar5 + -1;
        uVar16 = 0;
        PART(local_c0,1,1) = PART(local_c0,1,1) + '\x02';
      } while (iVar5 != 0);
    }
    uVar15 = CONCAT22(uVar16,param_2 + 2);
    queue_terrain_update(param_1,uVar15,1);
    notify_terrain_objects(1,param_1,uVar15,0xffffffff);
  }
  return;
}
