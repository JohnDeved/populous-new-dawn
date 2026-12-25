#include "../original.h"

// 00401970
/* Remove all light from the ground when the lighting option is off */

void clear_lights_when_disabled(void)

{
  ushort uVar1;
  uint uVar2;
  T_terrain_light *ptVar3;
  int iVar4;
  int iVar5;
  ushort uStack_12;
  undefined2 uStack_10;
  undefined2 uStack_e;
  int iStack_c;
  int iStack_8;
  int iStack_4;

  if ((PART(level_flags_2,1,1) & 0x10) != 0) {
    return;
  }
  iStack_c = (int)(short)game_state.light_count;
  if (iStack_c != 0) {
    iStack_4 = 0;
    ptVar3 = game_state.lights;
    do {
      if (iStack_c == 0) {
        return;
      }
      if (ptVar3->enabled != 0) {
        iVar4 = 0;
        iStack_8 = 7;
        uStack_12 = CONCAT11((char)(ptVar3->y >> 8),(char)(ptVar3->x >> 8)) & 0xfefe;
        PART(uStack_10,0,1) = (char)uStack_12;
        PART(uStack_10,0,1) = (char)uStack_10 + -6;
        PART(uStack_10,1,1) = (char)(uStack_12 >> 8);
        uStack_10 = CONCAT11(PART(uStack_10,1,1) + -6,(char)uStack_10);
        uStack_e = uStack_10;
        do {
          for (iVar5 = 7; iVar5 != 0; iVar5 = iVar5 + -1) {
            uVar2 = (uStack_e & 0xfe) * 2 | uStack_e & 0xfe00;
            uStack_e = CONCAT11(PART(uStack_e,1,1),(char)uStack_e + '\x02');
            uVar1 = (&game_state.cells[0].building)[uVar2 * 2];
            (&game_state.cells[0].building)[uVar2 * 2] =
                 uVar1 & 0x3ff ^ (uVar1 & 0xfc00) + (char)ptVar3->added[iVar4] * -0x400;
            ptVar3->added[iVar4] = 0;
            iVar4 = iVar4 + 1;
          }
          iStack_8 = iStack_8 + -1;
          uStack_e = CONCAT11(PART(uStack_e,1,1) + '\x02',(char)uStack_10);
        } while (iStack_8 != 0);
        iStack_c = iStack_c + -1;
      }
      ptVar3 = ptVar3 + 1;
      iStack_4 = iStack_4 + 1;
    } while (iStack_4 < 0x32);
  }
  return;
}
