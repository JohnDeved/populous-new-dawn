#include "../original.h"

// 00401230
/* Subtract what every light added to the ground; the lights stay switched on */

void clear_all_terrain_lights(void)

{
  ushort uVar1;
  uint uVar2;
  T_terrain_light *ptVar3;
  int iVar4;
  int iVar5;
  ushort local_12;
  undefined2 local_10;
  undefined2 local_e;
  int local_c;
  int local_8;
  int local_4;

  local_c = (int)(short)game_state.light_count;
  if (local_c != 0) {
    local_4 = 0;
    ptVar3 = game_state.lights;
    do {
      if (local_c == 0) {
        return;
      }
      if (ptVar3->enabled != 0) {
        iVar4 = 0;
        local_8 = 7;
        local_12 = CONCAT11((char)(ptVar3->y >> 8),(char)(ptVar3->x >> 8)) & 0xfefe;
        PART(local_10,0,1) = (char)local_12;
        PART(local_10,0,1) = (char)local_10 + -6;
        PART(local_10,1,1) = (char)(local_12 >> 8);
        local_10 = CONCAT11(PART(local_10,1,1) + -6,(char)local_10);
        local_e = local_10;
        do {
          for (iVar5 = 7; iVar5 != 0; iVar5 = iVar5 + -1) {
            uVar2 = (local_e & 0xfe) * 2 | local_e & 0xfe00;
            local_e = CONCAT11(PART(local_e,1,1),(char)local_e + '\x02');
            uVar1 = (&game_state.cells[0].building)[uVar2 * 2];
            (&game_state.cells[0].building)[uVar2 * 2] =
                 uVar1 & 0x3ff ^ (uVar1 & 0xfc00) + (char)ptVar3->added[iVar4] * -0x400;
            ptVar3->added[iVar4] = 0;
            iVar4 = iVar4 + 1;
          }
          local_8 = local_8 + -1;
          local_e = CONCAT11(PART(local_e,1,1) + '\x02',(char)local_10);
        } while (local_8 != 0);
        local_c = local_c + -1;
      }
      ptVar3 = ptVar3 + 1;
      local_4 = local_4 + 1;
    } while (local_4 < 0x32);
  }
  return;
}
