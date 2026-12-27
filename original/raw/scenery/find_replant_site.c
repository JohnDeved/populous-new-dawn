#include "../original.h"

// 004a8440
/* Find the nearest free land cell where a tree can grow. */

byte find_replant_site(ushort *point)

{
  T_object *poVar1;
  bool bVar2;
  byte index;
  char cVar3;
  byte bVar4;
  byte bVar5;
  undefined3 extraout_var;
  uint uVar6;
  int iVar7;
  undefined3 extraout_var_00;
  undefined3 uVar8;
  undefined2 local_1a;
  undefined2 local_16;
  struct __attribute__((packed)) { ushort local_10; ushort uStack_e; undefined2 local_c; char gap_8[2]; uint local_8; uint local_4; } frame_10;

  bVar2 = false;
  index = start_cell_search('\x02',0,0,0x10);
  uVar8 = extraout_var;
  if (index != 0) {
    local_1a = CONCAT11((char)(point[1] >> 8),(char)(*point >> 8)) & 0xfefe;
    cVar3 = next_search_cell(index,&frame_10.local_4,&frame_10.local_8);
    while (cVar3 != '\0') {
      bVar4 = (char)frame_10.local_4 * '\x02' + (char)local_1a;
      bVar5 = (char)frame_10.local_8 * '\x02' + PART(local_1a,1,1);
      local_16 = CONCAT11(bVar5,bVar4);
      uVar6 = (local_16 & 0xfe) * 2 | local_16 & 0xfe00;
      if (((terrain_categories[(&game_state.cells[0].category)[uVar6 * 4] & 0xf].kind & 1) != 0) &&
         (((&game_state.cells[0].flags)[uVar6] & 0x10606) == 0)) {
        bVar2 = true;
        for (poVar1 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar6 * 2]];
            poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
          if (!bVar2) goto LAB_004a85eb;
          if (poVar1->class == 5) {
            if (poVar1->model != 0x11) goto LAB_004a8572;
          }
          else if (((poVar1->class == 10) && ((session_flags & 8) == 0)) && (poVar1->model == 0x10))
          {
LAB_004a8572:
            bVar2 = false;
          }
        }
        if (bVar2 != false) {
          frame_10.local_10 = (bVar4 + 1) * 0x100;
          frame_10.uStack_e = (bVar5 + 1) * 0x100;
          iVar7 = calc_point_height(frame_10.local_10,frame_10.uStack_e);
          frame_10.local_c = (undefined2)iVar7;
          cVar3 = standing_collision(&frame_10.local_10,'\0');
          if (cVar3 == '\0') {
            *point = (ushort)bVar4 << 8;
            point[1] = (ushort)bVar5 << 8;
            break;
          }
          bVar2 = false;
        }
      }
LAB_004a85eb:
      cVar3 = next_search_cell(index,&frame_10.local_4,&frame_10.local_8);
    }
    end_cell_search(index);
    uVar8 = extraout_var_00;
  }
  return CONCAT31(uVar8,bVar2);
}
