#include "../original.h"

// 00447970
/* Find a free coast cell in reach, pick a point in it and reserve the cell */

undefined4 __cdecl
reserve_creature_water(ushort *from,ushort *point_out,ushort angle,byte radius,T_object *object)

{
  bool bVar1;
  byte index;
  char cVar2;
  uint uVar3;
  int iVar4;
  uint *puVar5;
  undefined2 local_c;
  char local_a;
  char cStack_9;
  struct __attribute__((packed)) { undefined2 uStack_8; undefined2 uStack_6; uint local_4; } frame_8;

  bVar1 = false;
  index = start_cell_search('\x02',angle,0,radius);
  if (index == 0) {
    puVar5 = (uint *)CONCAT22(frame_8.uStack_6,frame_8.uStack_8);
  }
  else {
    puVar5 = (uint *)CONCAT22(frame_8.uStack_6,frame_8.uStack_8);
    local_c = CONCAT11((char)(from[1] >> 8),(char)(*from >> 8)) & 0xfefe;
    do {
      cVar2 = next_search_cell(index,(uint *)&frame_8.uStack_8,&frame_8.local_4);
      if (cVar2 == '\0') goto LAB_00447a50;
      local_a = (char)frame_8.uStack_8 * '\x02' + (char)local_c;
      cStack_9 = (char)frame_8.local_4 * '\x02' + PART(local_c,1,1);
      uVar3 = (CONCAT11(cStack_9,local_a) & 0xfe) * 2 | CONCAT11(cStack_9,local_a) & 0xfe00;
      puVar5 = &game_state.cells[0].flags + uVar3;
    } while ((((terrain_categories[(&game_state.cells[0].category)[uVar3 * 4] & 0xf].kind & 0x3c) ==
               0) || ((terrain_categories[(&game_state.cells[0].category)[uVar3 * 4] & 0xf].kind &
                      0x20) != 0)) ||
            ((*(byte *)((int)&game_state.cells[0].flags + uVar3 * 4 + 1) & 0x80) != 0));
    bVar1 = true;
LAB_00447a50:
    end_cell_search(index);
  }
  if (!bVar1) {
    return 0;
  }
  iVar4 = random_point_on_coast(point_out,puVar5,CONCAT22(frame_8.uStack_8,CONCAT11(cStack_9,local_a)));
  if (iVar4 != 0) {
    *puVar5 = *puVar5 | 0x8000;
    *(int *)&object->field_0x7a =
         (int)(((uint)(puVar5 + -0x2280f9) & 0x7f0) >> 1 | (uint)(puVar5 + -0x2280f9) & 0xfffff803)
         >> 2;
    return 1;
  }
  return 0;
}
