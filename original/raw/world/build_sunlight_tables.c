#include "../original.h"

// 00401790
/* Compute the two 1024-entry shade tables, for normal sunlight and for light from below */

void build_sunlight_tables(void)

{
  longlong lVar1;
  longlong lVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  int iVar6;
  int iVar7;
  uint uVar8;
  uint uVar9;
  int local_14;

  uVar8 = 0;
  do {
    lVar1 = (longlong)*(int *)(cosine_table + (uVar8 & 0x1f) * 0x100) *
            (longlong)*(int *)(cosine_table + (uVar8 & 0xffffffe0) * 8);
    lVar2 = (longlong)*(int *)(sine_table + (uVar8 & 0x1f) * 0x100) *
            (longlong)*(int *)(cosine_table + (uVar8 & 0xffffffe0) * 8);
    iVar5 = (int)(short)(*(int *)(sine_table + (uVar8 & 0xffffffe0) * 8) >> 2);
    iVar7 = (int)(short)((int)((uint)lVar1 >> 0x10 | (int)((ulonglong)lVar1 >> 0x20) << 0x10) >> 2);
    iVar6 = (int)(short)((int)((uint)lVar2 >> 0x10 | (int)((ulonglong)lVar2 >> 0x20) << 0x10) >> 2);
    iVar4 = iVar6 * iVar6 + iVar5 * iVar5 + iVar7 * iVar7;
    iVar3 = isqrt(iVar4);
    if (iVar3 == 0) {
      iVar3 = 0;
      iVar7 = 0;
      local_14 = 0;
    }
    else {
      local_14 = (iVar7 << 8) / iVar3;
      iVar7 = (iVar5 << 8) / iVar3;
      iVar3 = (iVar6 << 8) / iVar3;
    }
    iVar3 = game_state.sun_direction[1] * iVar3 + game_state.sun_direction[2] * iVar7 +
            game_state.sun_direction[0] * local_14;
    if (iVar3 < 1) {
      iVar3 = 0;
    }
    sun_light_table[uVar8] =
         game_state.sun_ambient +
         (char)((uint)game_state.sun_strength * iVar3 +
                ((int)((uint)game_state.sun_strength * iVar3) >> 0x1f & 0xffffU) >> 0x10);
    iVar4 = isqrt(iVar4);
    iVar3 = 0;
    if (iVar4 != 0) {
      iVar3 = (iVar5 << 8) / iVar4;
    }
    iVar3 = iVar3 * -200;
    if (iVar3 < 1) {
      iVar3 = 0;
    }
    uVar9 = uVar8 + 1;
    under_light_table[uVar8] =
         game_state.sun_ambient +
         (char)((uint)game_state.sun_strength * iVar3 +
                ((int)((uint)game_state.sun_strength * iVar3) >> 0x1f & 0xffffU) >> 0x10);
    uVar8 = uVar9;
  } while ((int)uVar9 < 0x400);
  return;
}
