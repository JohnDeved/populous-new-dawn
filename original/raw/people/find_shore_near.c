#include "../original.h"

// 004d4a00
/* Nearest shore cell in a radius */

char find_shore_near(undefined2 *param_1,undefined4 param_2,ushort param_3,byte param_4)

{
  int iVar1;
  byte index;
  char cVar2;
  byte bVar3;
  uint uVar4;
  int iVar5;
  undefined2 local_10;
  char local_e;
  char cStack_d;
  struct __attribute__((packed)) { undefined2 uStack_c; undefined2 uStack_a; int local_8; uint local_4; } frame_c;

  frame_c.local_8 = 0;
  index = start_cell_search('\x02',param_3,0,param_4);
  if (index == 0) {
    iVar5 = CONCAT22(frame_c.uStack_a,frame_c.uStack_c);
  }
  else {
    iVar5 = CONCAT22(frame_c.uStack_a,frame_c.uStack_c);
    local_10 = CONCAT11((char)((ushort)param_1[1] >> 8),(char)((ushort)*param_1 >> 8)) & 0xfefe;
    do {
      cVar2 = next_search_cell(index,(uint *)&frame_c.uStack_c,&frame_c.local_4);
      if (cVar2 == '\0') goto LAB_004d4aff;
      local_e = (char)frame_c.uStack_c * '\x02' + (char)local_10;
      cStack_d = (char)frame_c.local_4 * '\x02' + PART(local_10,1,1);
      uVar4 = (CONCAT11(cStack_d,local_e) & 0xfe) * 2 | CONCAT11(cStack_d,local_e) & 0xfe00;
      iVar1 = uVar4 * 4;
      iVar5 = iVar1 + 0x8a03e4;
      bVar3 = (&game_state.cells[0].category)[uVar4 * 4] & 0xf;
    } while (((((terrain_categories[bVar3].kind & 0x3c) == 0) ||
              ((*(byte *)((int)&game_state.cells[0].flags + iVar1 + 3) & 1) == 0)) ||
             ((terrain_categories[bVar3].kind & 0x20) != 0)) ||
            (terrain_categories[bVar3].field_0x4 == '\0'));
    frame_c.local_8 = 1;
LAB_004d4aff:
    end_cell_search(index);
  }
  if (frame_c.local_8 != 0) {
    iVar5 = random_point_on_coast(param_2,iVar5,CONCAT22(frame_c.uStack_c,CONCAT11(cStack_d,local_e)));
    return '\x01' - (iVar5 == 0);
  }
  return '\0';
}
