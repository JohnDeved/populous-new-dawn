#include "../original.h"

// 00447c00
/* Find a coast cell in reach and pick a point in it */

char find_creature_shore(ushort *from,ushort *point_out,ushort angle,byte radius)

{
  bool bVar1;
  byte index;
  char cVar2;
  uint uVar3;
  int iVar4;
  undefined2 local_c;
  char local_a;
  char cStack_9;
  struct __attribute__((packed)) { undefined2 uStack_8; undefined2 uStack_6; uint local_4; } frame_8;

  bVar1 = false;
  index = start_cell_search('\x02',angle,0,radius);
  if (index == 0) {
    iVar4 = CONCAT22(frame_8.uStack_6,frame_8.uStack_8);
  }
  else {
    iVar4 = CONCAT22(frame_8.uStack_6,frame_8.uStack_8);
    local_c = CONCAT11((char)(from[1] >> 8),(char)(*from >> 8)) & 0xfefe;
    do {
      cVar2 = next_search_cell(index,(uint *)&frame_8.uStack_8,&frame_8.local_4);
      if (cVar2 == '\0') goto LAB_00447cd6;
      local_a = (char)frame_8.uStack_8 * '\x02' + (char)local_c;
      cStack_9 = (char)frame_8.local_4 * '\x02' + PART(local_c,1,1);
      uVar3 = (CONCAT11(cStack_9,local_a) & 0xfe) * 2 | CONCAT11(cStack_9,local_a) & 0xfe00;
      iVar4 = uVar3 * 4 + 0x8a03e4;
    } while (((terrain_categories[(&game_state.cells[0].category)[uVar3 * 4] & 0xf].kind & 0x3c) ==
              0) || ((terrain_categories[(&game_state.cells[0].category)[uVar3 * 4] & 0xf].kind &
                     0x20) != 0));
    bVar1 = true;
LAB_00447cd6:
    end_cell_search(index);
  }
  if (bVar1) {
    iVar4 = random_point_on_coast(point_out,iVar4,CONCAT22(frame_8.uStack_8,CONCAT11(cStack_9,local_a)));
    return '\x01' - (iVar4 == 0);
  }
  return '\0';
}
