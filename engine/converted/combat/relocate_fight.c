#include "../original.h"

// 00519d10
/* Move a fight off a building, or to a nearby cell if it does not fit */

void relocate_fight(T_object *param_1,char param_2)

{
  ushort *puVar1;
  bool bVar2;
  char cVar3;
  byte index;
  uint uVar4;
  int iVar5;
  undefined2 local_1a;
  struct __attribute__((packed)) { T_position local_14; char gap_c[2]; ushort local_c; ushort local_a; uint local_8; uint local_4; } frame_14;

  bVar2 = false;
  puVar1 = &param_1->x;
  PART(frame_14.local_14.x,0,1) = (undefined1)(*puVar1 >> 8);
  PART(frame_14.local_14.x,1,1) = (undefined1)(param_1->y >> 8);
  uVar4 = (CONCAT11(PART(frame_14.local_14.x,1,1),(undefined1)frame_14.local_14.x) & 0xfe) * 2 |
          CONCAT11(PART(frame_14.local_14.x,1,1),(undefined1)frame_14.local_14.x) & 0xfe00;
  if ((*(byte *)((int)&game_state.cells[0].flags + uVar4 * 4 + 1) & 2) != 0) {
    building_outside_point
              ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar4 * 2] & 0x3ff],
               (short *)&frame_14.local_c);
    PART(frame_14.local_14.x,0,1) = (undefined1)frame_14.local_c;
    PART(frame_14.local_14.x,1,1) = (undefined1)(frame_14.local_c >> 8);
    frame_14.local_14.y = frame_14.local_a;
    frame_14.local_14.height = 0;
    iVar5 = calc_point_height(frame_14.local_c,frame_14.local_a);
    frame_14.local_14.height = (short)iVar5;
    move_object(param_1,&frame_14.local_14);
  }
  if ((param_2 != '\0') || ((param_1->counter & 0x1f) == 0)) {
    cVar3 = valid_fight_site(param_1,puVar1,1);
    if (cVar3 == '\0') {
      index = start_cell_search('\x02',param_1->angle,0,8);
      if (index != 0) {
        local_1a = CONCAT11((char)(param_1->y >> 8),(char)(*puVar1 >> 8)) & 0xfefe;
        do {
          cVar3 = next_search_cell(index,&frame_14.local_8,&frame_14.local_4);
          if (cVar3 == '\0') goto LAB_00519ec5;
          frame_14.local_14.x = ((byte)((char)frame_14.local_8 * '\x02' + (char)local_1a) + 1) * 0x100;
          frame_14.local_14.y = ((byte)((char)frame_14.local_4 * '\x02' + PART(local_1a,1,1)) + 1) * 0x100;
          iVar5 = calc_point_height(frame_14.local_14.x,frame_14.local_14.y);
          frame_14.local_14.height = (short)iVar5;
          cVar3 = valid_fight_site(param_1,&frame_14.local_14,1);
        } while (cVar3 == '\0');
        bVar2 = true;
LAB_00519ec5:
        end_cell_search(index);
      }
      if (bVar2) {
        iVar5 = calc_point_height(frame_14.local_14.x,frame_14.local_14.y);
        frame_14.local_14.height = (short)iVar5;
        move_object(param_1,&frame_14.local_14);
      }
    }
  }
  return;
}
